import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '../../components/ui/icon-base.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService, quImage } from '../../core/services/qms.service';
import { auditsInMonth, daysUntil, docsByStatus, onTargetCount, openNcs } from '../../core/data/query';
import { formatDate, formatNumber } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';

const STEPS = [
  { key: 'describe', icon: 'edit' },
  { key: 'analyse', icon: 'fishbone' },
  { key: 'act', icon: 'clipboard-list' },
  { key: 'verify', icon: 'shield-check' },
];

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <!-- Hero — overlay em absolute inset-0, conteúdo em relative. Nunca -z-10. -->
      <section class="relative overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-brand-800">
        <div class="absolute inset-0" aria-hidden="true">
          <img [src]="heroImage" alt="" class="h-full w-full object-cover opacity-25" />
          <div class="absolute inset-0 bg-gradient-to-br from-brand-800/85 via-brand-700/80 to-brand-900/90"></div>
        </div>

        <div class="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 md:py-28 lg:px-8">
          <div class="grid items-center gap-12 lg:grid-cols-2">
            <div class="min-w-0">
              <span class="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
                <app-icon name="award" [size]="14" />
                {{ t('home.hero.badge', { standard: firstCertStandard() }) }}
              </span>
              <h1 class="mt-5 text-3xl leading-tight font-bold text-white sm:text-title-md lg:text-title-lg">{{ t('home.hero.title') }}</h1>
              <p class="mt-5 max-w-xl text-base text-white/85 sm:text-lg">{{ t('home.hero.subtitle') }}</p>

              <div class="mt-8 flex flex-wrap gap-3">
                <a routerLink="/certificacoes" class="inline-flex h-12 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-600 transition hover:bg-brand-50">
                  <app-icon name="award" [size]="18" />
                  {{ t('home.hero.certifications') }}
                </a>
                <a routerLink="/reportar" class="inline-flex h-12 items-center gap-2 rounded-lg border border-white/40 px-6 text-sm font-semibold text-white transition hover:bg-white/10">
                  {{ t('home.hero.report') }}
                  <app-icon name="arrow-right" [size]="18" />
                </a>
              </div>

              <div class="mt-8 flex flex-wrap items-center gap-x-8 gap-y-3 text-sm text-white/85">
                <span class="inline-flex items-center gap-2">
                  <app-icon name="check-circle" [size]="16" />
                  {{ t('home.hero.point1') }}
                </span>
                <span class="inline-flex items-center gap-2">
                  <app-icon name="shield-check" [size]="16" />
                  {{ t('home.hero.point2') }}
                </span>
              </div>
            </div>

            <div class="relative min-w-0">
              <img [src]="inspectionImage" alt="" class="h-64 w-full rounded-3xl object-cover shadow-theme-xl sm:h-80 lg:h-96" />
              <div class="surface-card absolute right-4 -bottom-6 left-4 rounded-2xl border p-4 shadow-theme-lg sm:right-auto sm:left-8 sm:w-72">
                <p class="text-xs text-muted">{{ t('home.hero.cardLabel') }}</p>
                <p class="mt-1 text-title-sm font-bold text-heading">{{ t('home.hero.cardValue', { closed: closed(), total: qms.ncs().length }) }}</p>
                <p class="mt-1 text-xs text-muted">{{ t(pl('home.hero.cardHint', open().length), { count: open().length }) }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Números do sistema -->
      <section class="surface-card border-y border-themed">
        <div class="mx-auto max-w-7xl px-4 py-14 pt-16 sm:px-6 lg:px-8">
          <div class="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            @for (item of numbers(); track item.label) {
              <div class="min-w-0 text-center">
                <p class="text-title-sm font-bold break-words text-brand-500">{{ item.value }}</p>
                <p class="mt-1 text-sm text-muted">{{ item.label }}</p>
              </div>
            }
          </div>
          <p class="mt-8 text-center text-xs text-muted">{{ t(pl('home.numbers.hint', monthAudits()), { count: monthAudits() }) }}</p>
        </div>
      </section>

      <!-- Política da qualidade -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="grid items-center gap-10 lg:grid-cols-2">
          <div class="min-w-0">
            <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.policy.eyebrow') }}</p>
            <h2 class="mt-1 text-2xl font-bold text-heading sm:text-title-sm">{{ t('home.policy.title') }}</h2>
            <p class="mt-4 text-sm text-muted">{{ t('home.policy.body') }}</p>
            <div class="mt-5 inline-flex flex-wrap items-center gap-3 rounded-xl border border-themed px-4 py-3 text-sm">
              <span class="inline-flex items-center gap-1.5 font-medium text-heading">
                <app-icon name="file-check" [size]="16" class="text-brand-500" />
                {{ t('home.policy.version', { version: qms.organization().policyVersion }) }}
              </span>
              <span class="text-muted">{{ t('home.policy.approved', { date: formatDate(qms.organization().policyApprovedAt) }) }}</span>
            </div>
            <div class="mt-6">
              <a routerLink="/politica" class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600">
                {{ t('home.policy.cta') }}
                <app-icon name="arrow-right" [size]="16" />
              </a>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            @for (p of firstProcesses(); track p.id) {
              <div class="surface-card rounded-2xl border p-4 shadow-theme-sm">
                <span class="flex h-10 w-10 items-center justify-center rounded-xl" [style.background-color]="p.color + '1f'" [style.color]="p.color">
                  <app-icon [name]="p.icon" [size]="18" />
                </span>
                <h3 class="mt-3 text-sm font-semibold text-heading">{{ p.name }}</h3>
              </div>
            }
          </div>
        </div>
      </section>

      <!-- Certificações -->
      <section class="surface-card border-y border-themed">
        <div class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div class="mx-auto max-w-2xl text-center">
            <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.certs.eyebrow') }}</p>
            <h2 class="mt-1 text-2xl font-bold text-heading sm:text-title-sm">{{ t('home.certs.title') }}</h2>
            <p class="mt-3 text-sm text-muted">{{ t('home.certs.subtitle') }}</p>
          </div>

          <div class="mt-10 grid gap-6 md:grid-cols-3">
            @for (cert of qms.certifications(); track cert.id) {
              @let left = daysUntil(cert.validUntil, now);
              <article class="rounded-2xl border border-themed p-5">
                <div class="flex items-center gap-3">
                  <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                    <app-icon name="award" [size]="20" />
                  </span>
                  <div class="min-w-0">
                    <h3 class="truncate text-sm font-semibold text-heading">{{ cert.standard }}</h3>
                    <p class="truncate text-xs text-muted">{{ cert.title }}</p>
                  </div>
                </div>
                <p class="mt-4 line-clamp-3 text-sm text-muted">{{ cert.scope }}</p>
                <dl class="mt-4 space-y-1 text-xs">
                  <div class="flex justify-between gap-2">
                    <dt class="text-muted">{{ t('certs.body') }}</dt>
                    <dd class="text-right font-medium text-body">{{ cert.body }}</dd>
                  </div>
                  <div class="flex justify-between gap-2">
                    <dt class="text-muted">{{ t('certs.validUntil') }}</dt>
                    <dd class="text-right font-medium text-body">{{ formatDate(cert.validUntil) }}</dd>
                  </div>
                </dl>
                <p class="mt-3 text-xs text-muted">{{ t(pl('certs.daysLeft', max0(left)), { count: max0(left) }) }}</p>
              </article>
            }
          </div>

          <div class="mt-10 text-center">
            <a routerLink="/certificacoes" class="inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-5 text-sm font-medium text-body transition hover:text-heading">
              {{ t('home.certs.cta') }}
              <app-icon name="arrow-right" [size]="16" />
            </a>
          </div>
        </div>
      </section>

      <!-- Como reportar -->
      <section class="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div class="mx-auto max-w-2xl text-center">
          <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('home.report.eyebrow') }}</p>
          <h2 class="mt-1 text-2xl font-bold text-heading sm:text-title-sm">{{ t('home.report.title') }}</h2>
          <p class="mt-3 text-sm text-muted">{{ t('home.report.subtitle') }}</p>
        </div>

        <div class="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          @for (step of steps; track step.key; let index = $index) {
            <div class="surface-card rounded-2xl border p-5 shadow-theme-sm">
              <div class="flex items-center gap-3">
                <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                  <app-icon [name]="step.icon" [size]="20" />
                </span>
                <span class="text-xs font-semibold text-muted">{{ t('home.report.step', { number: index + 1 }) }}</span>
              </div>
              <h3 class="mt-4 text-sm font-semibold text-heading">{{ t('home.report.' + step.key + '.title') }}</h3>
              <p class="mt-1.5 text-sm text-muted">{{ t('home.report.' + step.key + '.desc') }}</p>
            </div>
          }
        </div>

        <div class="mt-10 flex flex-col items-center gap-4 rounded-2xl border border-brand-200 bg-brand-50/60 p-6 text-center dark:border-brand-500/30 dark:bg-brand-500/10">
          <p class="text-sm text-body">{{ t('home.report.anonymous') }}</p>
          <a routerLink="/reportar" class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600">
            <app-icon name="alert-circle" [size]="16" />
            {{ t('home.report.cta') }}
          </a>
        </div>
      </section>
    </ng-container>
  `,
})
export class HomePageComponent {
  qms = inject(QmsService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly steps = STEPS;
  protected pl = usePlural();
  protected readonly now = new Date();
  protected readonly daysUntil = daysUntil;
  protected readonly max0 = (v: number) => Math.max(v, 0);
  protected readonly heroImage = quImage('planta-usinagem-hero', 1400, 800);
  protected readonly inspectionImage = quImage('inspecao-dimensional', 900, 640);

  constructor() {
    usePageTitle();
  }

  protected readonly open = computed(() => openNcs(this.qms.ncs()));
  protected readonly closed = computed(() => this.qms.ncs().filter((n) => n.status === 'encerrada').length);
  protected readonly monthAudits = computed(() => auditsInMonth(this.qms.audits(), this.now).length);
  protected readonly firstProcesses = computed(() => this.qms.processes().slice(0, 6));
  protected readonly firstCertStandard = computed(() => this.qms.certifications()[0]?.standard ?? 'ISO 9001:2015');

  protected readonly numbers = computed(() => {
    const lang = this.lang();
    const t = (key: string) => this.transloco.translate(key);
    return [
      { value: formatNumber(this.qms.processes().length, lang), label: t('home.numbers.processes') },
      { value: formatNumber(docsByStatus(this.qms.docs(), 'vigente').length, lang), label: t('home.numbers.docs') },
      { value: formatNumber(this.qms.audits().filter((a) => a.doneAt !== null).length, lang), label: t('home.numbers.audits') },
      { value: onTargetCount(this.qms.indicators()) + '/' + this.qms.indicators().length, label: t('home.numbers.indicators') },
    ];
  });

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
