import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { ApexChartComponent } from '../../components/ui/apex-chart.component';
import { KpiCardComponent } from '../../components/qu/kpi-card.component';
import { NcStatusPillComponent, ReviewStatePillComponent, SeverityPillComponent } from '../../components/qu/status-pill.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import {
  NC_FLOW,
  auditsInMonth,
  auditsPlannedAhead,
  countByStatus,
  docReviewDays,
  docReviewState,
  docsToReview,
  lateActionCount,
  ncsByProcess,
  onTargetCount,
  openNcs,
  pendingActions,
  personById,
  processById,
} from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { ApexOptions } from 'apexcharts';

const STATUS_COLOR: Record<string, string> = {
  aberta: '#f04438',
  'em-analise': '#f79009',
  'em-acao': '#465fff',
  'aguardando-eficacia': '#98a2b3',
  encerrada: '#12b76a',
};

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    AvatarComponent,
    EmptyStateComponent,
    ApexChartComponent,
    KpiCardComponent,
    NcStatusPillComponent,
    ReviewStatePillComponent,
    SeverityPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('dashboard.title')"
        [subtitle]="t('dashboard.subtitle')"
        [crumbs]="[{ label: t('brand'), href: '/app', icon: 'shield-check' }, { label: t('dashboard.title') }]"
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-kpi-card
          [title]="t('dashboard.openNcs')"
          [value]="open().length"
          icon="alert-triangle"
          accent="error"
          [hint]="t(pl('dashboard.openNcsHint', qms.ncs().length), { count: qms.ncs().length })"
        />
        <app-kpi-card
          [title]="t('dashboard.lateActions')"
          [value]="late()"
          icon="clock"
          [accent]="late() > 0 ? 'warning' : 'success'"
          [hint]="t('dashboard.lateActionsHint')"
        />
        <app-kpi-card
          [title]="t('dashboard.monthAudits')"
          [value]="monthAudits().length"
          icon="clipboard-check"
          accent="brand"
          [hint]="t(pl('dashboard.monthAuditsHint', plannedCount()), { count: plannedCount() })"
        />
        <app-kpi-card
          [title]="t('dashboard.onTarget')"
          [value]="targetPct() + '%'"
          icon="target"
          [accent]="targetPct() >= 70 ? 'success' : 'warning'"
          [hint]="t('dashboard.onTargetHint', { hit: onTarget(), total: qms.indicators().length })"
        />
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <section class="surface-card min-w-0 rounded-2xl border p-5 xl:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-base font-semibold text-heading">{{ t('dashboard.byProcess') }}</h2>
              <p class="mt-0.5 text-xs text-muted">{{ t('dashboard.byProcessHint') }}</p>
            </div>
            <a routerLink="/app/nao-conformidades" class="text-sm font-medium text-brand-500 hover:text-brand-600">{{ t('common.viewAll') }}</a>
          </div>
          <div class="-mx-2 mt-4">
            <app-apex-chart type="bar" [height]="340" [series]="$any(processSeries())" [options]="processOptions()" />
          </div>
        </section>

        <section class="surface-card min-w-0 rounded-2xl border p-5">
          <h2 class="text-base font-semibold text-heading">{{ t('dashboard.byStatus') }}</h2>
          <p class="mt-0.5 text-xs text-muted">{{ t('dashboard.byStatusHint') }}</p>
          <div class="-mx-2 mt-4">
            <app-apex-chart type="donut" [height]="320" [series]="$any(byStatusSeries())" [options]="statusOptions()" />
          </div>
        </section>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <section class="surface-card min-w-0 rounded-2xl border">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.upcoming') }}</h2>
            <span class="text-xs text-muted">{{ t('dashboard.upcomingHint') }}</span>
          </div>
          @if (upcoming().length === 0) {
            <app-empty-state icon="check-circle" [title]="t('dashboard.noActions')" [description]="t('dashboard.noActionsDesc')" />
          } @else {
            <ul class="divide-y divide-themed">
              @for (row of upcoming(); track row.action.id) {
                @let owner = personById(qms.people(), row.action.ownerId);
                <li>
                  <a
                    [routerLink]="'/app/nao-conformidades/' + row.nc.id"
                    class="flex items-start gap-3 px-5 py-3.5 transition hover:bg-gray-50 dark:hover:bg-white/5"
                  >
                    <span
                      [class]="
                        'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ' +
                        (row.late ? 'bg-error-50 text-error-500 dark:bg-error-500/15' : 'bg-brand-50 text-brand-500 dark:bg-brand-500/15')
                      "
                    >
                      <app-icon [name]="row.late ? 'alert-triangle' : 'clock'" [size]="18" />
                    </span>
                    <div class="min-w-0 flex-1">
                      <p class="truncate text-sm font-medium text-heading">{{ row.action.what }}</p>
                      <p class="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span class="font-semibold text-brand-500">{{ row.nc.code }}</span>
                        <span class="inline-flex items-center gap-1.5">
                          <app-avatar [src]="owner?.avatar" [name]="owner?.name" size="xs" />
                          {{ owner?.name ?? '—' }}
                        </span>
                        <span>{{ formatDate(row.action.dueAt) }}</span>
                      </p>
                    </div>
                    <span [class]="'shrink-0 text-xs font-medium ' + (row.late ? 'text-error-500' : 'text-muted')">
                      {{
                        row.late
                          ? t(pl('actions.lateBy', -row.daysLeft), { count: -row.daysLeft })
                          : row.daysLeft === 0
                            ? t('actions.dueToday')
                            : t(pl('actions.daysLeft', row.daysLeft), { count: row.daysLeft })
                      }}
                    </span>
                  </a>
                </li>
              }
            </ul>
          }
        </section>

        <section class="surface-card min-w-0 rounded-2xl border">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.toReview') }}</h2>
            <a routerLink="/app/documentos" class="text-sm font-medium text-brand-500 hover:text-brand-600">{{ t('common.viewAll') }}</a>
          </div>
          @if (review().length === 0) {
            <app-empty-state icon="file-check" [title]="t('dashboard.noReview')" [description]="t('dashboard.noReviewDesc')" />
          } @else {
            <ul class="divide-y divide-themed">
              @for (doc of review(); track doc.id) {
                @let left = docReviewDays(doc, now);
                <li class="flex items-start gap-3 px-5 py-3.5">
                  <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-600 dark:bg-warning-500/15">
                    <app-icon name="file-text" [size]="18" />
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">
                      <span class="text-brand-500">{{ doc.code }}</span> · {{ doc.title }}
                    </p>
                    <p class="mt-0.5 text-xs text-muted">
                      {{ left < 0 ? t(pl('docs.overdueBy', -left), { count: -left }) : t(pl('docs.dueIn', left), { count: left }) }}
                    </p>
                  </div>
                  <app-review-state-pill [state]="docReviewState(doc, now)" />
                </li>
              }
            </ul>
          }
        </section>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <section class="surface-card min-w-0 rounded-2xl border">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.recentNcs') }}</h2>
            <a routerLink="/app/nao-conformidades" class="text-sm font-medium text-brand-500 hover:text-brand-600">{{ t('common.viewAll') }}</a>
          </div>
          <ul class="divide-y divide-themed">
            @for (nc of recentOpen(); track nc.id) {
              <li>
                <a
                  [routerLink]="'/app/nao-conformidades/' + nc.id"
                  class="flex flex-wrap items-center gap-3 px-5 py-3.5 transition hover:bg-gray-50 dark:hover:bg-white/5"
                >
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">{{ nc.title }}</p>
                    <p class="mt-0.5 text-xs text-muted">
                      <span class="font-semibold text-brand-500">{{ nc.code }}</span> · {{ processName(nc.processId) }} · {{ formatDate(nc.openedAt) }}
                    </p>
                  </div>
                  <app-severity-pill [severity]="nc.severity" />
                  <app-nc-status-pill [status]="nc.status" />
                </a>
              </li>
            }
          </ul>
        </section>

        <section class="surface-card min-w-0 rounded-2xl border">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-themed px-5 py-4">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.nextAudits') }}</h2>
            <a routerLink="/app/auditorias" class="text-sm font-medium text-brand-500 hover:text-brand-600">{{ t('common.viewAll') }}</a>
          </div>
          @if (nextAudits().length === 0) {
            <app-empty-state icon="clipboard-check" [title]="t('dashboard.noAudits')" [description]="t('dashboard.noAuditsDesc')" />
          } @else {
            <ul class="divide-y divide-themed">
              @for (audit of nextAudits(); track audit.id) {
                <li class="flex items-start gap-3 px-5 py-3.5">
                  <span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                    <app-icon name="calendar" [size]="18" />
                  </span>
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">
                      <span class="text-brand-500">{{ audit.code }}</span> · {{ audit.standard }}
                    </p>
                    <p class="mt-0.5 truncate text-xs text-muted">{{ audit.scope }}</p>
                  </div>
                  <span class="shrink-0 text-xs text-muted">{{ formatDate(audit.plannedFor) }}</span>
                </li>
              }
            </ul>
          }
        </section>
      </div>
    </ng-container>
  `,
})
export class DashboardPageComponent {
  qms = inject(QmsService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly personById = personById;
  protected readonly docReviewDays = docReviewDays;
  protected readonly docReviewState = docReviewState;
  protected readonly now = new Date();
  protected pl = usePlural();

  constructor() {
    usePageTitle('dashboard.title');
  }

  protected readonly open = computed(() => openNcs(this.qms.ncs()));
  protected readonly late = computed(() => lateActionCount(this.qms.ncs(), this.now));
  protected readonly monthAudits = computed(() => auditsInMonth(this.qms.audits(), this.now));
  protected readonly plannedCount = computed(() => this.qms.audits().filter((a) => a.doneAt === null).length);
  protected readonly onTarget = computed(() => onTargetCount(this.qms.indicators()));
  protected readonly targetPct = computed(() => {
    const total = this.qms.indicators().length;
    return total === 0 ? 0 : Math.round((this.onTarget() / total) * 100);
  });

  protected readonly byProcess = computed(() => ncsByProcess(this.qms.ncs(), this.qms.processes()));
  protected readonly byStatus = computed(() => countByStatus(this.qms.ncs()));
  protected readonly byStatusSeries = computed(() => NC_FLOW.map((s) => this.byStatus()[s]));
  protected readonly upcoming = computed(() => pendingActions(this.qms.ncs(), this.now).slice(0, 6));
  protected readonly review = computed(() => docsToReview(this.qms.docs(), this.now).slice(0, 5));
  protected readonly nextAudits = computed(() => auditsPlannedAhead(this.qms.audits(), this.now).slice(0, 3));
  protected readonly recentOpen = computed(() =>
    [...this.open()].sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1)).slice(0, 5)
  );

  protected readonly processSeries = computed(() => [
    { name: this.transloco.translate('dashboard.seriesOpen'), data: this.byProcess().map((r) => r.open) },
    { name: this.transloco.translate('dashboard.seriesClosed'), data: this.byProcess().map((r) => r.total - r.open) },
  ]);

  protected readonly processOptions = computed<ApexOptions>(() => {
    const processes = this.qms.processes();
    return {
      chart: { type: 'bar', stacked: true },
      plotOptions: { bar: { horizontal: true, borderRadius: 4, barHeight: '60%' } },
      colors: ['#f04438', '#12b76a'],
      xaxis: { categories: this.byProcess().map((r) => processById(processes, r.processId)?.name ?? '—') },
      legend: { show: true, position: 'top', horizontalAlign: 'left' },
    };
  });

  protected readonly statusOptions = computed<ApexOptions>(() => ({
    chart: { type: 'donut' },
    labels: NC_FLOW.map((s) => this.transloco.translate('ncStatuses.' + s)),
    colors: NC_FLOW.map((s) => STATUS_COLOR[s]),
    legend: { show: true, position: 'bottom' },
    plotOptions: { pie: { donut: { size: '68%' } } },
  }));

  protected processName(id: number) {
    return processById(this.qms.processes(), id)?.name ?? '—';
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
