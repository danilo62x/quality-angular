import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { CookieBannerComponent } from '../ui/cookie-banner.component';
import { ToastStackComponent } from '../ui/toast-stack.component';
import { PublicFooterComponent } from './public-footer.component';
import { PublicNavbarComponent } from './public-navbar.component';

@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, PublicNavbarComponent, PublicFooterComponent, ToastStackComponent, CookieBannerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex min-h-screen flex-col" style="background-color: var(--tx-body-bg)">
      <app-public-navbar />
      <main class="flex-1">
        <router-outlet />
      </main>
      <app-public-footer />
      <app-toast-stack />
      <app-cookie-banner />
    </div>
  `,
})
export class PublicLayoutComponent {
  constructor() {
    const router = inject(Router);
    // Equivalente ao <ScrollToTop /> da referência React: rola para o topo a
    // cada navegação dentro do site público.
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => window.scrollTo({ top: 0 }));
  }
}
