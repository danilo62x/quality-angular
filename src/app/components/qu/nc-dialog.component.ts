import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule } from '@jsverse/transloco';
import { ModalComponent } from '../ui/modal.component';
import { usePlural } from '../../lib/i18n';
import type { NcOrigin, NcSeverity, Person, Process } from '../../core/data/types';
import type { NewNcInput } from '../../core/services/qms.service';

const ORIGINS: NcOrigin[] = ['processo', 'cliente', 'fornecedor', 'auditoria', 'publico'];
const SEVERITIES: NcSeverity[] = ['baixa', 'media', 'alta', 'critica'];

/** Prazo sugerido por severidade — quanto mais grave, menos tempo. */
const DUE_BY_SEVERITY: Record<NcSeverity, number> = { critica: 15, alta: 30, media: 45, baixa: 60 };

const CONTROL =
  'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

/** Abertura de NC pela área logada — o registro nasce sem causa e sem ações. */
@Component({
  selector: 'app-nc-dialog',
  standalone: true,
  imports: [FormsModule, TranslocoModule, ModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-modal
        [open]="open"
        [title]="t('ncs.newTitle')"
        [subtitle]="t('ncs.newSubtitle')"
        size="xl"
        [hasFooter]="true"
        (closed)="closed.emit()"
      >
        <div class="space-y-4">
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-title">{{ t('ncs.title') }}</label>
            <input
              id="nc-title"
              [ngModel]="title()"
              (ngModelChange)="title.set($event)"
              [placeholder]="t('ncs.titlePlaceholder')"
              [class]="control + (touched() && titleInvalid() ? ' border-error-500' : '')"
            />
            @if (touched() && titleInvalid()) {
              <p class="mt-1 text-xs text-error-500">{{ t(pl('validation.min', 5), { count: 5 }) }}</p>
            }
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-desc">{{ t('ncs.description') }}</label>
            <textarea
              id="nc-desc"
              rows="3"
              [ngModel]="description()"
              (ngModelChange)="description.set($event)"
              [placeholder]="t('ncs.descriptionPlaceholder')"
              [class]="control + (touched() && descInvalid() ? ' border-error-500' : '')"
            ></textarea>
            @if (touched() && descInvalid()) {
              <p class="mt-1 text-xs text-error-500">{{ t(pl('validation.min', 10), { count: 10 }) }}</p>
            }
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-process">{{ t('ncs.process') }}</label>
              <select id="nc-process" [ngModel]="processId()" (ngModelChange)="processId.set($event)" [class]="control">
                @for (p of processes; track p.id) {
                  <option [value]="p.id">{{ p.name }}</option>
                }
              </select>
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-origin">{{ t('ncs.origin') }}</label>
              <select id="nc-origin" [ngModel]="origin()" (ngModelChange)="origin.set($event)" [class]="control">
                @for (o of origins; track o) {
                  <option [value]="o">{{ t('origins.' + o) }}</option>
                }
              </select>
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-severity">{{ t('ncs.severity') }}</label>
              <select id="nc-severity" [ngModel]="severity()" (ngModelChange)="severity.set($event)" [class]="control">
                @for (s of severities; track s) {
                  <option [value]="s">{{ t('severities.' + s) }}</option>
                }
              </select>
              <p class="mt-1 text-xs text-muted">{{ t(pl('ncs.dueHint', dueDays()), { count: dueDays() }) }}</p>
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-owner">{{ t('ncs.openedBy') }}</label>
              <select id="nc-owner" [ngModel]="openedById()" (ngModelChange)="openedById.set($event)" [class]="control">
                @for (p of people; track p.id) {
                  <option [value]="p.id">{{ p.name }}</option>
                }
              </select>
            </div>
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-location">{{ t('ncs.location') }}</label>
              <input
                id="nc-location"
                [ngModel]="location()"
                (ngModelChange)="location.set($event)"
                [placeholder]="t('ncs.locationPlaceholder')"
                [class]="control"
              />
            </div>
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading" for="nc-evidence">{{ t('ncs.evidence') }}</label>
              <input
                id="nc-evidence"
                [ngModel]="evidence()"
                (ngModelChange)="evidence.set($event)"
                [placeholder]="t('ncs.evidencePlaceholder')"
                [class]="control"
              />
            </div>
          </div>
        </div>

        <ng-container modalFooter>
          <button type="button" (click)="closed.emit()" class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body">
            {{ t('common.cancel') }}
          </button>
          <button type="button" (click)="submit()" class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600">
            {{ t('ncs.open') }}
          </button>
        </ng-container>
      </app-modal>
    </ng-container>
  `,
})
export class NcDialogComponent {
  @Input() set open(v: boolean) {
    this._open = v;
    if (v) this.resetForm();
  }
  get open() {
    return this._open;
  }
  private _open = false;

  @Input() processes: Process[] = [];
  @Input() people: Person[] = [];
  @Output() closed = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<NewNcInput>();

  protected readonly origins = ORIGINS;
  protected readonly severities = SEVERITIES;
  protected readonly control = CONTROL;
  protected pl = usePlural();

  protected title = signal('');
  protected description = signal('');
  protected processId = signal(1);
  protected origin = signal<NcOrigin>('processo');
  protected severity = signal<NcSeverity>('media');
  protected location = signal('');
  protected evidence = signal('');
  protected openedById = signal(1);
  protected touched = signal(false);

  protected readonly titleInvalid = () => this.title().trim().length < 5;
  protected readonly descInvalid = () => this.description().trim().length < 10;
  protected readonly dueDays = () => DUE_BY_SEVERITY[this.severity()];

  private resetForm() {
    this.title.set('');
    this.description.set('');
    this.processId.set(this.processes[0]?.id ?? 1);
    this.origin.set('processo');
    this.severity.set('media');
    this.location.set('');
    this.evidence.set('');
    this.openedById.set(this.people[0]?.id ?? 1);
    this.touched.set(false);
  }

  protected submit() {
    this.touched.set(true);
    if (this.titleInvalid() || this.descInvalid()) return;
    this.submitted.emit({
      title: this.title().trim(),
      description: this.description().trim(),
      processId: this.processId(),
      origin: this.origin(),
      severity: this.severity(),
      location: this.location().trim(),
      evidence: this.evidence().trim(),
      openedById: this.openedById(),
      anonymous: false,
      dueInDays: this.dueDays(),
    });
    this.closed.emit();
  }
}
