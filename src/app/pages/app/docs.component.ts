import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { FilterBarComponent } from '../../components/ui/filter-bar.component';
import { FilterSelectComponent } from '../../components/ui/filter-select.component';
import { DrawerComponent } from '../../components/ui/drawer.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { KpiCardComponent } from '../../components/qu/kpi-card.component';
import { DocHistoryComponent } from '../../components/qu/doc-history.component';
import { DocStatusPillComponent, ReviewStatePillComponent } from '../../components/qu/status-pill.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import { UiService } from '../../core/services/ui.service';
import { FiltersService } from '../../core/services/filters.service';
import { bumpVersion, docReviewDays, docReviewState, docsByStatus, docsToReview, nextReviewAt, processById } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { ControlledDoc, DocStatus } from '../../core/data/types';

const STATUSES: DocStatus[] = ['rascunho', 'em-aprovacao', 'vigente', 'obsoleto'];

@Component({
  selector: 'app-docs-page',
  standalone: true,
  imports: [
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    DrawerComponent,
    EmptyStateComponent,
    IconComponent,
    KpiCardComponent,
    DocHistoryComponent,
    DocStatusPillComponent,
    ReviewStatePillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('docs.pageTitle')"
        [subtitle]="t('docs.pageSubtitle')"
        [crumbs]="[{ label: t('brand'), href: '/app', icon: 'shield-check' }, { label: t('docs.pageTitle') }]"
        [hasAction]="false"
      />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <app-kpi-card [title]="t('docs.kpiTotal')" [value]="qms.docs().length" icon="file-text" accent="brand" />
        <app-kpi-card [title]="t('docs.kpiCurrent')" [value]="currentCount()" icon="file-check" accent="success" />
        <app-kpi-card [title]="t('docs.kpiPending')" [value]="pendingCount()" icon="clock" accent="warning" />
        <app-kpi-card
          [title]="t('docs.kpiReview')"
          [value]="review().length"
          icon="refresh-cw"
          [accent]="overdue() > 0 ? 'error' : 'warning'"
          [hint]="t(pl('docs.kpiReviewHint', overdue()), { count: overdue() })"
        />
      </div>

      <div class="mt-6">
        <app-filter-bar [search]="search()" (searchChange)="search.set($event)" [searchPlaceholder]="t('docs.searchPlaceholder')">
          <app-filter-select [label]="t('ncs.process')" [value]="String(filters.processId())" (valueChange)="onProcess($event)">
            <option value="todos">{{ t('common.all') }}</option>
            @for (p of qms.processes(); track p.id) {
              <option [value]="String(p.id)">{{ p.name }}</option>
            }
          </app-filter-select>
          <app-filter-select [label]="t('common.status')" [value]="status()" (valueChange)="onStatus($event)">
            <option value="todos">{{ t('common.all') }}</option>
            @for (s of statuses; track s) {
              <option [value]="s">{{ t('docStatuses.' + s) }}</option>
            }
          </app-filter-select>
        </app-filter-bar>
      </div>

      @if (rows().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="file-text" [title]="t('docs.emptyTitle')" [description]="t('docs.emptyDesc')" [hasAction]="true">
            <button type="button" (click)="clearFilters()" class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white">
              {{ t('common.clearFilters') }}
            </button>
          </app-empty-state>
        </div>
      } @else {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs text-muted uppercase">
                  <th class="px-5 py-3 font-medium">{{ t('docs.code') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('ncs.process') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('docs.versionShort') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('common.status') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('docs.nextReview') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (doc of rows(); track doc.id) {
                  @let state = docReviewState(doc, now);
                  @let left = docReviewDays(doc, now);
                  <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                    <td class="px-5 py-3">
                      <button type="button" (click)="selected.set(doc)" class="block max-w-xs text-left">
                        <span class="text-xs font-semibold text-brand-500">{{ doc.code }}</span>
                        <span class="mt-0.5 block truncate text-sm font-medium text-heading">{{ doc.title }}</span>
                      </button>
                    </td>
                    <td class="px-5 py-3 text-muted">{{ processById(qms.processes(), doc.processId)?.name ?? '—' }}</td>
                    <td class="px-5 py-3 text-body">{{ doc.version }}</td>
                    <td class="px-5 py-3"><app-doc-status-pill [status]="doc.status" /></td>
                    <td class="px-5 py-3">
                      @if (doc.status === 'vigente') {
                        <span [class]="'text-sm ' + (state === 'vencido' ? 'font-medium text-error-500' : 'text-body')">{{ formatDate(nextReviewAt(doc)) }}</span>
                        <span class="mt-0.5 block text-xs text-muted">
                          {{ left < 0 ? t(pl('docs.overdueBy', -left), { count: -left }) : t(pl('docs.dueIn', left), { count: left }) }}
                        </span>
                      } @else {
                        <app-review-state-pill [state]="state" />
                      }
                    </td>
                    <td class="px-5 py-3">
                      <div class="flex flex-wrap items-center justify-end gap-2">
                        @if (doc.status === 'rascunho') {
                          <button
                            type="button"
                            (click)="onSubmit(doc)"
                            class="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:text-heading"
                          >
                            <app-icon name="send" [size]="13" />
                            {{ t('docs.submit') }}
                          </button>
                        }
                        @if (doc.status !== 'obsoleto') {
                          <button
                            type="button"
                            (click)="onApprove(doc)"
                            [title]="t('docs.approveHint', { version: bumpVersion(doc.version) })"
                            class="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand-500 px-3 text-xs font-medium text-white transition hover:bg-brand-600"
                          >
                            <app-icon name="check" [size]="13" />
                            {{ t('docs.approve') }}
                          </button>
                        }
                        @if (doc.status === 'vigente') {
                          <button
                            type="button"
                            (click)="onReview(doc)"
                            [title]="t('docs.reviewHint')"
                            class="focus-ring inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:text-heading"
                          >
                            <app-icon name="refresh-cw" [size]="13" />
                            {{ t('docs.review') }}
                          </button>
                        }
                        @if (doc.status === 'vigente') {
                          <button
                            type="button"
                            (click)="onObsolete(doc)"
                            [attr.aria-label]="t('docs.obsolete')"
                            [title]="t('docs.obsolete')"
                            class="focus-ring flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-error-500"
                          >
                            <app-icon name="archive" [size]="13" />
                          </button>
                        }
                        <button
                          type="button"
                          (click)="selected.set(doc)"
                          [attr.aria-label]="t('docs.history')"
                          [title]="t('docs.history')"
                          class="focus-ring flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500"
                        >
                          <app-icon name="history" [size]="13" />
                        </button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      }

      <app-drawer
        [open]="current() !== null"
        [title]="current()?.code"
        [subtitle]="current()?.title"
        width="max-w-lg"
        (closed)="selected.set(null)"
      >
        @if (current(); as current) {
          <app-doc-history [doc]="current" [people]="qms.people()" [process]="processById(qms.processes(), current.processId)" [now]="now" />
        }
      </app-drawer>
    </ng-container>
  `,
})
export class DocsPageComponent {
  qms = inject(QmsService);
  filters = inject(FiltersService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly statuses = STATUSES;
  protected readonly String = String;
  protected readonly processById = processById;
  protected readonly docReviewState = docReviewState;
  protected readonly docReviewDays = docReviewDays;
  protected readonly nextReviewAt = nextReviewAt;
  protected readonly bumpVersion = bumpVersion;
  protected readonly now = new Date();

  protected readonly search = signal('');
  protected readonly status = signal<DocStatus | 'todos'>('todos');
  protected readonly selected = signal<ControlledDoc | null>(null);
  protected pl = usePlural();

  constructor() {
    usePageTitle('docs.pageTitle');
  }

  protected readonly rows = computed(() => {
    const term = this.search().trim().toLowerCase();
    const processId = this.filters.processId();
    const status = this.status();
    return this.qms
      .docs()
      .filter((d) => {
        if (processId !== 'todos' && d.processId !== processId) return false;
        if (status !== 'todos' && d.status !== status) return false;
        if (!term) return true;
        return d.code.toLowerCase().includes(term) || d.title.toLowerCase().includes(term);
      })
      .sort((a, b) => a.code.localeCompare(b.code));
  });

  protected readonly review = computed(() => docsToReview(this.qms.docs(), this.now));
  protected readonly overdue = computed(() => this.review().filter((d) => docReviewState(d, this.now) === 'vencido').length);
  protected readonly currentCount = computed(() => docsByStatus(this.qms.docs(), 'vigente').length);
  protected readonly pendingCount = computed(() => docsByStatus(this.qms.docs(), 'em-aprovacao').length);
  protected readonly current = computed(() => {
    const sel = this.selected();
    if (!sel) return null;
    return this.qms.docs().find((d) => d.id === sel.id) ?? sel;
  });

  protected onProcess(value: string) {
    this.filters.setProcessId(value === 'todos' ? 'todos' : Number(value));
  }
  protected onStatus(value: string) {
    this.status.set(value as DocStatus | 'todos');
  }
  protected clearFilters() {
    this.search.set('');
    this.status.set('todos');
    this.filters.setProcessId('todos');
  }

  protected onSubmit(doc: ControlledDoc) {
    this.qms.submitDoc(doc.id);
    this.ui.notifySuccess(this.transloco.translate('docs.submitted', { code: doc.code }));
  }

  protected onApprove(doc: ControlledDoc) {
    const result = this.qms.approveDoc(doc.id, this.qms.people()[0]?.id ?? 1);
    if (result.ok) this.ui.notifySuccess(this.transloco.translate('docs.approved', { code: doc.code, version: bumpVersion(doc.version) }));
    else this.ui.notifyError(this.transloco.translate('docs.approveError'));
  }

  protected onReview(doc: ControlledDoc) {
    this.qms.reviewDoc(doc.id);
    this.ui.notifySuccess(this.transloco.translate('docs.reviewed', { code: doc.code }));
  }

  protected onObsolete(doc: ControlledDoc) {
    this.qms.obsoleteDoc(doc.id);
    this.ui.notifyWarning(this.transloco.translate('docs.obsoleted', { code: doc.code }));
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
