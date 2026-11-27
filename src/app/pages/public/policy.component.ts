import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../../components/ui/icon-base.component';
import { BadgeComponent } from '../../components/ui/badge.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import { POLICY_GUIDELINES } from '../../core/data/mock';
import { formatIndicatorValue, indicatorState, lastValue, personById } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';

@Component({
  selector: 'app-policy-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8" *transloco="let t">
      <header>
        <p class="text-xs font-semibold tracking-wider text-brand-500 uppercase">{{ t('policy.eyebrow') }}</p>
        <h1 class="mt-1 text-3xl font-bold text-heading sm:text-title-md">{{ t('policy.pageTitle') }}</h1>
        <p class="mt-4 text-base text-muted">{{ t('policy.intro') }}</p>
      </header>

      <!-- Cabeçalho de documento controlado: versão, aprovação e revisão. -->
      <section class="surface-card mt-8 rounded-2xl border p-5">
        <div class="flex flex-wrap items-center gap-3">
          <app-badge color="brand" icon="file-check">{{ policyDoc()?.code ?? 'POL-01' }}</app-badge>
          <app-badge color="gray" icon="tag">{{ t('docs.version', { version: qms.organization().policyVersion }) }}</app-badge>
          <app-badge color="success" [dot]="true">{{ t('docStatuses.vigente') }}</app-badge>
        </div>
        <dl class="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <dt class="text-xs text-muted">{{ t('policy.approvedAt') }}</dt>
            <dd class="mt-0.5 text-sm font-medium text-heading">{{ formatDate(qms.organization().policyApprovedAt) }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted">{{ t('policy.approvedBy') }}</dt>
            <dd class="mt-0.5 text-sm font-medium text-heading">{{ lead()?.name ?? '—' }}</dd>
          </div>
          <div>
            <dt class="text-xs text-muted">{{ t('policy.unit') }}</dt>
            <dd class="mt-0.5 text-sm font-medium text-heading">{{ qms.organization().unit }}</dd>
          </div>
        </dl>
      </section>

      <section class="mt-10">
        <h2 class="text-lg font-semibold text-heading">{{ t('policy.statementTitle') }}</h2>
        <blockquote class="mt-4 rounded-2xl border-l-4 border-brand-500 bg-brand-50/60 p-5 text-base leading-relaxed text-body dark:bg-brand-500/10">
          {{ t('policy.statement', { organization: qms.organization().name }) }}
        </blockquote>
      </section>

      <section class="mt-10">
        <h2 class="text-lg font-semibold text-heading">{{ t('policy.guidelinesTitle') }}</h2>
        <p class="mt-2 text-sm text-muted">{{ t('policy.guidelinesIntro') }}</p>
        <ol class="mt-5 space-y-4">
          @for (g of guidelines; track g.title; let index = $index) {
            <li class="surface-card flex gap-4 rounded-2xl border p-5">
              <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-500 text-sm font-bold text-white">
                {{ index + 1 }}
              </span>
              <div class="min-w-0">
                <h3 class="text-sm font-semibold text-heading">{{ g.title }}</h3>
                <p class="mt-1 text-sm text-muted">{{ g.text }}</p>
              </div>
            </li>
          }
        </ol>
      </section>

      <section class="mt-10">
        <h2 class="text-lg font-semibold text-heading">{{ t('policy.objectivesTitle') }}</h2>
        <p class="mt-2 text-sm text-muted">{{ t('policy.objectivesIntro') }}</p>
        <div class="mt-5 overflow-x-auto">
          <table class="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr class="border-b border-themed text-xs text-muted uppercase">
                <th class="py-2 pr-4 font-medium">{{ t('policy.objective') }}</th>
                <th class="py-2 pr-4 font-medium">{{ t('policy.process') }}</th>
                <th class="py-2 pr-4 font-medium">{{ t('indicators.goal') }}</th>
                <th class="py-2 font-medium">{{ t('common.status') }}</th>
              </tr>
            </thead>
            <tbody>
              @for (indicator of objectiveIndicators(); track indicator.id) {
                @let state = indicatorState(indicator);
                @let value = lastValue(indicator);
                <tr class="border-b border-themed last:border-0">
                  <td class="py-2.5 pr-4 text-body">{{ indicator.name }}</td>
                  <td class="py-2.5 pr-4 text-muted">{{ processName(indicator.processId) }}</td>
                  <td class="py-2.5 pr-4 text-body">
                    {{ formatValue(indicator.goal, indicator.unit) }}
                    <span class="ml-1 text-xs text-muted">({{ t('directions.' + indicator.direction) }})</span>
                  </td>
                  <td class="py-2.5">
                    @if (state && value !== null) {
                      <app-badge [color]="state === 'na-meta' ? 'success' : state === 'atencao' ? 'warning' : 'error'" [dot]="true">
                        {{ formatValue(value, indicator.unit) }}
                      </app-badge>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      <section class="surface-card mt-10 flex flex-col items-start gap-4 rounded-2xl border p-6 sm:flex-row sm:items-center">
        <span class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
          <app-icon name="alert-circle" [size]="22" />
        </span>
        <div class="min-w-0 flex-1">
          <h2 class="text-sm font-semibold text-heading">{{ t('policy.reportTitle') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('policy.reportDesc') }}</p>
        </div>
        <a routerLink="/reportar" class="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600">
          {{ t('nav.report') }}
          <app-icon name="arrow-right" [size]="16" />
        </a>
      </section>
    </div>
  `,
})
export class PolicyPageComponent {
  qms = inject(QmsService);
  private lang = activeLang();

  protected readonly guidelines = POLICY_GUIDELINES;
  protected readonly indicatorState = indicatorState;
  protected readonly lastValue = lastValue;

  constructor() {
    usePageTitle('policy.pageTitle');
  }

  protected readonly lead = computed(() => personById(this.qms.people(), this.qms.organization().qualityLeadId));
  protected readonly policyDoc = computed(() => this.qms.docs().find((d) => d.code === 'POL-01'));
  protected readonly objectiveIndicators = computed(() => this.qms.indicators().slice(0, 8));

  protected processName(id: number) {
    return this.qms.processes().find((p) => p.id === id)?.name ?? '—';
  }

  protected formatValue(value: number, unit: string) {
    return formatIndicatorValue(value, unit, this.lang());
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
