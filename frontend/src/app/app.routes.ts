import { Routes } from '@angular/router';

import { authGuard, guestGuard } from './core/guards';
import { Shell } from './layout/shell';
import { ForgotPassword } from './pages/auth/forgot-password';
import { Login } from './pages/auth/login';
import { Register } from './pages/auth/register';
import { ResetPassword } from './pages/auth/reset-password';
import { VerifyEmail } from './pages/auth/verify-email';
import { AssistantDetail } from './pages/app/assistant-detail';
import { Assistants } from './pages/app/assistants';
import { Chat } from './pages/app/chat';
import { History } from './pages/app/history';
import { Home } from './pages/app/home';
import { NotFound } from './pages/app/not-found';
import { Settings } from './pages/app/settings';
import { Soon } from './pages/app/soon';

export const routes: Routes = [
  {
    path: '',
    component: Shell,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', component: Home },
      { path: 'assistants', component: Assistants },
      { path: 'assistants/:slug', component: AssistantDetail },
      { path: 'chat/:id', component: Chat },
      { path: 'library', component: Soon, data: { titleKey: 'nav.library' } },
      { path: 'memory', component: Soon, data: { titleKey: 'nav.memory' } },
      { path: 'history', component: History },
      { path: 'settings', component: Settings },
    ],
  },
  { path: 'login', component: Login, canActivate: [guestGuard] },
  { path: 'register', component: Register, canActivate: [guestGuard] },
  { path: 'forgot-password', component: ForgotPassword, canActivate: [guestGuard] },
  { path: 'reset-password', component: ResetPassword },
  { path: 'verify-email', component: VerifyEmail },
  { path: '**', component: NotFound },
];
