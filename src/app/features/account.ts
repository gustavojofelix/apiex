import { Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { Session } from '../core/auth/session';
import { MockDb } from '../core/data/mock/mock-db';
import { DEMO_MODE } from '../core/data/provide-data';
import { ContentRepository, EntityRepository, ProjectRepository } from '../core/data/repositories';
import { I18N_PIPES, I18n } from '../core/i18n/i18n';
import { AppNotification } from '../core/models';
import { Icon } from '../shared/icon';
import { load } from '../shared/load';
import { Overlay } from '../shared/overlay';
import { Field, Loading, PageHeader, StatusBadge } from '../shared/ui';

@Component({
  selector: 'app-notifications',
  imports: [Icon, PageHeader, ...I18N_PIPES],
  template: `
    <app-page-header icon="bell" [title]="'Notificações' | t">
      @if (session.unread()) {
        <button type="button" class="btn btn-soft" (click)="session.markAllRead()">
          <app-icon name="check" [size]="18" />{{ 'Marcar todas como lidas' | t }}
        </button>
      }
    </app-page-header>
    <ul class="card">
      @for (notification of session.notifications(); track notification.id) {
        <li [class.unread]="!notification.read">
          <button type="button" (click)="open(notification)">
            <span class="icon-tile" [class.grey]="notification.read"><app-icon name="bell" [size]="20" /></span>
            <span class="text">
            <strong>{{ notification.title | loc }}</strong>
            <span>{{ notification.body | loc }}</span>
            <small class="muted">{{ notification.createdAt | localDate: 'medium' }}</small>
            </span>
            <app-icon class="go" name="chevron" [size]="20" />
          </button>
        </li>
      } @empty {
        <li class="empty">{{ 'Sem notificações.' | t }}</li>
      }
    </ul>
  `,
  styles: `
    ul {
      max-width: 800px;
      margin: 0;
      padding: 6px;
      list-style: none;
    }
    li button {
      display: flex;
      align-items: center;
      gap: 14px;
      width: 100%;
      padding: 12px;
      border: 0;
      border-radius: 12px;
      background: none;
      text-align: left;
      cursor: pointer;
      transition: background-color 0.15s;
    }
    li button:hover {
      background: var(--canvas);
    }
    .text {
      display: flex;
      flex: 1;
      flex-direction: column;
      gap: 1px;
      min-width: 0;
      font-size: 14px;
    }
    .text strong {
      font-weight: 500;
    }
    .unread .text strong {
      font-weight: 700;
    }
    .icon-tile {
      width: 40px;
      height: 40px;
    }
    .go {
      color: #b0b6c3;
    }
  `,
})
export class Notifications {
  protected readonly session = inject(Session);
  private readonly router = inject(Router);

  constructor() {
    // Staff decisions may have arrived since sign-in.
    void this.session.refresh();
  }

  protected async open(notification: AppNotification): Promise<void> {
    if (!notification.read) await this.session.markRead(notification.id);
    await this.router.navigateByUrl(notification.link);
  }
}

@Component({
  selector: 'app-profile',
  imports: [ReactiveFormsModule, Icon, Field, PageHeader, StatusBadge, ...I18N_PIPES],
  template: `
    <app-page-header icon="person" [title]="'Perfil' | t" />

    <form class="card box" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <div class="form-grid">
        <app-field [label]="'Nome' | t" [control]="form.controls.name">
          <input class="input" formControlName="name" autocomplete="name" />
        </app-field>
        <app-field [label]="'Telefone' | t" [control]="form.controls.phone">
          <input class="input" type="tel" formControlName="phone" autocomplete="tel" />
        </app-field>
      </div>
      <p class="muted email">{{ 'E-mail' | t }}: {{ session.user()?.email }}</p>
      @if (saved()) {
        <p class="notice ok" role="status">{{ 'Dados guardados.' | t }}</p>
      }
      <div class="form-actions">
        <button class="btn btn-primary" type="submit" [disabled]="busy()">
          <app-icon name="save" [size]="18" />{{ 'Guardar' | t }}
        </button>
      </div>
    </form>

    @if (session.entity(); as entity) {
      <h2 class="section-title">
        {{ 'Entidade' | t }} <app-status [status]="entity.status" />
      </h2>
      @if (entity.status === 'rejected' && entity.statusNote) {
        <p class="notice error">{{ entity.statusNote }}</p>
      }
      <dl class="facts card box">
        <div><dt>{{ 'Nome da entidade' | t }}</dt><dd>{{ entity.name }}</dd></div>
        <div><dt>{{ 'Identificação fiscal' | t }}</dt><dd>{{ entity.taxId }}</dd></div>
        <div><dt>{{ 'Sector de actividade' | t }}</dt><dd>{{ entity.sector | t }}</dd></div>
        <div><dt>{{ 'E-mail' | t }}</dt><dd>{{ entity.email }}</dd></div>
        <div><dt>{{ 'Telefone' | t }}</dt><dd>{{ entity.phone }}</dd></div>
        <div>
          <dt>{{ 'Endereço' | t }}</dt>
          <dd>{{ entity.address }}, {{ entity.city }}, {{ entity.country | country }}</dd>
        </div>
      </dl>
    }

    @if (demo) {
      <h2 class="section-title">{{ 'Demonstração' | t }}</h2>
      <p class="muted">
        {{ 'Apaga todas as alterações feitas neste navegador e volta aos dados iniciais.' | t }}
      </p>
      <p>
        <button type="button" class="btn btn-outline btn-sm" (click)="resetDemo()">
          <app-icon name="undo" [size]="16" />{{ 'Repor dados de demonstração' | t }}
        </button>
      </p>
    }
  `,
  styles: `
    .box {
      max-width: 820px;
    }
    .email,
    .notice {
      max-width: 760px;
      margin-top: 14px;
    }
    p {
      margin-bottom: 10px;
    }
  `,
})
export class Profile {
  protected readonly session = inject(Session);
  private readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly mockDb = inject(MockDb);
  private readonly overlay = inject(Overlay);

  protected readonly demo = DEMO_MODE;
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    name: [this.session.user()?.name ?? '', Validators.required],
    phone: [this.session.user()?.phone ?? ''],
  });

  protected async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    try {
      await this.session.updateProfile(this.form.getRawValue());
      this.saved.set(true);
      this.overlay.toast('Dados guardados.');
    } finally {
      this.busy.set(false);
    }
  }

  protected async resetDemo(): Promise<void> {
    const sure = await this.overlay.confirm({
      title: 'Repor os dados de demonstração?',
      message: 'Apaga todas as alterações feitas neste navegador. Vai ter de entrar novamente.',
      confirmLabel: 'Repor dados',
      danger: true,
    });
    if (!sure) return;
    this.mockDb.reset();
    await this.session.signOut();
    await this.router.navigateByUrl('/entrar');
  }
}

/** Searches the user's projects, the entity directory and the FAQs. */
@Component({
  selector: 'app-search',
  imports: [RouterLink, PageHeader, Loading, ...I18N_PIPES],
  template: `
    <app-page-header icon="search" [title]="'Resultados para “{q}”' | t: { q: query() }" />
    @if (index.value()) {
      @let r = results();
      @if (!r.projects.length && !r.entities.length && !r.faqs.length) {
        <p class="empty">{{ 'Nada encontrado.' | t }}</p>
      }
      @if (r.projects.length) {
        <h2 class="section-title">{{ 'Meus investimentos' | t }}</h2>
        <ul>
          @for (project of r.projects; track project.id) {
            <li>
              @if (project.status === 'draft') {
                <a routerLink="/investimentos/submeter" [queryParams]="{ id: project.id }">
                  {{ project.details.title }}
                </a>
              } @else {
                <a [routerLink]="['/investimentos', project.id]">{{ project.details.title }}</a>
              }
            </li>
          }
        </ul>
      }
      @if (r.entities.length) {
        <h2 class="section-title">{{ 'Entidades' | t }}</h2>
        <ul>
          @for (entity of r.entities; track entity.id) {
            <li>{{ entity.name }} <span class="muted">· {{ entity.sector | t }}</span></li>
          }
        </ul>
      }
      @if (r.faqs.length) {
        <h2 class="section-title">{{ 'Perguntas frequentes' | t }}</h2>
        <ul>
          @for (faq of r.faqs; track faq.id) {
            <li><a routerLink="/ajuda">{{ faq.question | loc }}</a></li>
          }
        </ul>
      }
    } @else {
      <app-loading />
    }
  `,
  styles: `
    ul {
      max-width: 800px;
      margin: 0;
      padding: 6px 18px;
      border: 1px solid var(--line);
      border-radius: var(--radius);
      background: var(--white);
      list-style: none;
    }
    li {
      padding: 11px 0;
    }
    li + li {
      border-top: 1px solid var(--line);
    }
    a {
      color: var(--ink);
      font-weight: 600;
      text-decoration: none;
    }
    a:hover {
      color: var(--red);
    }
  `,
})
export class Search {
  private readonly projects = inject(ProjectRepository);
  private readonly entities = inject(EntityRepository);
  private readonly content = inject(ContentRepository);
  private readonly session = inject(Session);
  private readonly i18n = inject(I18n);

  protected readonly query = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((params) => params.get('q') ?? '')),
    { initialValue: '' },
  );

  protected readonly index = load(async () => {
    const [projects, entities, faqs] = await Promise.all([
      this.projects.listByEntity(this.session.entity()!.id),
      this.entities.listDirectory(),
      this.content.faqs(),
    ]);
    return { projects, entities, faqs };
  });

  protected readonly results = computed(() => {
    const q = this.query().trim().toLowerCase();
    const index = this.index.value();
    const has = (text: string) => !!q && text.toLowerCase().includes(q);
    return {
      projects: (index?.projects ?? []).filter((p) => has(p.details.title) || has(p.code)),
      entities: (index?.entities ?? []).filter((e) => has(e.name) || has(e.sector)),
      faqs: (index?.faqs ?? []).filter(
        (f) => has(this.i18n.pick(f.question)) || has(this.i18n.pick(f.answer)),
      ),
    };
  });
}
