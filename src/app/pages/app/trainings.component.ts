import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { FilterSelectComponent } from '../../components/ui/filter-select.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { KpiCardComponent } from '../../components/qu/kpi-card.component';
import { TrainingMatrixComponent } from '../../components/qu/training-matrix.component';
import { TrainingStatePillComponent } from '../../components/qu/status-pill.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import { UiService } from '../../core/services/ui.service';
import { personTrainingRows, roleById, trainingById, trainingTally, type TrainingState } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { usePlural } from '../../lib/i18n';
import { activeLang } from '../../lib/lang';

const FOCUS: TrainingState[] = ['vencido', 'pendente', 'a-vencer', 'em-dia'];

interface Row {
  personId: number;
  trainingId: number;
  state: TrainingState;
  expiresAt: string | null;
  doneAt: string | null;
}

@Component({
  selector: 'app-trainings-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    KpiCardComponent,
    TrainingMatrixComponent,
    TrainingStatePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('trainings.pageTitle')"
        [subtitle]="t('trainings.pageSubtitle')"
        [crumbs]="[{ label: t('brand'), href: '/app', icon: 'shield-check' }, { label: t('trainings.pageTitle') }]"
        [hasAction]="false"
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-kpi-card [title]="t('trainingStates.em-dia')" [value]="tally().emDia" icon="check-circle" accent="success" />
        <app-kpi-card [title]="t('trainingStates.a-vencer')" [value]="tally().aVencer" icon="clock" accent="warning" />
        <app-kpi-card [title]="t('trainingStates.vencido')" [value]="tally().vencido" icon="alert-triangle" [accent]="tally().vencido > 0 ? 'error' : 'success'" />
        <app-kpi-card [title]="t('trainingStates.pendente')" [value]="tally().pendente" icon="user-x" accent="brand" [hint]="t('trainings.pendingHint')" />
      </div>

      <section class="mt-6">
        <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-base font-semibold text-heading">{{ t('trainings.matrixTitle') }}</h2>
            <p class="mt-0.5 text-xs text-muted">{{ t('trainings.matrixHint') }}</p>
          </div>
          <span class="text-xs text-muted">{{ t('trainings.scrollHint') }}</span>
        </div>
        <app-training-matrix [roles]="qms.roles()" [trainings]="qms.trainings()" [people]="qms.people()" [now]="now" />
      </section>

      <section class="mt-8">
        <div class="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 class="text-base font-semibold text-heading">{{ t('trainings.listTitle') }}</h2>
            <p class="mt-0.5 text-xs text-muted">{{ t('trainings.listHint') }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <app-filter-select [label]="t('trainings.role')" [value]="String(roleFilter())" (valueChange)="onRole($event)">
              <option value="todos">{{ t('common.all') }}</option>
              @for (r of qms.roles(); track r.id) {
                <option [value]="String(r.id)">{{ r.name }}</option>
              }
            </app-filter-select>
            <app-filter-select [label]="t('common.status')" [value]="focus()" (valueChange)="onFocus($event)">
              <option value="todos">{{ t('common.all') }}</option>
              @for (s of focusOptions; track s) {
                <option [value]="s">{{ t('trainingStates.' + s) }}</option>
              }
            </app-filter-select>
          </div>
        </div>

        @if (rows().length === 0) {
          <div class="surface-card rounded-2xl border">
            <app-empty-state icon="graduation" [title]="t('trainings.emptyTitle')" [description]="t('trainings.emptyDesc')" [hasAction]="true">
              <button type="button" (click)="clearFilters()" class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white">
                {{ t('common.clearFilters') }}
              </button>
            </app-empty-state>
          </div>
        } @else {
          <div class="surface-card overflow-hidden rounded-2xl border">
            <div class="overflow-x-auto">
              <table class="w-full min-w-[820px] text-left text-sm">
                <thead>
                  <tr class="border-b border-themed text-xs text-muted uppercase">
                    <th class="px-5 py-3 font-medium">{{ t('trainings.person') }}</th>
                    <th class="px-5 py-3 font-medium">{{ t('trainings.training') }}</th>
                    <th class="px-5 py-3 font-medium">{{ t('trainings.doneAt') }}</th>
                    <th class="px-5 py-3 font-medium">{{ t('trainings.expiresAt') }}</th>
                    <th class="px-5 py-3 font-medium">{{ t('common.status') }}</th>
                    <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (row of visibleRows(); track row.personId + '-' + row.trainingId) {
                    @let person = personOf(row.personId);
                    @let training = trainingOf(row.trainingId);
                    @if (person && training) {
                      <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                        <td class="px-5 py-3">
                          <span class="flex items-center gap-2.5">
                            <app-avatar [src]="person.avatar" [name]="person.name" size="sm" />
                            <span class="min-w-0">
                              <span class="block truncate text-sm font-medium text-heading">{{ person.name }}</span>
                              <span class="block truncate text-xs text-muted">{{ roleName(person.roleId) }}</span>
                            </span>
                          </span>
                        </td>
                        <td class="px-5 py-3">
                          <span class="block max-w-xs text-sm text-body">{{ training.name }}</span>
                          <span class="mt-0.5 block text-xs text-muted">{{ t(pl('trainings.validity', training.validMonths), { count: training.validMonths }) }}</span>
                        </td>
                        <td class="px-5 py-3 text-muted">{{ row.doneAt ? formatDate(row.doneAt) : '—' }}</td>
                        <td class="px-5 py-3 text-muted">{{ row.expiresAt ? formatDate(row.expiresAt) : '—' }}</td>
                        <td class="px-5 py-3"><app-training-state-pill [state]="row.state" /></td>
                        <td class="px-5 py-3 text-right">
                          <button
                            type="button"
                            (click)="onRegister(person.id, training.id, person.name)"
                            class="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:text-heading"
                          >
                            <app-icon name="graduation" [size]="13" />
                            {{ row.state === 'pendente' ? t('trainings.register') : t('trainings.renew') }}
                          </button>
                        </td>
                      </tr>
                    }
                  }
                </tbody>
              </table>
            </div>
            @if (rows().length > 40) {
              <p class="border-t border-themed px-5 py-3 text-xs text-muted">{{ t(pl('trainings.moreRows', rows().length - 40), { count: rows().length - 40 }) }}</p>
            }
          </div>
        }
      </section>
    </ng-container>
  `,
})
export class TrainingsPageComponent {
  qms = inject(QmsService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly focusOptions = FOCUS;
  protected readonly String = String;
  protected readonly now = new Date();
  protected pl = usePlural();

  protected readonly focus = signal<TrainingState | 'todos'>('vencido');
  protected readonly roleFilter = signal<number | 'todos'>('todos');

  constructor() {
    usePageTitle('trainings.pageTitle');
  }

  protected readonly tally = computed(() => trainingTally(this.qms.people(), this.qms.trainings(), this.now));

  protected readonly rows = computed<Row[]>(() => {
    const roleFilter = this.roleFilter();
    const focus = this.focus();
    const out: Row[] = [];
    for (const row of personTrainingRows(this.qms.people(), this.qms.trainings(), this.now)) {
      if (roleFilter !== 'todos' && row.person.roleId !== roleFilter) continue;
      for (const cell of row.cells) {
        if (focus !== 'todos' && cell.state !== focus) continue;
        out.push({
          personId: row.person.id,
          trainingId: cell.trainingId,
          state: cell.state,
          expiresAt: cell.expiresAt,
          doneAt: cell.doneAt,
        });
      }
    }
    const order: Record<TrainingState, number> = { vencido: 0, pendente: 1, 'a-vencer': 2, 'em-dia': 3 };
    return out.sort((a, b) => order[a.state] - order[b.state] || (a.expiresAt ?? '').localeCompare(b.expiresAt ?? ''));
  });

  protected readonly visibleRows = computed(() => this.rows().slice(0, 40));

  protected personOf(id: number) {
    return this.qms.people().find((p) => p.id === id);
  }
  protected trainingOf(id: number) {
    return trainingById(this.qms.trainings(), id);
  }
  protected roleName(id: number) {
    return roleById(this.qms.roles(), id)?.name ?? '—';
  }

  protected onRole(value: string) {
    this.roleFilter.set(value === 'todos' ? 'todos' : Number(value));
  }
  protected onFocus(value: string) {
    this.focus.set(value as TrainingState | 'todos');
  }
  protected clearFilters() {
    this.focus.set('todos');
    this.roleFilter.set('todos');
  }

  protected onRegister(personId: number, trainingId: number, personName: string) {
    this.qms.registerTraining(personId, trainingId, new Date().toISOString());
    this.ui.notifySuccess(this.transloco.translate('trainings.registered', { name: personName }));
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
