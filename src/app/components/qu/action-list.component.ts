import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { AvatarComponent } from '../ui/avatar.component';
import { EmptyStateComponent } from '../ui/empty-state.component';
import { IconComponent } from '../ui/icon-base.component';
import { ActionKindBadgeComponent, LateBadgeComponent } from './status-pill.component';
import { actionLateDays, daysUntil, isActionLate, personById } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { Action, Nc, Person } from '../../core/data/types';

/**
 * Plano de ação. O atraso é derivado do prazo com a data de hoje — nenhum
 * campo `atrasada` é gravado em lugar nenhum.
 */
@Component({
  selector: 'app-action-list',
  standalone: true,
  imports: [TranslocoModule, AvatarComponent, EmptyStateComponent, IconComponent, ActionKindBadgeComponent, LateBadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (nc.actions.length === 0) {
        <div class="surface-card rounded-2xl border border-themed">
          <app-empty-state icon="clipboard-list" [title]="t('actions.emptyTitle')" [description]="t('actions.emptyDesc')" [hasAction]="true">
            <button
              type="button"
              (click)="add.emit()"
              class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="plus" [size]="16" />
              {{ t('actions.add') }}
            </button>
          </app-empty-state>
        </div>
      } @else {
        <div class="space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm text-muted">
              {{ t(pl('actions.summary', doneCount()), { count: doneCount() }) }}
              ·
              {{ t(pl('actions.total', nc.actions.length), { count: nc.actions.length }) }}
            </p>
            <button
              type="button"
              (click)="add.emit()"
              class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="plus" [size]="16" />
              {{ t('actions.add') }}
            </button>
          </div>

          <ul class="space-y-3">
            @for (action of nc.actions; track action.id) {
              @let owner = findPerson(action.ownerId);
              @let late = isLate(action);
              @let lateDays = lateDaysOf(action);
              @let left = daysLeft(action);
              @let done = action.doneAt !== null;
              <li [class]="'surface-card rounded-2xl border p-4 ' + (late ? 'border-error-200 dark:border-error-500/30' : 'border-themed')">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      [class]="
                        'mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ' +
                        (done
                          ? 'bg-success-50 text-success-600 dark:bg-success-500/15'
                          : late
                            ? 'bg-error-50 text-error-500 dark:bg-error-500/15'
                            : 'bg-brand-50 text-brand-500 dark:bg-brand-500/15')
                      "
                    >
                      <app-icon [name]="done ? 'check-circle' : late ? 'alert-triangle' : 'clock'" [size]="18" />
                    </span>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-2">
                        <app-action-kind-badge [kind]="action.kind" />
                        @if (late) {
                          <app-late-badge [days]="lateDays" />
                        }
                      </div>
                      <p [class]="'mt-2 text-sm ' + (done ? 'text-muted line-through' : 'font-medium text-heading')">
                        {{ action.what }}
                      </p>
                      <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span class="inline-flex items-center gap-1.5">
                          <app-avatar [src]="owner?.avatar" [name]="owner?.name" size="xs" />
                          {{ owner?.name ?? '—' }}
                        </span>
                        <span class="inline-flex items-center gap-1.5">
                          <app-icon name="calendar" [size]="13" />
                          {{ t('actions.dueOn', { date: formatDate(action.dueAt) }) }}
                        </span>
                        @if (done) {
                          <span class="inline-flex items-center gap-1.5 text-success-600">
                            <app-icon name="check" [size]="13" />
                            {{ t('actions.doneOn', { date: formatDate(action.doneAt!) }) }}
                          </span>
                        } @else if (!late) {
                          <span class="inline-flex items-center gap-1.5">
                            <app-icon name="clock" [size]="13" />
                            {{ left === 0 ? t('actions.dueToday') : t(pl('actions.daysLeft', left), { count: left }) }}
                          </span>
                        }
                      </div>
                      @if (done && action.evidence) {
                        <p class="mt-2 rounded-lg border border-dashed border-themed px-3 py-2 text-xs text-muted">
                          <span class="font-medium text-body">{{ t('actions.evidence') }}: </span>
                          {{ action.evidence }}
                        </p>
                      }
                    </div>
                  </div>

                  <div class="flex shrink-0 items-center gap-2">
                    @if (done) {
                      <button
                        type="button"
                        (click)="reopen.emit(action)"
                        class="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:text-heading"
                      >
                        <app-icon name="refresh-cw" [size]="14" />
                        {{ t('actions.reopen') }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        (click)="complete.emit(action)"
                        class="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-success-500 px-3 text-xs font-medium text-white transition hover:bg-success-600"
                      >
                        <app-icon name="check" [size]="14" />
                        {{ t('actions.complete') }}
                      </button>
                    }
                    <button
                      type="button"
                      (click)="remove.emit(action)"
                      [attr.aria-label]="t('common.delete')"
                      class="focus-ring flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-error-500"
                    >
                      <app-icon name="trash" [size]="14" />
                    </button>
                  </div>
                </div>
              </li>
            }
          </ul>
        </div>
      }
    </ng-container>
  `,
})
export class ActionListComponent {
  private lang = activeLang();
  protected pl = usePlural();

  @Input({ required: true }) nc!: Nc;
  @Input() people: Person[] = [];
  @Input({ required: true }) now!: Date;
  @Output() complete = new EventEmitter<Action>();
  @Output() reopen = new EventEmitter<Action>();
  @Output() remove = new EventEmitter<Action>();
  @Output() add = new EventEmitter<void>();

  protected doneCount() {
    return this.nc.actions.filter((a) => a.doneAt !== null).length;
  }

  protected findPerson(id: number) {
    return personById(this.people, id);
  }

  protected isLate(action: Action) {
    return isActionLate(action, this.now);
  }

  protected lateDaysOf(action: Action) {
    return actionLateDays(action, this.now);
  }

  protected daysLeft(action: Action) {
    return daysUntil(action.dueAt, this.now);
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
