import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // Autenticação (layout em branco) — casada antes dos shells de layout
  {
    path: 'login',
    loadComponent: () => import('./pages/public/login.component').then((m) => m.LoginPageComponent),
  },
  {
    path: 'registro',
    loadComponent: () => import('./pages/public/register.component').then((m) => m.RegisterPageComponent),
  },

  // SGQ (guardado, layout com sidebar)
  {
    path: 'app',
    canActivate: [authGuard],
    loadComponent: () => import('./components/layout/app-layout.component').then((m) => m.AppLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/app/dashboard.component').then((m) => m.DashboardPageComponent),
      },
      {
        path: 'nao-conformidades',
        loadComponent: () => import('./pages/app/nc-list.component').then((m) => m.NcListPageComponent),
      },
      {
        path: 'nao-conformidades/:id',
        loadComponent: () => import('./pages/app/nc-detail.component').then((m) => m.NcDetailPageComponent),
      },
      {
        path: 'auditorias',
        loadComponent: () => import('./pages/app/audits.component').then((m) => m.AuditsPageComponent),
      },
      {
        path: 'documentos',
        loadComponent: () => import('./pages/app/docs.component').then((m) => m.DocsPageComponent),
      },
      {
        path: 'indicadores',
        loadComponent: () => import('./pages/app/indicators.component').then((m) => m.IndicatorsPageComponent),
      },
      {
        path: 'treinamentos',
        loadComponent: () => import('./pages/app/trainings.component').then((m) => m.TrainingsPageComponent),
      },
      {
        path: 'configuracoes',
        loadComponent: () => import('./pages/app/settings.component').then((m) => m.SettingsPageComponent),
      },
    ],
  },

  // Site público
  {
    path: '',
    loadComponent: () => import('./components/layout/public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./pages/public/home.component').then((m) => m.HomePageComponent),
      },
      {
        path: 'certificacoes',
        loadComponent: () => import('./pages/public/certifications.component').then((m) => m.CertificationsPageComponent),
      },
      {
        path: 'politica',
        loadComponent: () => import('./pages/public/policy.component').then((m) => m.PolicyPageComponent),
      },
      {
        path: 'reportar',
        loadComponent: () => import('./pages/public/report.component').then((m) => m.ReportPageComponent),
      },
      {
        path: 'contato',
        loadComponent: () => import('./pages/public/contact.component').then((m) => m.ContactPageComponent),
      },
    ],
  },

  // 404
  {
    path: '**',
    loadComponent: () => import('./pages/app/not-found.component').then((m) => m.NotFoundPageComponent),
  },
];
