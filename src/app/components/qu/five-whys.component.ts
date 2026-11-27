import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import { CAUSE_ICON } from './status-pill.component';
import { causeComplete, filledWhys, nextWhyIndex, whyEnabled } from '../../core/data/query';
import { usePlural } from '../../lib/i18n';
import type { CauseCategory, Nc } from '../../core/data/types';

const CATEGORIES: CauseCategory[] = ['metodo', 'maquina', 'mao-de-obra', 'material', 'medida', 'meio-ambiente'];

/**
 * Cinco porquês em cadeia: o campo seguinte só abre quando o anterior está
 * respondido, e apagar um deles derruba os de baixo — a cadeia de causa não
 * sobrevive a um elo vazio no meio.
 */
@Component({
  selector: 'app-five-whys',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6" *transloco="let t">
      <section class="surface-card rounded-2xl border border-themed p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 class="text-sm font-semibold text-heading">{{ t('causeTab.whysTitle') }}</h3>
            <p class="mt-0.5 text-xs text-muted">{{ t('causeTab.whysHint') }}</p>
          </div>
          <span class="rounded-full bg-brand-50 px-3 py-1 text-xs font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400">
            {{ t(pl('causeTab.answered', answered()), { count: answered() }) }}
          </span>
        </div>

        <ol class="mt-5 space-y-4">
          @for (why of nc.whys; track $index; let index = $index) {
            @let enabled = isEnabled(index);
            @let isNext = index === next();
            <li class="flex gap-3">
              <span
                [class]="
                  'mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ' +
                  (why.trim() !== ''
                    ? 'bg-brand-500 text-white'
                    : enabled
                      ? 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500')
                "
              >
                {{ index + 1 }}
              </span>
              <div class="min-w-0 flex-1">
                <label class="mb-1.5 block text-xs font-medium text-muted" [attr.for]="'why-' + index">
                  {{ t('causeTab.whyLabel', { number: index + 1 }) }}
                </label>
                <textarea
                  [id]="'why-' + index"
                  rows="2"
                  [ngModel]="why"
                  [disabled]="!enabled"
                  [placeholder]="enabled ? t('causeTab.whyPlaceholder') : t('causeTab.locked')"
                  (ngModelChange)="setWhy.emit({ index, text: $event })"
                  [class]="
                    'focus-ring w-full rounded-lg border bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted ' +
                    (enabled ? 'border-themed' : 'cursor-not-allowed border-dashed border-themed opacity-60') +
                    ' ' +
                    (isNext ? 'border-brand-300 dark:border-brand-500/40' : '')
                  "
                ></textarea>
                @if (!enabled) {
                  <p class="mt-1 flex items-center gap-1.5 text-xs text-muted">
                    <app-icon name="lock" [size]="12" />
                    {{ t('causeTab.lockedHint', { number: index }) }}
                  </p>
                }
              </div>
            </li>
          }
        </ol>

        @if (answered() > 0) {
          <div class="mt-5 rounded-xl border border-brand-200 bg-brand-50/60 p-4 dark:border-brand-500/30 dark:bg-brand-500/10">
            <p class="flex items-center gap-2 text-xs font-semibold text-brand-600 dark:text-brand-400">
              <app-icon name="lightbulb" [size]="14" />
              {{ answered() === 5 ? t('causeTab.rootCause') : t('causeTab.partialCause') }}
            </p>
            <p class="mt-1 text-sm text-body">{{ rootCause() }}</p>
          </div>
        }
      </section>

      <section class="surface-card rounded-2xl border border-themed p-5">
        <h3 class="text-sm font-semibold text-heading">{{ t('causeTab.ishikawaTitle') }}</h3>
        <p class="mt-0.5 text-xs text-muted">{{ t('causeTab.ishikawaHint') }}</p>

        <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          @for (category of categories; track category) {
            @let active = nc.causeCategory === category;
            <button
              type="button"
              (click)="setCause.emit(active ? null : category)"
              [attr.aria-pressed]="active"
              [class]="
                'flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left text-sm font-medium transition ' +
                (active
                  ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                  : 'border-themed text-body hover:border-brand-300 hover:text-heading')
              "
            >
              <app-icon [name]="causeIcon(category)" [size]="18" />
              <span class="min-w-0 truncate">{{ t('causes.' + category) }}</span>
            </button>
          }
        </div>

        <p class="mt-4 flex items-start gap-2 text-xs text-muted">
          <app-icon [name]="isCauseComplete() ? 'check-circle' : 'info'" [size]="14" class="mt-0.5 shrink-0" />
          {{ isCauseComplete() ? t('causeTab.complete') : t('causeTab.incomplete') }}
        </p>
      </section>
    </div>
  `,
})
export class FiveWhysComponent {
  @Input({ required: true }) set nc(v: Nc) {
    this._nc.set(v);
  }
  get nc() {
    return this._nc()!;
  }
  private _nc = signal<Nc | null>(null);

  @Output() setWhy = new EventEmitter<{ index: number; text: string }>();
  @Output() setCause = new EventEmitter<CauseCategory | null>();

  protected readonly categories = CATEGORIES;
  protected pl = usePlural();

  protected readonly answered = computed(() => filledWhys(this._nc()!).length);
  protected readonly next = computed(() => nextWhyIndex(this._nc()!.whys));
  protected readonly rootCause = computed(() => {
    const nc = this._nc()!;
    const filled = nc.whys.filter((w) => w.trim() !== '');
    return filled.length > 0 ? filled[filled.length - 1] : '';
  });
  protected readonly isCauseComplete = computed(() => causeComplete(this._nc()!));

  protected isEnabled(index: number) {
    return whyEnabled(this._nc()!.whys, index);
  }

  protected causeIcon(category: CauseCategory) {
    return CAUSE_ICON[category];
  }
}
