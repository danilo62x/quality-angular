import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { PageHeaderComponent } from '../../components/app/page-header.component';
import { FilterBarComponent } from '../../components/ui/filter-bar.component';
import { FilterSelectComponent } from '../../components/ui/filter-select.component';
import { EmptyStateComponent } from '../../components/ui/empty-state.component';
import { IconComponent } from '../../components/ui/icon-base.component';
import { AvatarComponent } from '../../components/ui/avatar.component';
import { PaginationComponent } from '../../components/ui/pagination.component';
import { NcDialogComponent } from '../../components/qu/nc-dialog.component';
import { LateBadgeComponent, NcStatusPillComponent, OriginBadgeComponent, SeverityPillComponent } from '../../components/qu/status-pill.component';
import { usePageTitle } from '../../core/page-title';
import { QmsService } from '../../core/services/qms.service';
import { UiService } from '../../core/services/ui.service';
import { FiltersService } from '../../core/services/filters.service';
import {
  NC_FLOW,
  SEVERITY_ORDER,
  daysUntil,
  isNcLate,
  lateActions,
  ncAuthor,
  processById,
  severityRank,
} from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { NcOrigin } from '../../core/data/types';

const ORIGINS: NcOrigin[] = ['auditoria', 'cliente', 'processo', 'fornecedor', 'publico'];
const PAGE_SIZE = 10;

@Component({
  selector: 'app-nc-list-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    PaginationComponent,
    NcDialogComponent,
    LateBadgeComponent,
    NcStatusPillComponent,
    OriginBadgeComponent,
    SeverityPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      <app-page-header
        [title]="t('ncs.pageTitle')"
        [subtitle]="t('ncs.pageSubtitle')"
        [crumbs]="[{ label: t('brand'), href: '/app', icon: 'shield-check' }, { label: t('ncs.pageTitle') }]"
      >
        <button
          type="button"
          (click)="dialogOpen.set(true)"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="16" />
          {{ t('ncs.open') }}
        </button>
      </app-page-header>

      <app-filter-bar [search]="filters.search()" (searchChange)="onSearch($event)" [searchPlaceholder]="t('ncs.searchPlaceholder')">
        <app-filter-select [label]="t('ncs.process')" [value]="String(filters.processId())" (valueChange)="onProcess($event)">
          <option value="todos">{{ t('common.all') }}</option>
          @for (p of qms.processes(); track p.id) {
            <option [value]="String(p.id)">{{ p.name }}</option>
          }
        </app-filter-select>

        <app-filter-select [label]="t('ncs.origin')" [value]="filters.origin()" (valueChange)="onOrigin($event)">
          <option value="todos">{{ t('common.all') }}</option>
          @for (o of origins; track o) {
            <option [value]="o">{{ t('origins.' + o) }}</option>
          }
        </app-filter-select>

        <app-filter-select [label]="t('ncs.severity')" [value]="filters.severity()" (valueChange)="onSeverity($event)">
          <option value="todos">{{ t('common.all') }}</option>
          @for (s of severityOrder; track s) {
            <option [value]="s">{{ t('severities.' + s) }}</option>
          }
        </app-filter-select>

        <app-filter-select [label]="t('common.status')" [value]="filters.status()" (valueChange)="onStatus($event)">
          <option value="todos">{{ t('common.all') }}</option>
          @for (s of ncFlow; track s) {
            <option [value]="s">{{ t('ncStatuses.' + s) }}</option>
          }
        </app-filter-select>

        @if (filters.activeCount() > 0) {
          <button
            filterAction
            type="button"
            (click)="clearFilters()"
            class="inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-3 text-sm font-medium text-body transition hover:text-heading"
          >
            <app-icon name="x" [size]="14" />
            {{ t('common.clearFilters') }}
          </button>
        }
      </app-filter-bar>

      @if (rows().length === 0) {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="search" [title]="t('ncs.emptyTitle')" [description]="t('ncs.emptyDesc')" [hasAction]="true">
            <button type="button" (click)="clearFilters()" class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white">
              {{ t('common.clearFilters') }}
            </button>
          </app-empty-state>
        </div>
      } @else {
        <p class="mb-3 text-sm text-muted">{{ t(pl('ncs.count', rows().length), { count: rows().length }) }}</p>

        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[900px] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs text-muted uppercase">
                  <th class="px-5 py-3 font-medium">{{ t('ncs.code') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('ncs.process') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('ncs.origin') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('ncs.severity') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('common.status') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('ncs.due') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('ncs.openedBy') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (nc of paged(); track nc.id) {
                  @let author = ncAuthor(nc, qms.people());
                  @let late = isNcLate(nc, now);
                  @let lateList = lateActions(nc, now);
                  @let left = daysUntil(nc.dueAt, now);
                  <tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">
                    <td class="px-5 py-3">
                      <a [routerLink]="'/app/nao-conformidades/' + nc.id" class="block min-w-0">
                        <span class="text-xs font-semibold text-brand-500">{{ nc.code }}</span>
                        <span class="mt-0.5 block max-w-xs truncate text-sm font-medium text-heading">{{ nc.title }}</span>
                        <span class="mt-0.5 block max-w-xs truncate text-xs text-muted">{{ nc.location }}</span>
                      </a>
                    </td>
                    <td class="px-5 py-3 text-muted">{{ processById(qms.processes(), nc.processId)?.name ?? '—' }}</td>
                    <td class="px-5 py-3"><app-origin-badge [origin]="nc.origin" /></td>
                    <td class="px-5 py-3"><app-severity-pill [severity]="nc.severity" /></td>
                    <td class="px-5 py-3">
                      <div class="flex flex-col items-start gap-1.5">
                        <app-nc-status-pill [status]="nc.status" />
                        @if (lateList.length > 0) {
                          <app-late-badge [days]="-daysUntil(lateList[0].dueAt, now)" />
                        }
                      </div>
                    </td>
                    <td class="px-5 py-3">
                      <span [class]="'text-sm ' + (late ? 'font-medium text-error-500' : 'text-body')">{{ formatDate(nc.dueAt) }}</span>
                      <span class="mt-0.5 block text-xs text-muted">
                        {{ nc.status === 'encerrada' ? t('ncs.closed') : left < 0 ? t(pl('ncs.overdueBy', -left), { count: -left }) : t(pl('ncs.dueIn', left), { count: left }) }}
                      </span>
                    </td>
                    <td class="px-5 py-3">
                      @if (nc.anonymous) {
                        <span class="inline-flex items-center gap-1.5 text-sm text-muted">
                          <app-icon name="eye-off" [size]="14" />
                          {{ t('ncs.anonymous') }}
                        </span>
                      } @else {
                        <span class="inline-flex items-center gap-2 text-sm text-body">
                          <app-avatar [src]="author?.avatar" [name]="author?.name" size="xs" />
                          <span class="max-w-[9rem] truncate">{{ author?.name ?? '—' }}</span>
                        </span>
                      }
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="mt-6">
          <app-pagination [page]="safePage()" [totalPages]="totalPages()" (onChange)="page.set($event)" />
        </div>
      }

      <app-nc-dialog
        [open]="dialogOpen()"
        [processes]="qms.processes()"
        [people]="qms.people()"
        (closed)="dialogOpen.set(false)"
        (submitted)="onSubmit($event)"
      />
    </ng-container>
  `,
})
export class NcListPageComponent {
  qms = inject(QmsService);
  filters = inject(FiltersService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected readonly origins = ORIGINS;
  protected readonly severityOrder = SEVERITY_ORDER;
  protected readonly ncFlow = NC_FLOW;
  protected readonly String = String;
  protected readonly processById = processById;
  protected readonly ncAuthor = ncAuthor;
  protected readonly isNcLate = isNcLate;
  protected readonly lateActions = lateActions;
  protected readonly daysUntil = daysUntil;
  protected readonly now = new Date();

  protected readonly page = signal(1);
  protected readonly dialogOpen = signal(false);
  protected pl = usePlural();

  constructor() {
    usePageTitle('ncs.pageTitle');
  }

  protected readonly rows = computed(() => {
    const term = this.filters.search().trim().toLowerCase();
    const processId = this.filters.processId();
    const origin = this.filters.origin();
    const severity = this.filters.severity();
    const status = this.filters.status();
    return this.qms
      .ncs()
      .filter((nc) => {
        if (processId !== 'todos' && nc.processId !== processId) return false;
        if (origin !== 'todos' && nc.origin !== origin) return false;
        if (severity !== 'todos' && nc.severity !== severity) return false;
        if (status !== 'todos' && nc.status !== status) return false;
        if (!term) return true;
        return (
          nc.code.toLowerCase().includes(term) ||
          nc.title.toLowerCase().includes(term) ||
          nc.location.toLowerCase().includes(term)
        );
      })
      .sort((a, b) => {
        const late = Number(isNcLate(b, this.now)) - Number(isNcLate(a, this.now));
        if (late !== 0) return late;
        const sev = severityRank(a.severity) - severityRank(b.severity);
        if (sev !== 0) return sev;
        return a.openedAt < b.openedAt ? 1 : -1;
      });
  });

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.rows().length / PAGE_SIZE)));
  protected readonly safePage = computed(() => Math.min(this.page(), this.totalPages()));
  protected readonly paged = computed(() => {
    const p = this.safePage();
    return this.rows().slice((p - 1) * PAGE_SIZE, p * PAGE_SIZE);
  });

  protected onSearch(value: string) {
    this.filters.setSearch(value);
    this.page.set(1);
  }
  protected onProcess(value: string) {
    this.filters.setProcessId(value === 'todos' ? 'todos' : Number(value));
    this.page.set(1);
  }
  protected onOrigin(value: string) {
    this.filters.setOrigin(value as NcOrigin | 'todos');
    this.page.set(1);
  }
  protected onSeverity(value: string) {
    this.filters.setSeverity(value as any);
    this.page.set(1);
  }
  protected onStatus(value: string) {
    this.filters.setStatus(value as any);
    this.page.set(1);
  }
  protected clearFilters() {
    this.filters.clear();
    this.page.set(1);
  }

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }

  protected onSubmit(data: Parameters<QmsService['openNc']>[0]) {
    const nc = this.qms.openNc(data);
    this.ui.notifySuccess(this.transloco.translate('ncs.created', { code: nc.code }));
    this.page.set(1);
  }
}
