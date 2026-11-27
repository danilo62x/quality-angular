import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { KpiCardComponent } from '../../components/qu/kpi-card.component';
import { AuditChecklistComponent } from '../../components/qu/audit-checklist.component';
import { AuditStatePillComponent } from '../../components/qu/status-pill.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import { UiService } from '../../core/services/ui.service';
import {
  auditComplete,
  auditProgress,
  auditState,
  auditTally,
  daysUntil,
  ncsOfAudit,
  personById,
  processById,
} from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { Audit, AuditResult } from '../../core/data/types';

@Component({
  selector: 'app-audits-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    IconComponent,
    AvatarComponent,
    EmptyStateComponent,
    KpiCardComponent,
    AuditChecklistComponent,
    AuditStatePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('audits.pageTitle')"
        [subtitle]="t('audits.pageSubtitle')"
        [crumbs]="[{ label: t('brand'), href: '/app', icon: 'shield-check' }, { label: t('audits.pageTitle') }]"
        [hasAction]="false"
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-kpi-card [title]="t('audits.planned')" [value]="qms.audits().length" icon="calendar" accent="brand" />
        <app-kpi-card [title]="t('audits.done')" [value]="doneCount()" icon="clipboard-check" accent="success" />
        <app-kpi-card [title]="t('audits.overdue')" [value]="overdueCount()" icon="alert-triangle" [accent]="overdueCount() > 0 ? 'error' : 'success'" />
        <app-kpi-card [title]="t('audits.findings')" [value]="findings()" icon="alert-circle" accent="warning" [hint]="t('audits.findingsHint')" />
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <section class="min-w-0 space-y-3 xl:col-span-1">
          <h2 class="text-sm font-semibold text-heading">{{ t('audits.programme') }}</h2>
          @for (audit of ordered(); track audit.id) {
            @let state = stateOf(audit);
            @let tally = tallyOf(audit);
            @let progress = progressOf(audit);
            @let active = selectedId() === audit.id;
            <button
              type="button"
              (click)="selectedId.set(audit.id)"
              [class]="
                'surface-card w-full rounded-2xl border p-4 text-left transition ' +
                (active ? 'border-brand-500 shadow-theme-sm' : 'border-themed hover:border-brand-300')
              "
            >
              <div class="flex flex-wrap items-center justify-between gap-2">
                <span class="text-xs font-semibold text-brand-500">{{ audit.code }}</span>
                <app-audit-state-pill [state]="state" />
              </div>
              <p class="mt-2 line-clamp-2 text-sm font-medium text-heading">{{ audit.scope }}</p>
              <p class="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span class="inline-flex items-center gap-1">
                  <app-icon name="book" [size]="12" />
                  {{ audit.standard }}
                </span>
                <span class="inline-flex items-center gap-1">
                  <app-icon name="calendar" [size]="12" />
                  {{ formatDate(audit.doneAt ?? audit.plannedFor) }}
                </span>
              </p>

              <div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                <span [class]="'block h-full rounded-full ' + (audit.doneAt ? 'bg-success-500' : 'bg-brand-500')" [style.width.%]="progress"></span>
              </div>
              <p class="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                <span>{{ t('audits.progress', { done: audit.items.length - tally.pendente, total: audit.items.length }) }}</span>
                @if (tally.naoConforme > 0) {
                  <span class="font-medium text-error-500">{{ t(pl('audits.ncCount', tally.naoConforme), { count: tally.naoConforme }) }}</span>
                }
              </p>
            </button>
          }
        </section>

        <section class="min-w-0 xl:col-span-2">
          @if (!selected()) {
            <div class="surface-card rounded-2xl border">
              <app-empty-state icon="clipboard-check" [title]="t('audits.emptyTitle')" [description]="t('audits.emptyDesc')" />
            </div>
          } @else {
            @let sel = selected()!;
            <div class="surface-card rounded-2xl border">
              <header class="border-b border-themed p-5">
                <div class="flex flex-wrap items-start justify-between gap-3">
                  <div class="min-w-0">
                    <div class="flex flex-wrap items-center gap-2">
                      <h2 class="text-lg font-semibold text-heading">{{ sel.code }}</h2>
                      <app-audit-state-pill [state]="stateOf(sel)" />
                    </div>
                    <p class="mt-1.5 text-sm text-muted">{{ sel.scope }}</p>
                  </div>

                  @if (sel.doneAt === null) {
                    <button
                      type="button"
                      (click)="onComplete(sel)"
                      [disabled]="!isComplete(sel)"
                      [title]="isComplete(sel) ? null : t('audits.blockedHint')"
                      class="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg bg-success-500 px-4 text-sm font-medium text-white transition hover:bg-success-600 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <app-icon name="check" [size]="16" />
                      {{ t('audits.complete') }}
                    </button>
                  } @else {
                    <button
                      type="button"
                      (click)="onReopen(sel)"
                      class="inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:text-heading"
                    >
                      <app-icon name="refresh-cw" [size]="16" />
                      {{ t('audits.reopen') }}
                    </button>
                  }
                </div>

                <dl class="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div class="rounded-xl border border-themed px-3 py-2">
                    <dt class="text-xs text-muted">{{ t('audits.standard') }}</dt>
                    <dd class="mt-0.5 text-sm font-medium text-heading">{{ sel.standard }}</dd>
                  </div>
                  <div class="rounded-xl border border-themed px-3 py-2">
                    <dt class="text-xs text-muted">{{ t('audits.auditor') }}</dt>
                    <dd class="mt-0.5 inline-flex items-center gap-2 text-sm font-medium text-heading">
                      <app-avatar [src]="auditorOf(sel)?.avatar" [name]="auditorOf(sel)?.name" size="xs" />
                      <span class="truncate">{{ auditorOf(sel)?.name ?? '—' }}</span>
                    </dd>
                  </div>
                  <div class="rounded-xl border border-themed px-3 py-2">
                    <dt class="text-xs text-muted">{{ sel.doneAt ? t('audits.doneAt') : t('audits.plannedFor') }}</dt>
                    <dd class="mt-0.5 text-sm font-medium text-heading">{{ formatDate(sel.doneAt ?? sel.plannedFor) }}</dd>
                    @if (sel.doneAt === null) {
                      @let daysLeft = daysUntil(sel.plannedFor, now);
                      <dd class="mt-0.5 text-xs text-muted">
                        {{
                          daysLeft < 0
                            ? t(pl('audits.lateBy', -daysLeft), { count: -daysLeft })
                            : t(pl('audits.inDays', daysLeft), { count: daysLeft })
                        }}
                      </dd>
                    }
                  </div>
                  <div class="rounded-xl border border-themed px-3 py-2">
                    <dt class="text-xs text-muted">{{ t('audits.processes') }}</dt>
                    <dd class="mt-0.5 flex flex-wrap gap-1">
                      @for (pid of sel.processIds; track pid) {
                        <span class="text-sm font-medium text-heading">{{ processName(pid) }}</span>
                      }
                    </dd>
                  </div>
                </dl>

                <p class="mt-4 flex items-start gap-2 rounded-xl border border-dashed border-themed p-3 text-xs text-muted">
                  <app-icon name="info" [size]="14" class="mt-0.5 shrink-0 text-brand-500" />
                  {{ t('audits.ncRule') }}
                </p>
              </header>

              <div class="p-5">
                @let tally = tallyOf(sel);
                <div class="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
                  <span class="text-success-600">{{ t(pl('audits.tallyConforme', tally.conforme), { count: tally.conforme }) }}</span>
                  <span class="text-error-500">{{ t(pl('audits.tallyNao', tally.naoConforme), { count: tally.naoConforme }) }}</span>
                  <span class="text-warning-600">{{ t(pl('audits.tallyObs', tally.observacao), { count: tally.observacao }) }}</span>
                  <span class="text-muted">{{ t(pl('audits.tallyNa', tally.na), { count: tally.na }) }}</span>
                  <span class="text-muted">{{ t(pl('audits.tallyPendente', tally.pendente), { count: tally.pendente }) }}</span>
                </div>

                <app-audit-checklist
                  [audit]="sel"
                  [ncs]="qms.ncs()"
                  [readOnly]="sel.doneAt !== null"
                  (setResult)="onSetResult(sel, $event)"
                />

                @if (linkedCount(sel) > 0) {
                  <p class="mt-5 text-xs text-muted">{{ t(pl('audits.linkedNcs', linkedCount(sel)), { count: linkedCount(sel) }) }}</p>
                }
              </div>
            </div>
          }
        </section>
      </div>
    </ng-container>
  `,
})
export class AuditsPageComponent {
  qms = inject(QmsService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly now = new Date();
  protected readonly daysUntil = daysUntil;
  protected pl = usePlural();

  constructor() {
    usePageTitle('audits.pageTitle');
    this.selectedId.set(this.ordered()[0]?.id ?? 0);
  }

  protected readonly ordered = computed(() =>
    [...this.qms.audits()].sort((a, b) => {
      const aDone = a.doneAt !== null ? 1 : 0;
      const bDone = b.doneAt !== null ? 1 : 0;
      if (aDone !== bDone) return aDone - bDone;
      return a.plannedFor < b.plannedFor ? -1 : 1;
    })
  );

  protected readonly selectedId = signal(0);
  protected readonly selected = computed(
    () => this.qms.audits().find((a) => a.id === this.selectedId()) ?? this.ordered()[0]
  );

  protected readonly doneCount = computed(() => this.qms.audits().filter((a) => a.doneAt !== null).length);
  protected readonly overdueCount = computed(
    () => this.qms.audits().filter((a) => auditState(a, this.now) === 'atrasada').length
  );
  protected readonly findings = computed(() =>
    this.qms.audits().reduce((sum, a) => sum + auditTally(a).naoConforme, 0)
  );

  protected stateOf(audit: Audit) {
    return auditState(audit, this.now);
  }
  protected tallyOf(audit: Audit) {
    return auditTally(audit);
  }
  protected progressOf(audit: Audit) {
    return Math.round(auditProgress(audit) * 100);
  }
  protected isComplete(audit: Audit) {
    return auditComplete(audit);
  }
  protected auditorOf(audit: Audit) {
    return personById(this.qms.people(), audit.auditorId);
  }
  protected processName(id: number) {
    return processById(this.qms.processes(), id)?.name ?? '—';
  }
  protected linkedCount(audit: Audit) {
    return ncsOfAudit(this.qms.ncs(), audit.id).length;
  }
  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }

  protected onComplete(audit: Audit) {
    const result = this.qms.completeAudit(audit.id);
    if (result.ok) this.ui.notifySuccess(this.transloco.translate('audits.completed', { code: audit.code }));
    else if (result.reason === 'pendingItems')
      this.ui.notifyError(this.transloco.translate(this.pl('audits.blockedPending', result.pending), { count: result.pending }));
  }

  protected onReopen(audit: Audit) {
    this.qms.reopenAudit(audit.id);
    this.ui.notifyWarning(this.transloco.translate('audits.reopened'));
  }

  protected onSetResult(audit: Audit, ev: { itemId: number; result: AuditResult; note: string }) {
    const change = this.qms.setAuditItemResult(audit.id, ev.itemId, ev.result, ev.note);
    if (change.createdNcId !== null) {
      const created = this.qms.ncs().find((n) => n.id === change.createdNcId);
      this.ui.notifyWarning(this.transloco.translate('audits.ncCreated', { code: created?.code ?? '' }));
    }
    if (change.removedNcId !== null) this.ui.notifySuccess(this.transloco.translate('audits.ncRemoved'));
    if (change.keptNcId !== null) this.ui.notifyWarning(this.transloco.translate('audits.ncKept'));
  }
}
