import { ChangeDetectionStrategy, Component, ElementRef, EventEmitter, HostListener, Output, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import { LanguageSwitcherComponent } from '../ui/language-switcher.component';
import { AuthService } from '../../core/services/auth.service';
import { QmsService } from '../../core/services/qms.service';
import { UiService } from '../../core/services/ui.service';
import { docsToReview, pendingActions } from '../../core/data/query';
import { usePlural } from '../../lib/i18n';

interface AlertRow {
  id: string;
  text: string;
  hint: string;
  to: string;
  tone: 'error' | 'warning';
}

@Component({
  selector: 'app-app-header',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, LanguageSwitcherComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="surface-header sticky top-0 z-30 flex w-full border-b" *transloco="let t">
      <div class="flex flex-grow items-center justify-between gap-4 px-4 py-3 md:px-6 2xl:px-10">
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
            (click)="onToggleSidebar()"
            [attr.aria-label]="t('appNav.toggleSidebar')"
          >
            <app-icon name="menu" [size]="20" />
          </button>

          <button
            type="button"
            (click)="newNc.emit()"
            class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex"
          >
            <app-icon name="plus" [size]="18" />
            {{ t('ncs.open') }}
          </button>
        </div>

        <div class="flex items-center gap-2">
          <app-language-switcher />
          <button
            type="button"
            class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
            (click)="ui.toggleDarkMode()"
            [attr.aria-label]="t('common.theme')"
          >
            <app-icon [name]="ui.darkMode() ? 'sun' : 'moon'" [size]="18" />
          </button>

          <div class="relative" data-notif>
            <button
              type="button"
              class="relative flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800"
              [attr.aria-label]="t('appNav.notifications')"
              (click)="notifOpen.set(!notifOpen())"
            >
              <app-icon name="bell" [size]="18" />
              @if (alerts().length > 0) {
                <span class="absolute top-1.5 right-1.5 flex h-2 w-2">
                  <span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-error-400 opacity-75"></span>
                  <span class="relative inline-flex h-2 w-2 rounded-full bg-error-500"></span>
                </span>
              }
            </button>
            @if (notifOpen()) {
              <div class="surface-card absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-xl border shadow-theme-lg">
                <div class="flex items-center justify-between border-b border-themed px-4 py-3">
                  <p class="text-sm font-semibold text-heading">{{ t('appNav.notifications') }}</p>
                  <span class="text-xs text-muted">{{ t(pl('appNav.alertCount', alerts().length), { count: alerts().length }) }}</span>
                </div>
                @if (alerts().length === 0) {
                  <p class="px-4 py-6 text-center text-sm text-muted">{{ t('appNav.noAlerts') }}</p>
                } @else {
                  <ul class="max-h-72 divide-y divide-themed overflow-y-auto">
                    @for (a of alerts(); track a.id) {
                      <li>
                        <a
                          [routerLink]="a.to"
                          (click)="notifOpen.set(false)"
                          class="flex gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800"
                        >
                          <span [class]="'mt-1.5 flex h-2 w-2 shrink-0 rounded-full ' + (a.tone === 'error' ? 'bg-error-500' : 'bg-warning-500')"></span>
                          <div class="min-w-0 flex-1">
                            <p class="truncate text-sm font-medium text-heading">{{ a.text }}</p>
                            <p class="text-xs text-muted">{{ a.hint }}</p>
                          </div>
                        </a>
                      </li>
                    }
                  </ul>
                }
              </div>
            }
          </div>

          <div class="relative" data-dropdown>
            <button type="button" class="ml-1 flex items-center gap-3" (click)="dropdownOpen.set(!dropdownOpen())">
              <span class="hidden text-right lg:block">
                <span class="block text-sm font-medium text-heading">{{ auth.user()?.name || t('common.guest') }}</span>
                <span class="block text-xs text-muted">{{ auth.user()?.role || '—' }}</span>
              </span>
              <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 font-semibold text-white">
                {{ initials() }}
              </span>
              <app-icon name="chevron-down" [size]="16" class="text-muted" />
            </button>

            @if (dropdownOpen()) {
              <div class="surface-card absolute right-0 mt-3 w-56 rounded-xl border shadow-theme-lg">
                <div class="border-b border-themed px-4 py-3">
                  <p class="truncate text-sm font-medium text-heading">{{ auth.user()?.name || t('common.guest') }}</p>
                  <p class="truncate text-xs text-muted">{{ auth.user()?.email || '' }}</p>
                </div>
                <ul class="py-1">
                  <li>
                    <a
                      routerLink="/app/configuracoes"
                      class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800"
                      (click)="dropdownOpen.set(false)"
                    >
                      <app-icon name="settings" [size]="16" /> {{ t('appNav.settings') }}
                    </a>
                  </li>
                  <li>
                    <a
                      routerLink="/"
                      class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800"
                      (click)="dropdownOpen.set(false)"
                    >
                      <app-icon name="globe" [size]="16" /> {{ t('appNav.viewSite') }}
                    </a>
                  </li>
                </ul>
                <div class="border-t border-themed py-1">
                  <button
                    type="button"
                    class="flex w-full items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10"
                    (click)="handleLogout()"
                  >
                    <app-icon name="logout" [size]="16" /> {{ t('appNav.logout') }}
                  </button>
                </div>
              </div>
            }
          </div>
        </div>
      </div>
    </header>
  `,
})
export class AppHeaderComponent {
  ui = inject(UiService);
  auth = inject(AuthService);
  private qms = inject(QmsService);
  private router = inject(Router);
  private host = inject(ElementRef<HTMLElement>);
  private transloco = inject(TranslocoService);

  @Output() newNc = new EventEmitter<void>();

  protected pl = usePlural();
  protected readonly notifOpen = signal(false);
  protected readonly dropdownOpen = signal(false);

  // As pendências do sino saem dos mesmos cálculos das telas — nada de lista fixa.
  protected readonly alerts = computed<AlertRow[]>(() => {
    const now = new Date();
    const ncs = this.qms.ncs();
    const docs = this.qms.docs();
    const late = pendingActions(ncs, now).filter((r) => r.late);
    const review = docsToReview(docs, now);
    const rows: AlertRow[] = [];
    for (const row of late.slice(0, 3)) {
      rows.push({
        id: 'act-' + row.action.id,
        text: row.nc.code + ' — ' + row.action.what,
        hint: this.transloco.translate(this.pl('actions.lateBy', -row.daysLeft), { count: -row.daysLeft }),
        to: '/app/nao-conformidades/' + row.nc.id,
        tone: 'error',
      });
    }
    for (const doc of review.slice(0, 2)) {
      rows.push({
        id: 'doc-' + doc.id,
        text: doc.code + ' — ' + doc.title,
        hint: this.transloco.translate('docs.reviewDue'),
        to: '/app/documentos',
        tone: 'warning',
      });
    }
    return rows;
  });

  protected readonly initials = computed(() => {
    const user = this.auth.user();
    if (!user) return '?';
    return user.name
      .split(' ')
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');
  });

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    const target = e.target as Node;
    const root = this.host.nativeElement as HTMLElement;
    const notif = root.querySelector('[data-notif]');
    const dropdown = root.querySelector('[data-dropdown]');
    if (notif && !notif.contains(target)) this.notifOpen.set(false);
    if (dropdown && !dropdown.contains(target)) this.dropdownOpen.set(false);
  }

  protected onToggleSidebar() {
    if (window.innerWidth < 1024) this.ui.toggleSidebarMobile();
    else this.ui.toggleSidebar();
  }

  protected handleLogout() {
    this.auth.logout();
    this.router.navigate(['/login']);
    this.dropdownOpen.set(false);
  }
}
