import { Routes } from '@angular/router';
import { authGuard, guestGuard, investorGuard, staffGuard, supervisorGuard } from './core/auth/guards';
import { HubTile } from './features/hub';

const hub = () => import('./features/hub').then((m) => m.Hub);

const INVESTMENT_TILES: HubTile[] = [
  { label: 'Meus investimentos', icon: 'chart', link: '/investimentos/meus' },
  { label: 'Submeter projecto', icon: 'folder-add', link: '/investimentos/submeter' },
  { label: 'Tipos de projecto', icon: 'globe', link: '/investimentos/tipos' },
];

const FEE_TILES: HubTile[] = [
  { label: 'Pagar taxa', icon: 'money' },
  { label: 'Informações', icon: 'info', link: '/taxas/informacoes' },
];

const REPORT_TILES: HubTile[] = [
  { label: 'Declaração anual', icon: 'upload', link: '/relatorios/declaracao-anual' },
  { label: 'Relatórios de investimentos', icon: 'report', link: '/relatorios/investimentos' },
];

export const routes: Routes = [
  // Public
  {
    path: 'entrar',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login').then((m) => m.Login),
  },
  {
    path: 'registo',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/register').then((m) => m.Register),
  },
  {
    path: 'recuperar',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/recover').then((m) => m.Recover),
  },

  // Signed-in area: one frame for the investor portal and the backoffice
  {
    path: '',
    loadComponent: () => import('./layout/shell').then((m) => m.Shell),
    children: [
      {
        path: 'notificacoes',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account').then((m) => m.Notifications),
      },
      {
        path: 'mensagens',
        canActivate: [authGuard],
        loadComponent: () => import('./features/inbox').then((m) => m.Inbox),
      },
      {
        path: 'mapa',
        canActivate: [authGuard],
        loadComponent: () => import('./features/project-map').then((m) => m.ProjectMap),
      },
      {
        path: 'biblioteca',
        canActivate: [authGuard],
        loadComponent: () => import('./features/library').then((m) => m.Library),
      },
      {
        path: 'perfil',
        canActivate: [authGuard],
        loadComponent: () => import('./features/account').then((m) => m.Profile),
      },
      {
        path: '',
        canActivate: [investorGuard],
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'painel' },
          {
            path: 'painel',
            loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
          },
          {
            path: 'investimentos',
            loadComponent: hub,
            data: { title: 'Investimentos', icon: 'chart', tiles: INVESTMENT_TILES },
          },
          {
            path: 'investimentos/meus',
            loadComponent: () =>
              import('./features/investments/my-investments').then((m) => m.MyInvestments),
          },
          {
            path: 'investimentos/submeter',
            loadComponent: () =>
              import('./features/investments/submit-wizard').then((m) => m.SubmitWizard),
          },
          {
            path: 'investimentos/tipos',
            loadComponent: () =>
              import('./features/investments/project-types').then((m) => m.ProjectTypes),
          },
          {
            path: 'investimentos/:id',
            loadComponent: () =>
              import('./features/investments/project-detail').then((m) => m.ProjectDetail),
          },
          {
            path: 'entidades',
            loadComponent: () => import('./features/entities/entities').then((m) => m.Entities),
          },
          {
            path: 'taxas',
            loadComponent: hub,
            data: { title: 'Taxas', icon: 'money', tiles: FEE_TILES },
          },
          {
            path: 'taxas/informacoes',
            loadComponent: () => import('./features/info-pages').then((m) => m.FeesInfo),
          },
          {
            path: 'relatorios',
            loadComponent: hub,
            data: { title: 'Relatórios', icon: 'report', tiles: REPORT_TILES },
          },
          {
            path: 'relatorios/declaracao-anual',
            loadComponent: () =>
              import('./features/reports/annual-declaration').then((m) => m.AnnualDeclaration),
          },
          {
            path: 'relatorios/investimentos',
            loadComponent: () =>
              import('./features/reports/investment-reports').then((m) => m.InvestmentReports),
          },
          {
            path: 'documentos',
            loadComponent: () => import('./features/info-pages').then((m) => m.Documents),
          },
          {
            path: 'ajuda',
            loadComponent: () => import('./features/info-pages').then((m) => m.Help),
          },
          {
            path: 'pesquisa',
            loadComponent: () => import('./features/account').then((m) => m.Search),
          },
        ],
      },
      {
        path: 'admin',
        canActivate: [staffGuard],
        children: [
          {
            path: '',
            pathMatch: 'full',
            loadComponent: () => import('./features/admin/admin').then((m) => m.AdminOverview),
          },
          {
            path: 'entidades',
            loadComponent: () => import('./features/admin/admin').then((m) => m.AdminEntities),
          },
          {
            path: 'projectos',
            loadComponent: () => import('./features/admin/admin').then((m) => m.AdminProjects),
          },
          {
            path: 'projectos/:id',
            data: { staff: true },
            loadComponent: () =>
              import('./features/investments/project-detail').then((m) => m.ProjectDetail),
          },
          {
            path: 'desempenho',
            canActivate: [supervisorGuard],
            loadComponent: () => import('./features/admin/performance').then((m) => m.AdminPerformance),
          },
          {
            path: 'conteudos',
            loadComponent: () => import('./features/admin/content').then((m) => m.AdminContent),
          },
        ],
      },
    ],
  },

  { path: '**', redirectTo: '' },
];
