import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Session } from '../core/auth/session';
import { DEMO_MODE } from '../core/data/provide-data';
import { ProjectRepository } from '../core/data/repositories';
import { I18n, TranslatePipe } from '../core/i18n/i18n';
import { Lang } from '../core/models';
import { Icon, IconName } from '../shared/icon';
import { Assistant } from '../features/assistant';
import { Overlay } from '../shared/overlay';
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

interface DemoAccount {
  email: string;
  name: string;
  role: string;
  icon: IconName;
  staff: boolean;
}

/** The seeded demo accounts (public/mock/db.json), for switching sides during a presentation. */
const DEMO_ACCOUNTS: DemoAccount[] = [
  { email: 'investidor@demo.apiex.mz', name: 'Francisco Alencar', role: 'Investidor', icon: 'business', staff: false },
  { email: 'tecnico@demo.apiex.mz', name: 'Amélia Macuácua', role: 'Técnico APIEX', icon: 'person', staff: true },
  { email: 'tecnico2@demo.apiex.mz', name: 'Helena Sitoe', role: 'Técnico APIEX', icon: 'person', staff: true },
  { email: 'supervisor@demo.apiex.mz', name: 'Carlos Nhantumbo', role: 'Supervisor APIEX', icon: 'group', staff: true },
];
const DEMO_PASSWORD = 'demo1234';

/** Frame shared by the investor portal and the backoffice: sidebar, top bar, page outlet. */
@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icon, Logo, Assistant, TranslatePipe],
  host: { '(document:keydown.escape)': 'menuOpen.set(false); switching.set(false)' },
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
})
export class Shell {
  protected readonly session = inject(Session);
  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);

  private readonly projects = inject(ProjectRepository);
  private readonly overlay = inject(Overlay);

  protected readonly demo = DEMO_MODE;
  protected readonly accounts = DEMO_ACCOUNTS;
  protected readonly switching = signal(false);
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

  /** Demo only: signs in as another seeded account and stays on the same project where that makes sense. */
  protected async viewAs(account: DemoAccount): Promise<void> {
    this.switching.set(false);
    if (account.email === this.session.user()?.email) return;
    const from = this.router.url;
    await this.session.signIn(account.email, DEMO_PASSWORD);
    const target = await this.equivalentOf(from);
    // Leave and come back, so a page that both sides share is rebuilt for the new user.
    await this.router.navigateByUrl('/notificacoes', { skipLocationChange: true });
    await this.router.navigateByUrl(target);
    this.overlay.toast(this.i18n.t('A ver como {name}', { name: account.name }));
  }

  /** Where the new user should land, given the page the previous one was on. */
  private async equivalentOf(url: string): Promise<string> {
    const home = this.session.homeUrl();
    const projectId = /^\/(?:investimentos|admin\/projectos)\/([^/?]+)$/.exec(url)?.[1];
    if (projectId && projectId !== 'meus' && projectId !== 'submeter' && projectId !== 'tipos') {
      if (this.session.isStaff()) return `/admin/projectos/${projectId}`;
      const project = await this.projects.get(projectId);
      return project?.entityId === this.session.entity()?.id ? `/investimentos/${projectId}` : home;
    }
    const shared = ['/mensagens', '/mapa', '/notificacoes', '/perfil'];
    return shared.some((path) => url.startsWith(path)) ? url.split('?')[0] : home;
  }

  protected async signOut(): Promise<void> {
    await this.session.signOut();
    await this.router.navigateByUrl('/entrar');
  }
}
