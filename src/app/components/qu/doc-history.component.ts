import { ChangeDetectionStrategy, Component, Input, computed } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '../ui/badge.component';
import { IconComponent } from '../ui/icon-base.component';
import { DocStatusPillComponent, ReviewStatePillComponent } from './status-pill.component';
import { docReviewDays, docReviewState, nextReviewAt, personById } from '../../core/data/query';
import { formatDate } from '../../lib/format';
import { activeLang } from '../../lib/lang';
import { usePlural } from '../../lib/i18n';
import type { ControlledDoc, Person, Process } from '../../core/data/types';

/**
 * Ficha do documento: versão vigente, quando a próxima revisão vence (conta de
 * `lastReviewAt + reviewEveryMonths`, nunca um campo gravado) e o histórico
 * das versões substituídas.
 */
@Component({
  selector: 'app-doc-history',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent, IconComponent, DocStatusPillComponent, ReviewStatePillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-5" *transloco="let t">
      <section>
        <div class="flex flex-wrap items-center gap-2">
          <app-doc-status-pill [status]="doc.status" />
          <app-badge color="gray" icon="tag">{{ t('docs.version', { version: doc.version }) }}</app-badge>
          @if (process) {
            <app-badge color="brand" [icon]="process.icon">{{ process.name }}</app-badge>
          }
        </div>
        <p class="mt-3 text-sm text-body">{{ doc.summary }}</p>
      </section>

      <section class="grid gap-3 sm:grid-cols-2">
        <div class="rounded-xl border border-themed px-3 py-2.5">
          <p class="text-xs text-muted">{{ t('docs.approvedAt') }}</p>
          <p class="mt-0.5 text-sm font-medium text-heading">
            {{ doc.approvedAt ? formatDate(doc.approvedAt) : t('docs.notApproved') }}
          </p>
          <p class="mt-0.5 text-xs text-muted">{{ approver()?.name ?? '—' }}</p>
        </div>
        <div class="rounded-xl border border-themed px-3 py-2.5">
          <p class="text-xs text-muted">{{ t('docs.lastReview') }}</p>
          <p class="mt-0.5 text-sm font-medium text-heading">{{ formatDate(doc.lastReviewAt) }}</p>
          <p class="mt-0.5 text-xs text-muted">{{ t(pl('docs.every', doc.reviewEveryMonths), { count: doc.reviewEveryMonths }) }}</p>
        </div>
      </section>

      <section
        [class]="
          'rounded-xl border p-4 ' +
          (state() === 'vencido'
            ? 'border-error-200 bg-error-50/70 dark:border-error-500/30 dark:bg-error-500/10'
            : state() === 'a-vencer'
              ? 'border-warning-200 bg-warning-50/70 dark:border-warning-500/30 dark:bg-warning-500/10'
              : 'border-themed')
        "
      >
        <div class="flex items-start gap-3">
          <app-icon
            [name]="state() === 'vencido' ? 'alert-triangle' : state() === 'a-vencer' ? 'clock' : 'check-circle'"
            [size]="18"
            [class]="
              'mt-0.5 shrink-0 ' +
              (state() === 'vencido' ? 'text-error-500' : state() === 'a-vencer' ? 'text-warning-600' : 'text-success-600')
            "
          />
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-sm font-medium text-heading">{{ t('docs.nextReview') }}</p>
              <app-review-state-pill [state]="state()" />
            </div>
            <p class="mt-1 text-sm text-body">{{ formatDate(nextReviewAt(doc)) }}</p>
            @if (doc.status === 'vigente') {
              <p class="mt-0.5 text-xs text-muted">
                {{ left() < 0 ? t(pl('docs.overdueBy', -left()), { count: -left() }) : t(pl('docs.dueIn', left()), { count: left() }) }}
              </p>
            }
          </div>
        </div>
      </section>

      <section>
        <h4 class="text-sm font-semibold text-heading">{{ t('docs.history') }}</h4>
        @if (doc.history.length === 0) {
          <p class="mt-2 rounded-xl border border-dashed border-themed px-3 py-4 text-sm text-muted">
            {{ t('docs.noHistory') }}
          </p>
        } @else {
          <ol class="mt-3 space-y-3">
            @for (entry of doc.history; track entry.version + $index) {
              <li class="flex gap-3">
                <span class="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400">
                  <app-icon name="archive" [size]="15" />
                </span>
                <div class="min-w-0 flex-1 rounded-xl border border-themed px-3 py-2.5">
                  <div class="flex flex-wrap items-center gap-2">
                    <span class="text-sm font-semibold text-heading">{{ t('docs.version', { version: entry.version }) }}</span>
                    <app-badge color="error" variant="soft">{{ t('docStatuses.obsoleto') }}</app-badge>
                    <span class="text-xs text-muted">{{ formatDate(entry.at) }}</span>
                  </div>
                  <p class="mt-1 text-xs text-muted">{{ entry.note }}</p>
                </div>
              </li>
            }
          </ol>
        }
      </section>
    </div>
  `,
})
export class DocHistoryComponent {
  private lang = activeLang();
  protected pl = usePlural();

  @Input({ required: true }) doc!: ControlledDoc;
  @Input() people: Person[] = [];
  @Input() process?: Process;
  @Input({ required: true }) now!: Date;

  protected readonly nextReviewAt = nextReviewAt;

  protected readonly approver = computed(() => personById(this.people, this.doc.approverId));
  protected readonly state = computed(() => docReviewState(this.doc, this.now));
  protected readonly left = computed(() => docReviewDays(this.doc, this.now));

  protected formatDate(iso: string) {
    return formatDate(iso, this.lang());
  }
}
