import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import { NC_STATUS_ICON } from './status-pill.component';
import { NC_FLOW, ncNeed, ncStep } from '../../core/data/query';
import { activeLang } from '../../lib/lang';
import { pluralKey } from '../../lib/i18n';
import type { Nc } from '../../core/data/types';

/**
 * A trilha do tratamento. Não existe seletor de situação nesta tela: a etapa
 * atual é consequência do que já foi preenchido, e o rodapé diz exatamente o
 * que falta para andar.
 */
@Component({
  selector: 'app-nc-trail',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card rounded-2xl border border-themed p-5" *transloco="let t">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold text-heading">{{ t('trail.title') }}</h3>
        <span class="text-xs text-muted">{{ t('trail.derived') }}</span>
      </div>

      <ol class="mt-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-0">
        @for (status of flow; track status; let index = $index) {
          <li class="flex min-w-0 flex-1 items-center gap-3 sm:flex-col sm:items-center sm:gap-0">
            <div class="flex w-full items-center gap-3 sm:gap-0">
              <span
                class="hidden h-0.5 flex-1 sm:block"
                [style.opacity]="index === 0 ? 0 : 1"
                [style.background]="index <= current() ? 'var(--color-success-300)' : 'var(--tx-border)'"
              ></span>
              <span
                [class]="
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-full ' +
                  (index < current()
                    ? 'bg-success-500 text-white'
                    : index === current()
                      ? 'bg-brand-500 text-white'
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-800 dark:text-gray-500')
                "
              >
                <app-icon [name]="index < current() ? 'check' : statusIcon(status)" [size]="16" [strokeWidth]="2.2" />
              </span>
              <span
                class="hidden h-0.5 flex-1 sm:block"
                [style.opacity]="index === flow.length - 1 ? 0 : 1"
                [style.background]="index < current() ? 'var(--color-success-300)' : 'var(--tx-border)'"
              ></span>
              <span
                [class]="'text-sm sm:hidden ' + (index === current() ? 'font-semibold text-heading' : 'text-muted')"
              >
                {{ t('ncStatuses.' + status) }}
              </span>
            </div>
            <span
              [class]="
                'mt-2 hidden text-center text-xs sm:block ' +
                (index === current() ? 'font-semibold text-heading' : 'text-muted')
              "
            >
              {{ t('ncStatuses.' + status) }}
            </span>
          </li>
        }
      </ol>

      <div
        [class]="
          'mt-5 flex items-start gap-3 rounded-xl border p-4 ' +
          (need().key === 'done'
            ? 'border-success-200 bg-success-50/70 dark:border-success-500/30 dark:bg-success-500/10'
            : need().key === 'reopened'
              ? 'border-error-200 bg-error-50/70 dark:border-error-500/30 dark:bg-error-500/10'
              : 'border-themed')
        "
      >
        <app-icon
          [name]="need().key === 'done' ? 'check-circle' : need().key === 'reopened' ? 'alert-triangle' : 'info'"
          [size]="18"
          [class]="
            'mt-0.5 shrink-0 ' +
            (need().key === 'done' ? 'text-success-600' : need().key === 'reopened' ? 'text-error-500' : 'text-brand-500')
          "
        />
        <div class="min-w-0">
          <p class="text-sm font-medium text-heading">{{ t('trail.nextStep') }}</p>
          <p class="mt-0.5 text-sm text-muted">{{ needText() }}</p>
        </div>
      </div>
    </div>
  `,
})
export class NcTrailComponent {
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  @Input({ required: true }) set nc(v: Nc) {
    this._nc.set(v);
  }
  get nc() {
    return this._nc()!;
  }
  private _nc = signal<Nc | null>(null);

  protected readonly flow = NC_FLOW;
  protected readonly current = computed(() => ncStep(this._nc()!.status));
  protected readonly need = computed(() => ncNeed(this._nc()!));

  protected readonly needText = computed(() => {
    const lang = this.lang();
    const need = this.need();
    if (need.key === 'finishActions') {
      return this.transloco.translate(pluralKey('trail.need.finishActions', need.count, lang), { count: need.count });
    }
    return this.transloco.translate('trail.need.' + need.key);
  });

  protected statusIcon(status: (typeof NC_FLOW)[number]) {
    return NC_STATUS_ICON[status];
  }
}
