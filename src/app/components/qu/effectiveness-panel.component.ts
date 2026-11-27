import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import { effectivenessCheck } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { Nc } from '../../core/data/types';

/**
 * Verificação de eficácia. Ela **não existe** enquanto o plano de ação não
 * fecha: em vez de um botão desabilitado sem explicação, a tela diz quantas
 * ações faltam e quantas já estão atrasadas.
 */
@Component({
  selector: 'app-effectiveness-panel',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (nc.effectiveness; as eff) {
        <div
          [class]="
            'surface-card rounded-2xl border p-5 ' +
            (eff.ok ? 'border-success-200 dark:border-success-500/30' : 'border-error-200 dark:border-error-500/30')
          "
        >
          <div class="flex items-start gap-3">
            <span
              [class]="
                'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ' +
                (eff.ok
                  ? 'bg-success-50 text-success-600 dark:bg-success-500/15'
                  : 'bg-error-50 text-error-500 dark:bg-error-500/15')
              "
            >
              <app-icon [name]="eff.ok ? 'shield-check' : 'alert-triangle'" [size]="22" />
            </span>
            <div class="min-w-0 flex-1">
              <h3 class="text-sm font-semibold text-heading">
                {{ eff.ok ? t('effectiveness.confirmed') : t('effectiveness.failed') }}
              </h3>
              <p class="mt-0.5 text-xs text-muted">{{ t('effectiveness.checkedOn', { date: formatDate(eff.checkedAt) }) }}</p>
              <p class="mt-3 text-sm text-body">{{ eff.note }}</p>
              @if (!eff.ok) {
                <p class="mt-3 rounded-lg border border-error-200 bg-error-50/70 px-3 py-2 text-xs text-error-600 dark:border-error-500/30 dark:bg-error-500/10 dark:text-error-500">
                  {{ t('effectiveness.failedHint') }}
                </p>
              }
              <button
                type="button"
                (click)="clear.emit()"
                class="focus-ring mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:text-heading"
              >
                <app-icon name="refresh-cw" [size]="14" />
                {{ t('effectiveness.redo') }}
              </button>
            </div>
          </div>
        </div>
      } @else if (!check().can) {
        <div class="surface-card rounded-2xl border border-warning-200 p-5 dark:border-warning-500/30">
          <div class="flex items-start gap-3">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-warning-50 text-warning-600 dark:bg-warning-500/15">
              <app-icon name="lock" [size]="22" />
            </span>
            <div class="min-w-0 flex-1">
              <h3 class="text-sm font-semibold text-heading">{{ t('effectiveness.blockedTitle') }}</h3>
              <p class="mt-1 text-sm text-muted">
                {{
                  blockedReason() === 'noActions'
                    ? t('effectiveness.blockedNoActions')
                    : t(pl('effectiveness.blockedOpen', pendingCount()), { count: pendingCount() })
                }}
              </p>
              @if (blockedReason() === 'openActions' && lateCount() > 0) {
                <p class="mt-1 text-sm text-error-500">{{ t(pl('effectiveness.blockedLate', lateCount()), { count: lateCount() }) }}</p>
              }
              <button
                type="button"
                (click)="goToActions.emit()"
                class="focus-ring mt-4 inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="arrow-right" [size]="14" />
                {{ blockedReason() === 'noActions' ? t('effectiveness.goPlan') : t('effectiveness.goActions') }}
              </button>
            </div>
          </div>
        </div>
      } @else {
        <div class="surface-card rounded-2xl border border-themed p-5">
          <div class="flex items-start gap-3">
            <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
              <app-icon name="shield-check" [size]="22" />
            </span>
            <div class="min-w-0 flex-1">
              <h3 class="text-sm font-semibold text-heading">{{ t('effectiveness.readyTitle') }}</h3>
              <p class="mt-0.5 text-xs text-muted">
                {{ ripe() ? t('effectiveness.ripe') : t('effectiveness.waitUntil', { date: suggestedFromLabel() }) }}
              </p>

              <div class="mt-4 grid grid-cols-2 gap-2 sm:max-w-sm">
                <button
                  type="button"
                  (click)="ok.set(true)"
                  [attr.aria-pressed]="ok()"
                  [class]="
                    'rounded-lg border px-3 py-2 text-sm font-medium transition ' +
                    (ok()
                      ? 'border-success-500 bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
                      : 'border-themed text-body hover:text-heading')
                  "
                >
                  {{ t('effectiveness.wasEffective') }}
                </button>
                <button
                  type="button"
                  (click)="ok.set(false)"
                  [attr.aria-pressed]="!ok()"
                  [class]="
                    'rounded-lg border px-3 py-2 text-sm font-medium transition ' +
                    (!ok()
                      ? 'border-error-500 bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500'
                      : 'border-themed text-body hover:text-heading')
                  "
                >
                  {{ t('effectiveness.wasNotEffective') }}
                </button>
              </div>

              <label class="mt-4 mb-1.5 block text-sm font-medium text-heading" for="eff-note">{{ t('effectiveness.note') }}</label>
              <textarea
                id="eff-note"
                rows="3"
                [ngModel]="note()"
                (ngModelChange)="note.set($event)"
                [placeholder]="t('effectiveness.notePlaceholder')"
                [class]="
                  'focus-ring w-full rounded-lg border bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted ' +
                  (touched() && invalid() ? 'border-error-500' : 'border-themed')
                "
              ></textarea>
              @if (touched() && invalid()) {
                <p class="mt-1 text-xs text-error-500">{{ t(pl('validation.min', 10), { count: 10 }) }}</p>
              } @else {
                <p class="mt-1 text-xs text-muted">{{ t('effectiveness.noteHint') }}</p>
              }

              <button
                type="button"
                (click)="submit()"
                class="focus-ring mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="check" [size]="16" />
                {{ t('effectiveness.register') }}
              </button>
            </div>
          </div>
        </div>
      }
    </ng-container>
  `,
})
export class EffectivenessPanelComponent {
  private lang = activeLang();

  @Input({ required: true }) nc!: Nc;
  @Input({ required: true }) now!: Date;
  @Output() verify = new EventEmitter<{ ok: boolean; note: string }>();
  @Output() clear = new EventEmitter<void>();
  @Output() goToActions = new EventEmitter<void>();

  protected pl = usePlural();
  protected ok = signal(true);
  protected note = signal('');
  protected touched = signal(false);

  protected readonly check = computed(() => effectivenessCheck(this.nc, this.now));
  protected readonly invalid = computed(() => this.note().trim().length < 10);
  protected readonly ripe = computed(() => {
    const c = this.check();
    return c.can && c.ripe;
  });
  protected readonly blockedReason = computed(() => {
    const c = this.check();
    return c.can ? null : c.reason;
  });
  protected readonly pendingCount = computed(() => {
    const c = this.check();
    return !c.can && c.reason === 'openActions' ? c.pending : 0;
  });
  protected readonly lateCount = computed(() => {
    const c = this.check();
    return !c.can && c.reason === 'openActions' ? c.late : 0;
  });

  protected suggestedFromLabel() {
    const c = this.check();
    return c.can ? formatDate(c.suggestedFrom, this.lang()) : '';
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }

  protected submit() {
    this.touched.set(true);
    if (this.invalid()) return;
    this.verify.emit({ ok: this.ok(), note: this.note().trim() });
    this.note.set('');
    this.touched.set(false);
  }
}
