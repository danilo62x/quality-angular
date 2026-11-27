import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../../components/ui/icon-base.component';
import { BadgeComponent } from '../../components/ui/badge.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService, quImage } from '../../core/services/qms.service';
import { daysUntil } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { Certification } from '../../core/data/types';

@Component({
  selector: 'app-certifications-page',
  standalone: true,
  imports: [TranslocoModule, IconComponent, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <section class="relative overflow-hidden bg-gradient-to-br from-brand-700 to-brand-900">
        <div class="absolute inset-0" aria-hidden="true">
          <img [src]="heroImage" alt="" class="h-full w-full object-cover opacity-20" />
          <div class="absolute inset-0 bg-gradient-to-br from-brand-800/85 to-brand-900/90"></div>
        </div>
        <div class="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <h1 class="text-3xl font-bold text-white sm:text-title-md">{{ t('certs.pageTitle') }}</h1>
          <p class="mt-4 max-w-2xl text-base text-white/85">{{ t('certs.pageSubtitle') }}</p>
          <p class="mt-6 max-w-3xl rounded-xl bg-white/10 p-4 text-sm text-white/90">
            <span class="font-semibold">{{ t('certs.scopeLabel') }}: </span>
            {{ qms.organization().scope }}
          </p>
        </div>
      </section>

      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="space-y-8">
          @for (cert of qms.certifications(); track cert.id) {
            @let left = daysUntil(cert.validUntil, now);
            @let expiring = left <= 180;
            <article class="surface-card overflow-hidden rounded-2xl border shadow-theme-sm">
              <div class="flex flex-col gap-6 p-6 lg:flex-row">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-3">
                    <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                      <app-icon name="award" [size]="22" />
                    </span>
                    <div class="min-w-0">
                      <h2 class="text-lg font-semibold text-heading">{{ cert.standard }}</h2>
                      <p class="text-sm text-muted">{{ cert.title }}</p>
                    </div>
                    @if (expiring) {
                      <app-badge color="warning" icon="clock">{{ t('certs.renewSoon') }}</app-badge>
                    } @else {
                      <app-badge color="success" icon="check-circle">{{ t('certs.valid') }}</app-badge>
                    }
                  </div>

                  <p class="mt-4 text-sm text-body">{{ cert.scope }}</p>

                  <dl class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div class="rounded-xl border border-themed px-3 py-2.5">
                      <dt class="text-xs text-muted">{{ t('certs.body') }}</dt>
                      <dd class="mt-0.5 text-sm font-medium text-heading">{{ cert.body }}</dd>
                    </div>
                    <div class="rounded-xl border border-themed px-3 py-2.5">
                      <dt class="text-xs text-muted">{{ t('certs.number') }}</dt>
                      <dd class="mt-0.5 text-sm font-medium text-heading">{{ cert.certificate }}</dd>
                    </div>
                    <div class="rounded-xl border border-themed px-3 py-2.5">
                      <dt class="text-xs text-muted">{{ t('certs.issuedAt') }}</dt>
                      <dd class="mt-0.5 text-sm font-medium text-heading">{{ formatDate(cert.issuedAt) }}</dd>
                    </div>
                    <div class="rounded-xl border border-themed px-3 py-2.5">
                      <dt class="text-xs text-muted">{{ t('certs.validUntil') }}</dt>
                      <dd class="mt-0.5 text-sm font-medium text-heading">{{ formatDate(cert.validUntil) }}</dd>
                      <dd class="mt-0.5 text-xs text-muted">{{ left < 0 ? t('certs.expired') : t(pl('certs.daysLeft', left), { count: left }) }}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div class="border-t border-themed bg-gray-50/60 px-6 py-5 dark:bg-white/[0.02]">
                <h3 class="text-sm font-semibold text-heading">{{ t('certs.history') }}</h3>
                <div class="mt-4 overflow-x-auto">
                  <table class="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr class="border-b border-themed text-xs text-muted uppercase">
                        <th class="py-2 pr-4 font-medium">{{ t('certs.date') }}</th>
                        <th class="py-2 pr-4 font-medium">{{ t('certs.kind') }}</th>
                        <th class="py-2 pr-4 font-medium">{{ t('certs.findings') }}</th>
                        <th class="py-2 font-medium">{{ t('certs.result') }}</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (entry of sortedHistory(cert); track entry.at) {
                        <tr class="border-b border-themed last:border-0">
                          <td class="py-2.5 pr-4 text-body">{{ formatDate(entry.at) }}</td>
                          <td class="py-2.5 pr-4"><app-badge color="gray">{{ t('certKinds.' + entry.kind) }}</app-badge></td>
                          <td class="py-2.5 pr-4 text-body">{{ t(pl('certs.findingCount', entry.findings), { count: entry.findings }) }}</td>
                          <td class="py-2.5">
                            <app-badge [color]="entry.result === 'recomendado' ? 'success' : 'warning'" [dot]="true">
                              {{ t('certResults.' + entry.result) }}
                            </app-badge>
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>
              </div>
            </article>
          }
        </div>
      </section>
    </ng-container>
  `,
})
export class CertificationsPageComponent {
  qms = inject(QmsService);
  private lang = activeLang();

  protected readonly now = new Date();
  protected readonly daysUntil = daysUntil;
  protected readonly heroImage = quImage('certificacao-auditoria', 1400, 600);
  protected pl = usePlural();

  constructor() {
    usePageTitle('certs.pageTitle');
  }

  protected sortedHistory(cert: Certification) {
    return [...cert.history].sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
