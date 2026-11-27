import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { ModalComponent } from '../ui/modal.component';
import { usePlural } from '../../lib/i18n';
import type { Action, ActionKind, Person } from '../../core/data/types';
import type { NewActionInput } from '../../core/services/qms.service';

const KINDS: ActionKind[] = ['contencao', 'corretiva', 'preventiva'];

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

/** Nova ação do plano: tipo, o quê, responsável e prazo. */
@Component({
  selector: 'app-new-action-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="t('actions.newTitle')"
        [subtitle]="t('actions.newSubtitle')"
        size="lg"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <div class="space-y-4">
          <div>
            <span class="mb-1.5 block text-sm font-medium text-heading">{{ t('actions.kind') }}</span>
            <div class="grid grid-cols-3 gap-2">
              @for (k of kinds; track k) {
                <button
                  type="button"
                  (click)="kind.set(k)"
                  [attr.aria-pressed]="kind() === k"
                  [class]="
                    'rounded-lg border px-3 py-2 text-sm font-medium transition ' +
                    (kind() === k
                      ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                      : 'border-themed text-body hover:text-heading')
                  "
                >
                  {{ t('actionKinds.' + k) }}
                </button>
              }
            </div>
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="action-what">{{ t('actions.what') }}</label>
            <textarea
              id="action-what"
              rows="3"
              [ngModel]="what()"
              (ngModelChange)="what.set($event)"
              [placeholder]="t('actions.whatPlaceholder')"
              [class]="control + (touched() && invalid() ? ' border-error-500' : '')"
            ></textarea>
            @if (touched() && invalid()) {
              <p class="mt-1 text-xs text-error-500">{{ t(pl('validation.min', 5), { count: 5 }) }}</p>
            }
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="action-owner">{{ t('actions.owner') }}</label>
              <select id="action-owner" [ngModel]="ownerId()" (ngModelChange)="ownerId.set($event)" [class]="control">
                @for (p of people; track p.id) {
                  <option [value]="p.id">{{ p.name }}</option>
                }
              </select>
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="action-due">{{ t('actions.due') }}</label>
              <input id="action-due" type="date" [ngModel]="dueAt()" (ngModelChange)="dueAt.set($event)" [class]="control" />
            </div>
          </div>
        </div>

        <ng-container modalFooter>
          <button type="button" (click)="closed.emit()" class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body">
            {{ t('common.cancel') }}
          </button>
          <button type="button" (click)="submit()" class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600">
            {{ t('actions.add') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class NewActionDialogComponent {
  @Input() set open(v: boolean) {
    this._open = v;
    // Reabrir sempre parte de um formulário limpo — igual ao useEffect([open]) da referência.
    if (v) this.resetForm();
  }
  get open() {
    return this._open;
  }
  private _open = false;

  @Input() people: Person[] = [];
  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<NewActionInput>();

  protected readonly kinds = KINDS;
  protected readonly control = CONTROL;
  protected pl = usePlural();

  protected kind = signal<ActionKind>('corretiva');
  protected what = signal('');
  protected ownerId = signal(1);
  protected dueAt = signal(inDays(30));
  protected touched = signal(false);

  protected readonly invalid = () => this.what().trim().length < 5;

  private resetForm() {
    this.kind.set('corretiva');
    this.what.set('');
    this.ownerId.set(this.people[0]?.id ?? 1);
    this.dueAt.set(inDays(30));
    this.touched.set(false);
  }

  protected submit() {
    this.touched.set(true);
    if (this.invalid()) return;
    this.submitted.emit({
      kind: this.kind(),
      what: this.what().trim(),
      ownerId: this.ownerId(),
      dueAt: new Date(this.dueAt() + 'T12:00:00').toISOString(),
    });
    this.closed.emit();
  }
}

/** Concluir a ação exige dizer com que evidência ela fechou. */
@Component({
  selector: 'app-complete-action-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="action !== null"
        [title]="t('actions.completeTitle')"
        [subtitle]="action?.what"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <label class="mb-1.5 block text-sm font-medium text-heading" for="action-evidence">{{ t('actions.evidence') }}</label>
        <textarea
          id="action-evidence"
          rows="3"
          [ngModel]="evidence()"
          (ngModelChange)="evidence.set($event)"
          [placeholder]="t('actions.evidencePlaceholder')"
          [class]="control + (touched() && invalid() ? ' border-error-500' : '')"
        ></textarea>
        @if (touched() && invalid()) {
          <p class="mt-1 text-xs text-error-500">{{ t(pl('validation.min', 5), { count: 5 }) }}</p>
        } @else {
          <p class="mt-1 text-xs text-muted">{{ t('actions.evidenceHint') }}</p>
        }

        <ng-container modalFooter>
          <button type="button" (click)="closed.emit()" class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body">
            {{ t('common.cancel') }}
          </button>
          <button type="button" (click)="submit()" class="focus-ring rounded-lg bg-success-500 px-4 py-2 text-sm font-medium text-white hover:bg-success-600">
            {{ t('actions.complete') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class CompleteActionDialogComponent {
  @Input() set action(v: Action | null) {
    this._action = v;
    this.evidence.set(v?.evidence ?? '');
    this.touched.set(false);
  }
  get action() {
    return this._action;
  }
  private _action: Action | null = null;

  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<string>();

  protected readonly control = CONTROL;
  protected pl = usePlural();
  protected evidence = signal('');
  protected touched = signal(false);

  protected readonly invalid = () => this.evidence().trim().length < 5;

  protected submit() {
    this.touched.set(true);
    if (this.invalid()) return;
    this.submitted.emit(this.evidence().trim());
    this.closed.emit();
  }
}
