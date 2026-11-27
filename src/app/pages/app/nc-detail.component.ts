import { ChangeDetectionStrategy, Component, Input, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { TabsComponent, type TabItem } from '../../components/ui/tabs.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { NcTrailComponent } from '../../components/qu/nc-trail.component';
import { FiveWhysComponent } from '../../components/qu/five-whys.component';
import { ActionListComponent } from '../../components/qu/action-list.component';
import { EffectivenessPanelComponent } from '../../components/qu/effectiveness-panel.component';
import { CompleteActionDialogComponent, NewActionDialogComponent } from '../../components/qu/action-dialog.component';
import { CauseBadgeComponent, NcStatusPillComponent, OriginBadgeComponent, SeverityPillComponent } from '../../components/qu/status-pill.component';
import { usePageTitle, setLiteralTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import { UiService } from '../../core/services/ui.service';
import { auditById, daysUntil, isNcLate, ncAgeDays, ncAuthor, ncByRef, processById } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { Action, CauseCategory } from '../../core/data/types';

@Component({
  selector: 'app-nc-detail-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    IconComponent,
    AvatarComponent,
    EmptyStateComponent,
    NcTrailComponent,
    FiveWhysComponent,
    ActionListComponent,
    EffectivenessPanelComponent,
    NewActionDialogComponent,
    CompleteActionDialogComponent,
    CauseBadgeComponent,
    NcStatusPillComponent,
    OriginBadgeComponent,
    SeverityPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (nc(); as nc) {
        <app-page-header
          [title]="nc.title"
          [subtitle]="t('detail.subtitle', { code: nc.code })"
          [crumbs]="[
            { label: t('brand'), href: '/app', icon: 'shield-check' },
            { label: t('ncs.pageTitle'), href: '/app/nao-conformidades' },
            { label: nc.code }
          ]"
        >
          <a
            routerLink="/app/nao-conformidades"
            class="inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:text-heading"
          >
            <app-icon name="arrow-left" [size]="16" />
            {{ t('common.back') }}
          </a>
        </app-page-header>

        <div class="mb-6 flex flex-wrap items-center gap-2">
          <app-nc-status-pill [status]="nc.status" />
          <app-severity-pill [severity]="nc.severity" />
          <app-origin-badge [origin]="nc.origin" />
        </div>

        <div class="mb-6">
          <app-nc-trail [nc]="nc" />
        </div>

        <app-tabs [tabs]="tabs(t)" [value]="tab()" (onChange)="tab.set($event)">
          @switch (tab()) {
            @case (0) {
              <div class="grid gap-6 lg:grid-cols-3">
                <div class="min-w-0 space-y-5 lg:col-span-2">
                  <section class="surface-card rounded-2xl border p-5">
                    <h3 class="text-sm font-semibold text-heading">{{ t('detail.what') }}</h3>
                    <p class="mt-2 text-sm text-body">{{ nc.description }}</p>
                  </section>

                  <section class="surface-card rounded-2xl border p-5">
                    <h3 class="text-sm font-semibold text-heading">{{ t('detail.evidence') }}</h3>
                    <p class="mt-2 flex items-start gap-2 rounded-xl border border-dashed border-themed p-3 text-sm text-body">
                      <app-icon name="paperclip" [size]="16" class="mt-0.5 shrink-0 text-brand-500" />
                      {{ nc.evidence || t('detail.noEvidence') }}
                    </p>
                  </section>

                  @if (audit(); as audit) {
                    <section class="surface-card rounded-2xl border border-brand-200 p-5 dark:border-brand-500/30">
                      <h3 class="flex items-center gap-2 text-sm font-semibold text-heading">
                        <app-icon name="clipboard-check" [size]="16" class="text-brand-500" />
                        {{ t('detail.fromAudit') }}
                      </h3>
                      <p class="mt-2 text-sm text-muted">{{ t('detail.fromAuditDesc') }}</p>
                      <a
                        routerLink="/app/auditorias"
                        class="mt-3 inline-flex items-center gap-2 rounded-lg border border-themed px-3 py-2 text-sm font-medium text-body transition hover:text-heading"
                      >
                        <span class="font-semibold text-brand-500">{{ audit.code }}</span>
                        <span class="max-w-xs truncate text-muted">{{ audit.standard }}</span>
                        <app-icon name="arrow-right" [size]="14" />
                      </a>
                    </section>
                  }
                </div>

                <aside class="min-w-0 space-y-5">
                  <section class="surface-card rounded-2xl border p-5">
                    <h3 class="text-sm font-semibold text-heading">{{ t('detail.record') }}</h3>
                    <dl class="mt-4 space-y-4 text-sm">
                      <div>
                        <dt class="text-xs text-muted">{{ t('detail.where') }}</dt>
                        <dd class="mt-0.5 text-body">{{ nc.location || '—' }}</dd>
                        @if (process(); as process) {
                          <dd class="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
                            <app-icon [name]="process.icon" [size]="12" />
                            {{ process.name }}
                          </dd>
                        }
                      </div>
                      <div>
                        <dt class="text-xs text-muted">{{ t('detail.when') }}</dt>
                        <dd class="mt-0.5 text-body">{{ formatDate(nc.openedAt) }}</dd>
                        <dd class="mt-0.5 text-xs text-muted">{{ t(pl('detail.age', ncAgeDays(nc, now)), { count: ncAgeDays(nc, now) }) }}</dd>
                      </div>
                      <div>
                        <dt class="text-xs text-muted">{{ t('ncs.due') }}</dt>
                        <dd [class]="'mt-0.5 ' + (late() ? 'font-medium text-error-500' : 'text-body')">{{ formatDate(nc.dueAt) }}</dd>
                        <dd class="mt-0.5 text-xs text-muted">
                          {{ nc.status === 'encerrada' ? t('ncs.closed') : left() < 0 ? t(pl('ncs.overdueBy', -left()), { count: -left() }) : t(pl('ncs.dueIn', left()), { count: left() }) }}
                        </dd>
                      </div>
                      <div>
                        <dt class="text-xs text-muted">{{ t('ncs.openedBy') }}</dt>
                        <dd class="mt-1">
                          @if (nc.anonymous) {
                            <span class="inline-flex items-center gap-2 rounded-lg border border-dashed border-themed px-3 py-2 text-sm text-muted">
                              <app-icon name="eye-off" [size]="15" />
                              {{ t('detail.anonymousAuthor') }}
                            </span>
                          } @else {
                            <span class="inline-flex items-center gap-2 text-sm text-body">
                              <app-avatar [src]="author()?.avatar" [name]="author()?.name" size="sm" />
                              {{ author()?.name ?? '—' }}
                            </span>
                          }
                        </dd>
                      </div>
                    </dl>
                  </section>

                  <section class="surface-card rounded-2xl border p-5">
                    <h3 class="text-sm font-semibold text-heading">{{ t('detail.classification') }}</h3>
                    <div class="mt-3 flex flex-wrap gap-2">
                      <app-origin-badge [origin]="nc.origin" />
                      <app-severity-pill [severity]="nc.severity" />
                      @if (nc.causeCategory) {
                        <app-cause-badge [category]="nc.causeCategory" />
                      }
                    </div>
                  </section>
                </aside>
              </div>
            }
            @case (1) {
              <app-five-whys [nc]="nc" (setWhy)="onSetWhy(nc.id, $event)" (setCause)="onSetCause(nc.id, $event)" />
            }
            @case (2) {
              <app-action-list
                [nc]="nc"
                [people]="qms.people()"
                [now]="now"
                (add)="newActionOpen.set(true)"
                (complete)="completing.set($event)"
                (reopen)="onReopenAction(nc.id, $event)"
                (remove)="onRemoveAction(nc.id, $event)"
              />
            }
            @case (3) {
              <app-effectiveness-panel
                [nc]="nc"
                [now]="now"
                (goToActions)="tab.set(2)"
                (clear)="onClearEffectiveness(nc.id)"
                (verify)="onVerify(nc, $event)"
              />
            }
          }
        </app-tabs>

        <app-new-action-dialog
          [open]="newActionOpen()"
          [people]="qms.people()"
          (closed)="newActionOpen.set(false)"
          (submitted)="onAddAction(nc.id, $event)"
        />

        <app-complete-action-dialog
          [action]="completing()"
          (closed)="completing.set(null)"
          (submitted)="onCompleteAction(nc.id, $event)"
        />
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="alert-triangle" [title]="t('ncs.notFound')" [description]="t('ncs.notFoundDesc')" [hasAction]="true">
            <a routerLink="/app/nao-conformidades" class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white">
              <app-icon name="arrow-left" [size]="16" />
              {{ t('appNav.ncs') }}
            </a>
          </app-empty-state>
        </div>
      }
    </ng-container>
  `,
})
export class NcDetailPageComponent {
  qms = inject(QmsService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();
  protected pl = usePlural();

  /** Vem do `withComponentInputBinding()` do router (rota `:id`). */
  @Input() set id(v: string) {
    this._id.set(v ?? '');
  }
  private _id = signal('');

  protected readonly now = new Date();
  protected readonly tab = signal(0);
  protected readonly newActionOpen = signal(false);
  protected readonly completing = signal<Action | null>(null);

  protected readonly nc = computed(() => ncByRef(this.qms.ncs(), this._id()));
  protected readonly process = computed(() => {
    const nc = this.nc();
    return nc ? processById(this.qms.processes(), nc.processId) : undefined;
  });
  protected readonly author = computed(() => {
    const nc = this.nc();
    return nc ? ncAuthor(nc, this.qms.people()) : null;
  });
  protected readonly audit = computed(() => {
    const nc = this.nc();
    return nc ? auditById(this.qms.audits(), nc.auditId) : undefined;
  });
  protected readonly late = computed(() => {
    const nc = this.nc();
    return nc ? isNcLate(nc, this.now) : false;
  });
  protected readonly left = computed(() => {
    const nc = this.nc();
    return nc ? daysUntil(nc.dueAt, this.now) : 0;
  });

  protected readonly ncAgeDays = ncAgeDays;

  constructor() {
    effect(() => {
      const nc = this.nc();
      this.lang();
      setLiteralTitle(nc ? nc.code : this.transloco.translate('ncs.notFound'));
    });
  }

  protected tabs(t: (key: string) => string): TabItem[] {
    return [
      { label: t('detail.tabs.record'), icon: 'file-text' },
      { label: t('detail.tabs.cause'), icon: 'fishbone' },
      { label: t('detail.tabs.actions'), icon: 'clipboard-list' },
      { label: t('detail.tabs.effectiveness'), icon: 'shield-check' },
    ];
  }

  protected onSetWhy(ncId: number, ev: { index: number; text: string }) {
    this.qms.setWhy(ncId, ev.index, ev.text);
  }
  protected onSetCause(ncId: number, category: CauseCategory | null) {
    this.qms.setCauseCategory(ncId, category);
  }
  protected onAddAction(ncId: number, data: Parameters<QmsService['addAction']>[1]) {
    this.qms.addAction(ncId, data);
    this.ui.notifySuccess(this.transloco.translate('actions.added'));
  }
  protected onCompleteAction(ncId: number, evidence: string) {
    const action = this.completing();
    if (!action) return;
    this.qms.completeAction(ncId, action.id, evidence);
    this.ui.notifySuccess(this.transloco.translate('actions.completed'));
  }
  protected onReopenAction(ncId: number, action: Action) {
    this.qms.reopenAction(ncId, action.id);
    this.ui.notifyWarning(this.transloco.translate('actions.reopened'));
  }
  protected onRemoveAction(ncId: number, action: Action) {
    this.qms.removeAction(ncId, action.id);
    this.ui.notifyWarning(this.transloco.translate('actions.removed'));
  }
  protected onClearEffectiveness(ncId: number) {
    this.qms.clearEffectiveness(ncId);
    this.ui.notifyWarning(this.transloco.translate('effectiveness.cleared'));
  }
  protected onVerify(nc: NonNullable<ReturnType<typeof this.nc>>, ev: { ok: boolean; note: string }) {
    const result = this.qms.verifyEffectiveness(nc.id, ev.ok, ev.note);
    if (result.ok) {
      if (ev.ok) this.ui.notifySuccess(this.transloco.translate('effectiveness.closed', { code: nc.code }));
      else this.ui.notifyWarning(this.transloco.translate('effectiveness.reopened'));
      return;
    }
    this.ui.notifyError(
      result.reason === 'openActions'
        ? this.transloco.translate(this.pl('effectiveness.blockedOpen', result.pending), { count: result.pending })
        : this.transloco.translate('effectiveness.blockedNoActions')
    );
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
