import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Session } from '../core/auth/session';
import { I18n, TranslatePipe } from '../core/i18n/i18n';
import { Lang } from '../core/models';
import { Icon, IconName } from '../shared/icon';
import { Logo } from '../shared/ui';

interface NavItem {
  link: string;
  label: string;
  icon: IconName;
  exact?: boolean;
}

const INVESTOR_NAV: NavItem[] = [
  { link: '/painel', label: 'Início', icon: 'home' },
  { link: '/investimentos', label: 'Investimento', icon: 'chart' },
  { link: '/taxas', label: 'Taxas', icon: 'money' },
  { link: '/relatorios', label: 'Relatórios', icon: 'report' },
  { link: '/documentos', label: 'Documentos', icon: 'folder' },
  { link: '/biblioteca', label: 'Biblioteca', icon: 'book' },
  { link: '/mapa', label: 'Mapa', icon: 'map' },
  { link: '/ajuda', label: 'Ajuda', icon: 'help' },
];

const STAFF_NAV: NavItem[] = [
  { link: '/admin', label: 'Visão geral', icon: 'dashboard', exact: true },
  { link: '/admin/entidades', label: 'Entidades', icon: 'business' },
  { link: '/admin/projectos', label: 'Projectos', icon: 'chart' },
  { link: '/mapa', label: 'Mapa', icon: 'map' },
  { link: '/admin/conteudos', label: 'Conteúdos', icon: 'file' },
];

/** Supervisors also get the performance audit, after the projects. */
const SUPERVISOR_NAV: NavItem[] = [
  ...STAFF_NAV.slice(0, 3),
  { link: '/admin/desempenho', label: 'Desempenho', icon: 'timer' },
  ...STAFF_NAV.slice(3),
];

/** Frame shared by the investor portal and the backoffice: sidebar, top bar, page outlet. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo, TranslatePipe],
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly session = inject(Session);
  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);

  protected readonly menuOpen = signal(false);
  protected readonly nav = computed(() => {
    if (this.session.isSupervisor()) return SUPERVISOR_NAV;
    return this.session.isStaff() ? STAFF_NAV : INVESTOR_NAV;
  });
  protected readonly initials = computed(() =>
    (this.session.user()?.name ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join(''),
  );

  protected readonly roleLabel = computed(() => {
    if (this.session.isSupervisor()) return 'Supervisor APIEX';
    return this.session.isStaff() ? 'Técnico APIEX' : (this.session.entity()?.name ?? 'Investidor');
  });

  protected setLang(value: string): void {
    this.i18n.lang.set(value as Lang);
  }

  protected search(event: Event, query: string): void {
    event.preventDefault();
    const q = query.trim();
    if (q) void this.router.navigate(['/pesquisa'], { queryParams: { q } });
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/entrar');
  }
}
