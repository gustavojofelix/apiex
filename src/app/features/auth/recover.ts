import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthRepository } from '../../core/data/repositories';
import { TranslatePipe } from '../../core/i18n/i18n';
import { Field } from '../../shared/ui';
import { PublicFrame } from './public-frame';

@Component({
  selector: 'app-recover',
  imports: [ReactiveFormsModule, RouterLink, Field, PublicFrame, TranslatePipe],
  template: `
    <app-public-frame>
      <div class="box">
        <h1>{{ 'Recuperar acesso' | t }}</h1>
        @if (sent()) {
          <p class="notice ok" role="status">
            {{
              'Se existir uma conta com esse e-mail, enviámos instruções para definir uma nova palavra-passe.'
                | t
            }}
          </p>
          <a class="btn btn-outline" routerLink="/entrar">{{ 'Voltar à entrada' | t }}</a>
        } @else {
          <p class="muted">
            {{ 'Indique o e-mail da conta. Enviaremos instruções para definir uma nova palavra-passe.' | t }}
          </p>
          <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
            <app-field [label]="'E-mail' | t" [control]="form.controls.email">
              <input class="input" type="email" formControlName="email" autocomplete="email" />
            </app-field>
            <div class="actions">
              <a class="btn btn-outline" routerLink="/entrar">{{ 'Cancelar' | t }}</a>
              <button class="btn btn-primary" type="submit" [disabled]="busy()">{{ 'Enviar' | t }}</button>
            </div>
          </form>
        }
      </div>
    </app-public-frame>
  `,
  styles: `
    .box {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      gap: 16px;
      max-width: 440px;
      margin: 0 auto;
    }
    h1 {
      font-size: 22px;
    }
    form {
      display: flex;
      flex-direction: column;
      gap: 16px;
      width: 100%;
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 12px;
    }
  `,
})
export class Recover {
  private readonly auth = inject(AuthRepository);

  protected readonly busy = signal(false);
  protected readonly sent = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    try {
      await this.auth.requestPasswordReset(this.form.controls.email.value);
      // Same confirmation whether or not the account exists.
      this.sent.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
