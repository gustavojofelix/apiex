import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { COUNTRY_CODES, PROVINCES, SECTORS } from '../../core/catalog';
import { AuthRepository, DataError } from '../../core/data/repositories';
import { CountryPipe, TranslatePipe } from '../../core/i18n/i18n';
import { EntityKind } from '../../core/models';
import { Field, FileInput } from '../../shared/ui';
import { PublicFrame } from './public-frame';

const NUIT = /^\d{9}$/;

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink, Field, FileInput, PublicFrame, TranslatePipe, CountryPipe],
  templateUrl: './register.html',
  styles: `
    h1 {
      margin-bottom: 20px;
      font-size: 24px;
    }
    fieldset {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin: 0 0 24px;
      padding: 0;
      border: 0;
    }
    .choice {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      min-height: 32px;
    }
    fieldset .choice {
      padding: 10px 16px;
      border: 1px solid var(--line-strong);
      border-radius: 12px;
      font-weight: 600;
      cursor: pointer;
      transition:
        border-color 0.15s,
        background-color 0.15s;
    }
    fieldset .choice:has(:checked) {
      border-color: var(--red);
      background: var(--red-tint);
    }
    .form-grid,
    .form-actions {
      max-width: none;
    }
    input[type='radio'],
    input[type='checkbox'] {
      width: 18px;
      height: 18px;
      accent-color: var(--red);
    }
    .notice {
      max-width: 760px;
      margin-top: 16px;
    }
    .done {
      text-align: center;
    }
    .done p {
      margin: 12px 0 24px;
    }
  `,
})
export class Register {
  private readonly auth = inject(AuthRepository);

  protected readonly provinces = PROVINCES;
  protected readonly sectors = SECTORS;
  protected readonly countries = COUNTRY_CODES.filter((code) => code !== 'MZ');

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly done = signal(false);
  protected readonly proof = signal<File | null>(null);
  protected readonly proofMissing = signal(false);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    kind: ['national' as EntityKind],
    name: ['', Validators.required],
    acronym: [''],
    email: ['', [Validators.required, Validators.email]],
    taxId: ['', [Validators.required, Validators.pattern(NUIT)]],
    website: [''],
    phone: ['', Validators.required],
    country: ['MZ', Validators.required],
    province: ['', Validators.required],
    city: ['', Validators.required],
    address: [''],
    sector: ['', Validators.required],
    contactName: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(8)]],
    terms: [false, Validators.requiredTrue],
  });

  protected readonly kind = toSignal(this.form.controls.kind.valueChanges, {
    initialValue: this.form.controls.kind.value,
  });

  constructor() {
    // National entities are identified by NUIT and located by province;
    // foreign ones by an international id and a country.
    this.form.controls.kind.valueChanges.subscribe((kind) => {
      const { taxId, country, province } = this.form.controls;
      const national = kind === 'national';
      taxId.setValidators(national ? [Validators.required, Validators.pattern(NUIT)] : [Validators.required]);
      province.setValidators(national ? [Validators.required] : []);
      country.setValue(national ? 'MZ' : '');
      province.setValue('');
      taxId.updateValueAndValidity();
      province.updateValueAndValidity();
    });
  }

  protected setProof(file: File): void {
    this.proof.set(file);
    this.proofMissing.set(false);
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    const proofDocument = this.proof();
    this.proofMissing.set(!proofDocument);
    if (this.form.invalid || !proofDocument || this.busy()) return;

    this.busy.set(true);
    this.error.set('');
    try {
      const { terms: _terms, ...fields } = this.form.getRawValue();
      await this.auth.registerEntity({ ...fields, proofDocument });
      this.done.set(true);
    } catch (error) {
      this.error.set(
        error instanceof DataError ? error.message : 'Não foi possível concluir o registo. Tente novamente.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
