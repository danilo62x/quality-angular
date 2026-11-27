import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';

@Component({
  selector: 'app-app-footer',
  standalone: true,
  imports: [RouterLink, TranslocoModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="surface-header border-t px-4 py-4 md:px-6 2xl:px-10" *transloco="let t">
      <div class="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <p class="text-xs text-muted">© {{ year }} {{ t('brand') }}. {{ t('landing.footer.rights') }}</p>
        <div class="flex items-center gap-4 text-xs text-muted">
          <a routerLink="/politica" class="hover:text-brand-500">{{ t('nav.policy') }}</a>
          <a routerLink="/certificacoes" class="hover:text-brand-500">{{ t('nav.certifications') }}</a>
          <a routerLink="/reportar" class="hover:text-brand-500">{{ t('nav.report') }}</a>
        </div>
      </div>
    </footer>
  `,
})
export class AppFooterComponent {
  protected readonly year = new Date().getFullYear();
}
