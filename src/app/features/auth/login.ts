import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Session } from '../../core/auth/session';
import { DEMO_MODE } from '../../core/data/provide-data';
import { DataError } from '../../core/data/repositories';
import { MZ_PROJECTION, MZ_PROVINCE_PATHS } from '../../core/geo/mz-provinces';
import { TranslatePipe } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { Field, Logo } from '../../shared/ui';
import { LangToggle } from './lang-toggle';

interface Slide {
  title: string;
  text: string;
  visual: 'map' | 'steps' | 'chat' | 'track';
}

const SLIDES: Slide[] = [
  {
    title: 'Invista em Moçambique com a APIEX',
    text: 'Registe a sua entidade, submeta projectos e acompanhe cada decisão num só lugar.',
    visual: 'map',
  },
  {
    title: 'Submeta projectos em poucos passos',
    text: 'Formulário guiado, gravação automática e todos os documentos num só sítio.',
    visual: 'steps',
  },
  {
    title: 'Fale directamente com a APIEX',
    text: 'Comentários em cada campo e uma caixa de mensagens por projecto, sem perder o fio à conversa.',
    visual: 'chat',
  },
  {
    title: 'Acompanhe cada decisão',
    text: 'Do envio à aprovação: veja em que fase está o projecto e quem o está a analisar.',
    visual: 'track',
  },
];

/** Seconds each slide stays up; the progress bar in login.scss uses the same value. */
const SLIDE_SECONDS = 6;

/** A few cities to mark on the decorative map: [longitude, latitude]. */
const CITIES: [number, number][] = [
  [32.58, -25.97],
  [34.84, -19.84],
  [36.89, -17.88],
  [33.59, -16.16],
  [39.27, -15.12],
  [40.52, -12.97],
];

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink, Field, Logo, LangToggle, Icon, TranslatePipe],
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

  protected readonly slides = SLIDES;
  protected readonly slide = signal(0);
  /** Hovering or focusing the carousel stops it, so nobody is rushed while reading. */
  protected readonly paused = signal(false);
  protected readonly stepLabels = ['Representante', 'Empresa', 'Projecto', 'Documentos', 'Revisão'];
  protected readonly provincePaths = Object.values(MZ_PROVINCE_PATHS);
  protected readonly cities = CITIES.map(([lon, lat]) => ({
    x: MZ_PROJECTION.pad + (lon - MZ_PROJECTION.lon0) * MZ_PROJECTION.kx,
    y: MZ_PROJECTION.pad + (MZ_PROJECTION.lat0 - lat) * MZ_PROJECTION.ky,
  }));

  constructor() {
    // People who asked for less motion get a carousel that only moves when they move it.
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => {
      if (!this.paused()) this.move(1);
    }, SLIDE_SECONDS * 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }

  protected move(delta: number): void {
    this.slide.update((index) => (index + delta + SLIDES.length) % SLIDES.length);
  }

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
