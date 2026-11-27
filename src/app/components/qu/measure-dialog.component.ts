import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { ModalComponent } from '../ui/modal.component';
import { IconComponent } from '../ui/icon-base.component';
import { formatIndicatorValue, indicatorStateOf, monthKeyOf } from '../../core/data/query';
import { activeLang } from '../../lib/lang';
import type { Indicator } from '../../core/data/types';

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

/**
 * Lançar medição do mês. A prévia já mostra de que lado da meta o valor cai —
 * quem decide é o `direction` do indicador, não um `>=` fixo.
 */
@Component({
  selector: 'app-measure-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="indicator !== null"
        [title]="t('indicators.measureTitle')"
        [subtitle]="indicator?.name"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        @if (indicator) {
          <div class="space-y-4">
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading" for="measure-month">{{ t('indicators.month') }}</label>
                <input id="measure-month" type="month" [ngModel]="month()" (ngModelChange)="month.set($event)" [class]="control" />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading" for="measure-value">
                  {{ t('indicators.value', { unit: indicator.unit }) }}
                </label>
                <input
                  id="measure-value"
                  type="text"
                  inputmode="decimal"
                  [ngModel]="value()"
                  (ngModelChange)="value.set($event)"
                  [class]="control + (touched() && invalid() ? ' border-error-500' : '')"
                />
                @if (touched() && invalid()) {
                  <p class="mt-1 text-xs text-error-500">{{ t('validation.number') }}</p>
                }
              </div>
            </div>

            <div class="rounded-xl border border-themed p-4">
              <p class="text-xs text-muted">
                {{
                  t('indicators.goalWithDirection', {
                    goal: formatValue(indicator.goal),
                    direction: t('directions.' + indicator.direction),
                  })
                }}
              </p>
              @if (preview(); as p) {
                <p
                  [class]="
                    'mt-2 inline-flex items-center gap-2 text-sm font-medium ' +
                    (p === 'na-meta' ? 'text-success-600' : p === 'atencao' ? 'text-warning-600' : 'text-error-500')
                  "
                >
                  <app-icon [name]="p === 'na-meta' ? 'check-circle' : p === 'atencao' ? 'clock' : 'alert-triangle'" [size]="16" />
                  {{ t('indicators.preview', { state: t('indicatorStates.' + p) }) }}
                </p>
              }
            </div>
          </div>
        }

        <ng-container modalFooter>
          <button type="button" (click)="closed.emit()" class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body">
            {{ t('common.cancel') }}
          </button>
          <button type="button" (click)="submit()" class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600">
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class MeasureDialogComponent {
  private lang = activeLang();

  @Input() set indicator(v: Indicator | null) {
    this._indicator = v;
    this.month.set(monthKeyOf(new Date().toISOString()));
    this.value.set(v ? String(v.series[v.series.length - 1]?.value ?? '') : '');
    this.touched.set(false);
  }
  get indicator() {
    return this._indicator;
  }
  private _indicator: Indicator | null = null;

  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<{ month: string; value: number }>();

  protected readonly control = CONTROL;

  protected month = signal(monthKeyOf(new Date().toISOString()));
  protected value = signal('');
  protected touched = signal(false);

  private readonly parsed = computed(() => Number(this.value().replace(',', '.')));
  protected readonly invalid = computed(() => this.value().trim() === '' || Number.isNaN(this.parsed()));

  protected readonly preview = computed(() => {
    const ind = this._indicator;
    if (!ind || this.invalid()) return null;
    return indicatorStateOf(ind.direction, ind.goal, this.parsed());
  });

  protected formatValue(v: number) {
    return this._indicator ? formatIndicatorValue(v, this._indicator.unit, this.lang()) : String(v);
  }

  protected submit() {
    this.touched.set(true);
    if (this.invalid() || !this._indicator) return;
    this.submitted.emit({ month: this.month(), value: this.parsed() });
    this.closed.emit();
  }
}
