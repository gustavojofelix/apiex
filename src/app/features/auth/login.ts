import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { DEMO_MODE } from '../../core/data/provide-data';
import { DataError } from '../../core/data/repositories';
import { TranslatePipe } from '../../core/i18n/i18n';
import { Field, Logo } from '../../shared/ui';
import { LangToggle } from './lang-toggle';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Field, Logo, LangToggle, TranslatePipe],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected readonly demo = DEMO_MODE;
  protected readonly showPassword = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');

  protected readonly form = inject(FormBuilder).nonNullable.group({
    identifier: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected fillDemo(identifier: string): void {
    this.form.setValue({ identifier, password: 'demo1234' });
  }

  protected async submit(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const { identifier, password } = this.form.getRawValue();
      await this.session.signIn(identifier, password);
      await this.router.navigateByUrl(this.session.homeUrl());
    } catch (error) {
      this.error.set(error instanceof DataError ? error.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      this.busy.set(false);
    }
  }
}
