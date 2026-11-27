import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import { NcStatusPillComponent, RESULT_ICON } from './status-pill.component';
import { ncById } from '../../core/data/query';
import type { AuditResult, Audit, Nc } from '../../core/data/types';

const OPTIONS: AuditResult[] = ['conforme', 'nao-conforme', 'observacao', 'na'];

const OPTION_CLASS: Record<AuditResult, string> = {
  pendente: '',
  conforme: 'border-success-500 bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
  'nao-conforme': 'border-error-500 bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
  observacao: 'border-warning-500 bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
  na: 'border-gray-400 bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
};

/**
 * Checklist da auditoria. Marcar um item como **não conforme abre uma NC
 * vinculada** na hora, e a NC guarda o caminho de volta para a auditoria.
 */
@Component({
  selector: 'app-audit-checklist',
  standalone: true,
  imports: [FormsModule, RouterLink, TranslocoModule, IconComponent, NcStatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="space-y-3" *transloco="let t">
      @for (item of audit.items; track item.id) {
        @let linked = item.ncId === null ? undefined : findNc(item.ncId);
        <li
          [class]="
            'rounded-xl border p-4 ' +
            (item.result === 'nao-conforme' ? 'border-error-200 dark:border-error-500/30' : 'border-themed')
          "
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0 flex-1">
              <span class="inline-flex items-center gap-1.5 rounded-md bg-gray-100 px-2 py-0.5 text-[11px] font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-300">
                <app-icon name="book" [size]="11" />
                {{ item.requirement }}
              </span>
              <p class="mt-2 text-sm font-medium text-heading">{{ item.question }}</p>
            </div>
          </div>

          <div class="mt-3 flex flex-wrap gap-2">
            @for (option of options; track option) {
              @let active = item.result === option;
              <button
                type="button"
                [disabled]="readOnly"
                [attr.aria-pressed]="active"
                (click)="setResult.emit({ itemId: item.id, result: option, note: item.note })"
                [class]="
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-60 ' +
                  (active ? optionClass(option) : 'border-themed text-muted hover:text-heading')
                "
              >
                <app-icon [name]="resultIcon(option)" [size]="13" [strokeWidth]="2.2" />
                {{ t('auditResults.' + option) }}
              </button>
            }
          </div>

          <div class="mt-3">
            <label class="mb-1.5 block text-xs font-medium text-muted" [attr.for]="'item-note-' + item.id">
              {{ t('audits.itemNote') }}
            </label>
            <textarea
              [id]="'item-note-' + item.id"
              rows="2"
              [disabled]="readOnly"
              [ngModel]="item.note"
              (ngModelChange)="setResult.emit({ itemId: item.id, result: item.result, note: $event })"
              [placeholder]="t('audits.itemNotePlaceholder')"
              class="focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body placeholder:text-muted disabled:cursor-not-allowed disabled:opacity-60"
            ></textarea>
          </div>

          @if (linked) {
            <a
              [routerLink]="'/app/nao-conformidades/' + linked.id"
              class="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-error-300 bg-error-50/60 px-3 py-2 text-xs transition hover:border-error-500 dark:border-error-500/40 dark:bg-error-500/10"
            >
              <app-icon name="link" [size]="13" class="text-error-500" />
              <span class="font-semibold text-error-600 dark:text-error-500">{{ linked.code }}</span>
              <span class="min-w-0 flex-1 truncate text-muted">{{ linked.title }}</span>
              <app-nc-status-pill [status]="linked.status" />
            </a>
          }
        </li>
      }
    </ul>
  `,
})
export class AuditChecklistComponent {
  @Input({ required: true }) audit!: Audit;
  @Input() ncs: Nc[] = [];
  @Input() readOnly = false;
  @Output() setResult = new EventEmitter<{ itemId: number; result: AuditResult; note: string }>();

  protected readonly options = OPTIONS;

  protected findNc(id: number) {
    return ncById(this.ncs, id);
  }

  protected optionClass(option: AuditResult) {
    return OPTION_CLASS[option];
  }

  protected resultIcon(option: AuditResult) {
    return RESULT_ICON[option];
  }
}
