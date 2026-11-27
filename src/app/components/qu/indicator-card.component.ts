import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import type { ApexOptions } from 'apexcharts';
import { ApexChartComponent } from '../ui/apex-chart.component';
import { IconComponent } from '../ui/icon-base.component';
import { DirectionBadgeComponent, IndicatorStatePillComponent } from './status-pill.component';
import { formatIndicatorValue, formatMonthLabel, indicatorState, indicatorTrend, lastValue } from '../../core/data/query';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { Indicator, Process } from '../../core/data/types';

const STATE_COLOR = { 'na-meta': '#12b76a', atencao: '#f79009', fora: '#f04438' } as const;

/**
 * Um indicador com meta. A comparação respeita `direction`: refugo e prazo de
 * tratamento melhoram **caindo**, então `>=` não serve para todo mundo. A
 * tendência sai dos últimos três meses da série.
 */
@Component({
  selector: 'app-indicator-card',
  standalone: true,
  imports: [TranslocoModule, IconComponent, ApexChartComponent, DirectionBadgeComponent, IndicatorStatePillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="surface-card flex flex-col rounded-2xl border border-themed p-5 shadow-theme-sm" *transloco="let t">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="text-sm font-semibold text-heading">{{ indicator.name }}</h3>
          @if (process) {
            <p class="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
              <app-icon [name]="process.icon" [size]="12" />
              {{ process.name }}
            </p>
          }
        </div>
        @if (state()) {
          <app-indicator-state-pill [state]="state()!" />
        }
      </div>

      <div class="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p class="text-xs text-muted">{{ t('indicators.current') }}</p>
          <p class="text-title-sm font-bold text-heading">
            {{ value() === null ? '—' : formatValue(value()!) }}
          </p>
        </div>
        <div>
          <p class="text-xs text-muted">{{ t('indicators.goal') }}</p>
          <p class="text-lg font-semibold text-body">{{ formatValue(indicator.goal) }}</p>
        </div>
        <div class="ml-auto text-right">
          <p class="text-xs text-muted">{{ t(pl('indicators.trend', trend().months), { count: trend().months }) }}</p>
          <p [class]="'inline-flex items-center gap-1 text-sm font-medium ' + trendTone()">
            <app-icon [name]="trendIcon()" [size]="14" [strokeWidth]="2.2" />
            {{ trend().direction === 'estavel' ? t('indicators.stable') : formatValue(absDelta()) }}
          </p>
        </div>
      </div>

      <p class="mt-2 text-xs text-muted">
        {{
          trend().improving === null
            ? t('indicators.trendFlat')
            : trend().improving
              ? t('indicators.trendGood')
              : t('indicators.trendBad')
        }}
      </p>

      <div class="mt-3">
        <app-direction-badge [direction]="indicator.direction" />
      </div>

      <div class="-mx-2 mt-2">
        <app-apex-chart type="area" [height]="170" [series]="$any(chartSeries())" [options]="options()" />
      </div>

      @if (measurable) {
        <button
          type="button"
          (click)="measure.emit(indicator)"
          class="focus-ring mt-auto inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:text-heading"
        >
          <app-icon name="plus-circle" [size]="14" />
          {{ t('indicators.measure') }}
        </button>
      }
    </article>
  `,
})
export class IndicatorCardComponent {
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  protected pl = usePlural();

  @Input({ required: true }) indicator!: Indicator;
  @Input() process?: Process;
  @Input() measurable = false;
  @Output() measure = new EventEmitter<Indicator>();

  protected readonly value = computed(() => lastValue(this.indicator));
  protected readonly state = computed(() => indicatorState(this.indicator));
  protected readonly trend = computed(() => indicatorTrend(this.indicator));
  protected readonly absDelta = computed(() => Math.abs(this.trend().delta));

  protected readonly trendIcon = computed(() => {
    const dir = this.trend().direction;
    return dir === 'sobe' ? 'trending-up' : dir === 'desce' ? 'trending-down' : 'minus';
  });

  protected readonly trendTone = computed(() => {
    const improving = this.trend().improving;
    return improving === null ? 'text-muted' : improving ? 'text-success-600' : 'text-error-500';
  });

  protected formatValue(value: number) {
    return formatIndicatorValue(value, this.indicator.unit, this.lang());
  }

  protected readonly chartSeries = computed(() => [
    { name: this.indicator.name, data: this.indicator.series.map((p) => p.value) },
  ]);

  protected readonly options = computed<ApexOptions>(() => {
    this.lang();
    const color = this.state() ? STATE_COLOR[this.state()!] : '#465fff';
    return {
      chart: { sparkline: { enabled: false }, type: 'area' },
      colors: [color],
      xaxis: {
        categories: this.indicator.series.map((p) => formatMonthLabel(p.month, this.lang())),
        labels: { style: { fontSize: '11px' } },
        axisBorder: { show: false },
        axisTicks: { show: false },
      },
      yaxis: { labels: { formatter: (v: number) => String(Math.round(v * 10) / 10) } },
      fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.02 } },
      annotations: {
        yaxis: [
          {
            y: this.indicator.goal,
            borderColor: '#98a2b3',
            strokeDashArray: 4,
            label: {
              text: this.transloco.translate('indicators.goalShort', {
                value: formatIndicatorValue(this.indicator.goal, this.indicator.unit, this.lang()),
              }),
              style: { background: '#667085', color: '#fff', fontSize: '10px' },
            },
          },
        ],
      },
    } as ApexOptions;
  });
}
