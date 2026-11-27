import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { FilterBarComponent } from '../../components/ui/filter-bar.component';
import { FilterSelectComponent } from '../../components/ui/filter-select.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { KpiCardComponent } from '../../components/qu/kpi-card.component';
import { IndicatorCardComponent } from '../../components/qu/indicator-card.component';
import { MeasureDialogComponent } from '../../components/qu/measure-dialog.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import { UiService } from '../../core/services/ui.service';
import { FiltersService } from '../../core/services/filters.service';
import {
  formatIndicatorValue,
  formatMonthLong,
  indicatorState,
  indicatorTrend,
  onTargetCount,
  processById,
  type IndicatorState,
} from '../../core/data/query';
import { activeLang } from '../../lib/lang';
import type { Indicator, IndicatorDirection } from '../../core/data/types';

const STATES: IndicatorState[] = ['na-meta', 'atencao', 'fora'];

@Component({
  selector: 'app-indicators-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    KpiCardComponent,
    IndicatorCardComponent,
    MeasureDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('indicators.pageTitle')"
        [subtitle]="t('indicators.pageSubtitle')"
        [crumbs]="[{ label: t('brand'), href: '/app', icon: 'shield-check' }, { label: t('indicators.pageTitle') }]"
        [hasAction]="false"
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-kpi-card [title]="t('indicators.kpiOnTarget')" [value]="onTarget() + '/' + qms.indicators().length" icon="target" accent="success" />
        <app-kpi-card [title]="t('indicators.kpiOff')" [value]="off()" icon="alert-triangle" [accent]="off() > 0 ? 'error' : 'success'" />
        <app-kpi-card
          [title]="t('indicators.kpiWorsening')"
          [value]="worsening()"
          icon="trending-down"
          accent="warning"
          [hint]="t('indicators.kpiWorseningHint')"
        />
        <app-kpi-card
          [title]="t('indicators.kpiMonth')"
          [value]="lastMonthLabel()"
          icon="calendar"
          accent="brand"
          [hint]="t('indicators.kpiMonthHint')"
        />
      </div>

      <div class="mt-6">
        <app-filter-bar [searchable]="false">
          <app-filter-select [label]="t('ncs.process')" [value]="String(filters.processId())" (valueChange)="onProcess($event)">
            <option value="todos">{{ t('common.all') }}</option>
            @for (p of qms.processes(); track p.id) {
              <option [value]="String(p.id)">{{ p.name }}</option>
            }
          </app-filter-select>
          <app-filter-select [label]="t('common.status')" [value]="state()" (valueChange)="onState($event)">
            <option value="todos">{{ t('common.all') }}</option>
            @for (s of states; track s) {
              <option [value]="s">{{ t('indicatorStates.' + s) }}</option>
            }
          </app-filter-select>
          <app-filter-select [label]="t('indicators.direction')" [value]="direction()" (valueChange)="onDirection($event)">
            <option value="todos">{{ t('common.all') }}</option>
            <option value="maior-melhor">{{ t('directions.maior-melhor') }}</option>
            <option value="menor-melhor">{{ t('directions.menor-melhor') }}</option>
          </app-filter-select>
        </app-filter-bar>
      </div>

      <p class="mb-5 flex items-start gap-2 rounded-xl border border-dashed border-themed p-3 text-xs text-muted">
        <app-icon name="info" [size]="14" class="mt-0.5 shrink-0 text-brand-500" />
        {{ t('indicators.directionRule') }}
      </p>

      @if (rows().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="target" [title]="t('indicators.emptyTitle')" [description]="t('indicators.emptyDesc')" [hasAction]="true">
            <button type="button" (click)="clearFilters()" class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white">
              {{ t('common.clearFilters') }}
            </button>
          </app-empty-state>
        </div>
      } @else {
        <div class="grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
          @for (indicator of rows(); track indicator.id) {
            <app-indicator-card [indicator]="indicator" [process]="processById(qms.processes(), indicator.processId)" [measurable]="true" (measure)="measuring.set($event)" />
          }
        </div>
      }

      <app-measure-dialog [indicator]="measuring()" (closed)="measuring.set(null)" (submitted)="onMeasure($event)" />
    </ng-container>
  `,
})
export class IndicatorsPageComponent {
  qms = inject(QmsService);
  filters = inject(FiltersService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly states = STATES;
  protected readonly String = String;
  protected readonly processById = processById;

  protected readonly state = signal<IndicatorState | 'todos'>('todos');
  protected readonly direction = signal<IndicatorDirection | 'todos'>('todos');
  protected readonly measuring = signal<Indicator | null>(null);

  constructor() {
    usePageTitle('indicators.pageTitle');
  }

  protected readonly rows = computed(() => {
    const processId = this.filters.processId();
    const state = this.state();
    const direction = this.direction();
    return this.qms.indicators().filter((i) => {
      if (processId !== 'todos' && i.processId !== processId) return false;
      if (state !== 'todos' && indicatorState(i) !== state) return false;
      if (direction !== 'todos' && i.direction !== direction) return false;
      return true;
    });
  });

  protected readonly onTarget = computed(() => onTargetCount(this.qms.indicators()));
  protected readonly worsening = computed(() => this.qms.indicators().filter((i) => indicatorTrend(i).improving === false).length);
  protected readonly off = computed(() => this.qms.indicators().filter((i) => indicatorState(i) === 'fora').length);
  protected readonly lastMonthLabel = computed(() => {
    const first = this.qms.indicators()[0];
    const month = first?.series[first.series.length - 1]?.month;
    return month ? formatMonthLong(month, this.lang()) : '—';
  });

  protected onProcess(value: string) {
    this.filters.setProcessId(value === 'todos' ? 'todos' : Number(value));
  }
  protected onState(value: string) {
    this.state.set(value as IndicatorState | 'todos');
  }
  protected onDirection(value: string) {
    this.direction.set(value as IndicatorDirection | 'todos');
  }
  protected clearFilters() {
    this.state.set('todos');
    this.direction.set('todos');
    this.filters.setProcessId('todos');
  }

  protected onMeasure(ev: { month: string; value: number }) {
    const indicator = this.measuring();
    if (!indicator) return;
    this.qms.addMeasure(indicator.id, ev.month, ev.value);
    this.ui.notifySuccess(
      this.transloco.translate('indicators.measured', {
        name: indicator.name,
        value: formatIndicatorValue(ev.value, indicator.unit, this.lang()),
      })
    );
  }
}
