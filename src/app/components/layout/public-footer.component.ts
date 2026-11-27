import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import { QmsService } from '../../core/services/qms.service';

const SOCIALS = ['linkedin', 'globe', 'mail'];

@Component({
  selector: 'app-public-footer',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="surface-card border-t border-themed" *transloco="let t">
      <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div class="flex flex-col items-start justify-between gap-8 lg:flex-row">
          <div class="max-w-sm">
            <a routerLink="/" class="flex items-center gap-2.5">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
                <app-icon name="shield-check" [size]="18" />
              </span>
              <span class="text-lg font-bold text-heading">{{ t('brand') }}</span>
            </a>
            <p class="mt-4 text-sm text-muted">{{ t('landing.footer.tagline') }}</p>
            <p class="mt-3 text-xs text-muted">{{ qms.organization().name }} · {{ qms.organization().unit }}</p>
          </div>
          <div class="flex flex-wrap gap-x-10 gap-y-2 text-sm">
            <a routerLink="/" class="text-muted transition hover:text-brand-600">{{ t('nav.home') }}</a>
            <a routerLink="/certificacoes" class="text-muted transition hover:text-brand-600">{{ t('nav.certifications') }}</a>
            <a routerLink="/politica" class="text-muted transition hover:text-brand-600">{{ t('nav.policy') }}</a>
            <a routerLink="/reportar" class="text-muted transition hover:text-brand-600">{{ t('nav.report') }}</a>
            <a routerLink="/contato" class="text-muted transition hover:text-brand-600">{{ t('nav.contact') }}</a>
          </div>
        </div>

        <div class="mt-8 flex flex-wrap gap-2">
          @for (c of qms.certifications(); track c.id) {
            <span class="inline-flex items-center gap-1.5 rounded-full border border-themed px-3 py-1 text-xs text-muted">
              <app-icon name="award" [size]="13" class="text-brand-500" />
              {{ c.standard }}
            </span>
          }
        </div>

        <div class="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">
          <p class="text-xs text-muted">© {{ year }} {{ t('brand') }}. {{ t('landing.footer.rights') }}</p>
          <div class="flex items-center gap-3">
            @for (icon of socials; track icon) {
              <a
                href="#"
                [attr.aria-label]="icon"
                class="flex h-9 w-9 items-center justify-center rounded-full border border-themed text-muted transition hover:text-brand-500"
              >
                <app-icon [name]="icon" [size]="16" />
              </a>
            }
          </div>
        </div>
      </div>
    </footer>
  `,
})
export class PublicFooterComponent {
  qms = inject(QmsService);
  protected readonly socials = SOCIALS;
  protected readonly year = new Date().getFullYear();
}
