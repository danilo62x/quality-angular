import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '../ui/icon-base.component';
import { TRAINING_CELL_CLASS, TRAINING_ICON } from './status-pill.component';
import { cellState, matrixCell, peopleOfRole, type MatrixCell, type TrainingState } from '../../core/data/query';
import { usePlural } from '../../lib/i18n';
import type { Person, Role, Training } from '../../core/data/types';

const LEGEND: TrainingState[] = ['em-dia', 'a-vencer', 'vencido', 'pendente'];

/**
 * Matriz cargo × treinamento. A tabela é larga de propósito: ela rola dentro
 * do próprio contêiner, sem empurrar a página no celular.
 */
@Component({
  selector: 'app-training-matrix',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="surface-card overflow-hidden rounded-2xl border border-themed" *transloco="let t">
      <div class="overflow-x-auto">
        <table class="w-full min-w-[720px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-themed">
              <th class="sticky left-0 z-10 px-4 py-3 text-xs font-semibold text-muted uppercase" style="background-color: var(--tx-card-bg)">
                {{ t('trainings.role') }}
              </th>
              @for (training of trainings; track training.id) {
                <th class="px-3 py-3 align-bottom">
                  <span class="block max-w-[7.5rem] text-xs leading-tight font-medium text-muted">{{ training.name }}</span>
                  <span class="mt-1 block text-[11px] text-muted opacity-70">
                    {{ t(pl('trainings.validity', training.validMonths), { count: training.validMonths }) }}
                  </span>
                </th>
              }
            </tr>
          </thead>
          <tbody>
            @for (role of roles; track role.id) {
              @let headcount = peopleOfRole(people, role.id).length;
              <tr class="border-b border-themed last:border-0">
                <th scope="row" class="sticky left-0 z-10 px-4 py-3 text-left align-top" style="background-color: var(--tx-card-bg)">
                  <span class="block text-sm font-medium text-heading">{{ role.name }}</span>
                  <span class="mt-0.5 block text-xs text-muted">{{ t(pl('trainings.headcount', headcount), { count: headcount }) }}</span>
                </th>
                @for (training of trainings; track training.id) {
                  @let cell = matrixCell(people, training, role.id, now);
                  @let state = cellState(cell);
                  @if (!cell.required) {
                    <td class="px-3 py-3 text-center align-middle">
                      <span class="text-xs text-muted opacity-50" [attr.title]="t('trainings.notRequired')">—</span>
                    </td>
                  } @else {
                    <td class="px-3 py-3 align-middle">
                      <button
                        type="button"
                        [disabled]="!selectable"
                        (click)="select.emit({ roleId: role.id, trainingId: training.id })"
                        [attr.title]="cellTitle(t, state, cell)"
                        [class]="
                          'flex w-full flex-col items-center gap-0.5 rounded-lg px-2 py-2 text-xs font-medium transition disabled:cursor-default ' +
                          (state ? cellClass(state) : '') +
                          ' ' +
                          (selectable ? 'hover:opacity-80' : '')
                        "
                      >
                        <span class="flex items-center gap-1">
                          @if (state) {
                            <app-icon [name]="cellIcon(state)" [size]="12" [strokeWidth]="2.2" />
                          }
                          {{ cell.emDia }}/{{ cell.total }}
                        </span>
                        @if (cell.vencido > 0 || cell.pendente > 0) {
                          <span class="text-[10px] opacity-80">
                            {{
                              cell.vencido > 0
                                ? t(pl('trainings.expiredShort', cell.vencido), { count: cell.vencido })
                                : t(pl('trainings.missingShort', cell.pendente), { count: cell.pendente })
                            }}
                          </span>
                        }
                      </button>
                    </td>
                  }
                }
              </tr>
            }
          </tbody>
        </table>
      </div>

      <div class="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-themed px-4 py-3 text-xs text-muted">
        <span class="font-medium text-body">{{ t('trainings.legend') }}</span>
        @for (state of legend; track state) {
          <span class="inline-flex items-center gap-1.5">
            <span [class]="'flex h-5 w-5 items-center justify-center rounded ' + cellClass(state)">
              <app-icon [name]="cellIcon(state)" [size]="11" [strokeWidth]="2.2" />
            </span>
            {{ t('trainingStates.' + state) }}
          </span>
        }
      </div>
    </div>
  `,
})
export class TrainingMatrixComponent {
  @Input() roles: Role[] = [];
  @Input() trainings: Training[] = [];
  @Input() people: Person[] = [];
  @Input({ required: true }) now!: Date;
  @Input() selectable = false;
  @Output() select = new EventEmitter<{ roleId: number; trainingId: number }>();

  protected readonly legend = LEGEND;
  protected readonly peopleOfRole = peopleOfRole;
  protected readonly matrixCell = matrixCell;
  protected readonly cellState = cellState;
  protected pl = usePlural();

  protected cellClass(state: TrainingState) {
    return TRAINING_CELL_CLASS[state];
  }

  protected cellIcon(state: TrainingState) {
    return TRAINING_ICON[state];
  }

  protected cellTitle(t: (key: string, params?: Record<string, unknown>) => string, state: TrainingState | null, cell: MatrixCell) {
    const label = state ? t('trainingStates.' + state) : '';
    return (
      label +
      ' · ' +
      t('trainings.cellTitle', { ok: cell.emDia, warn: cell.aVencer, late: cell.vencido, missing: cell.pendente })
    );
  }
}
