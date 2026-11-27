import { ChangeDetectionStrategy, Component, Input, computed, signal } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '../ui/badge.component';
import { IconComponent } from '../ui/icon-base.component';
import { usePlural } from '../../lib/i18n';
import type { AuditState, DocReviewState, IndicatorState, TrainingState } from '../../core/data/query';
import type {
  ActionKind,
  AuditResult,
  CauseCategory,
  DocStatus,
  IndicatorDirection,
  NcOrigin,
  NcSeverity,
  NcStatus,
} from '../../core/data/types';

type Color = 'brand' | 'success' | 'warning' | 'error' | 'gray';

// ---- Não conformidade ------------------------------------------------------

const NC_STATUS_COLOR: Record<NcStatus, Color> = {
  aberta: 'error',
  'em-analise': 'warning',
  'em-acao': 'brand',
  'aguardando-eficacia': 'gray',
  encerrada: 'success',
};

export const NC_STATUS_ICON: Record<NcStatus, string> = {
  aberta: 'alert-circle',
  'em-analise': 'fishbone',
  'em-acao': 'clipboard-list',
  'aguardando-eficacia': 'clock',
  encerrada: 'check-circle',
};

@Component({
  selector: 'app-nc-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [icon]="icon()">{{ t('ncStatuses.' + status) }}</app-badge>
  `,
})
export class NcStatusPillComponent {
  @Input({ required: true }) set status(v: NcStatus) {
    this._status.set(v);
  }
  get status() {
    return this._status();
  }
  private _status = signal<NcStatus>('aberta');
  protected readonly color = computed(() => NC_STATUS_COLOR[this._status()]);
  protected readonly icon = computed(() => NC_STATUS_ICON[this._status()]);
}

const SEVERITY_COLOR: Record<NcSeverity, Color> = {
  baixa: 'gray',
  media: 'brand',
  alta: 'warning',
  critica: 'error',
};

@Component({
  selector: 'app-severity-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [dot]="true">{{ t('severities.' + severity) }}</app-badge>
  `,
})
export class SeverityPillComponent {
  @Input({ required: true }) set severity(v: NcSeverity) {
    this._severity.set(v);
  }
  get severity() {
    return this._severity();
  }
  private _severity = signal<NcSeverity>('media');
  protected readonly color = computed(() => SEVERITY_COLOR[this._severity()]);
}

export const ORIGIN_ICON: Record<NcOrigin, string> = {
  auditoria: 'clipboard-check',
  cliente: 'user',
  processo: 'factory',
  fornecedor: 'truck',
  publico: 'globe',
};

@Component({
  selector: 'app-origin-badge',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" color="gray" [icon]="icon()">{{ t('origins.' + origin) }}</app-badge>
  `,
})
export class OriginBadgeComponent {
  @Input({ required: true }) set origin(v: NcOrigin) {
    this._origin.set(v);
  }
  get origin() {
    return this._origin();
  }
  private _origin = signal<NcOrigin>('processo');
  protected readonly icon = computed(() => ORIGIN_ICON[this._origin()]);
}

const ACTION_KIND_COLOR: Record<ActionKind, Color> = {
  contencao: 'error',
  corretiva: 'brand',
  preventiva: 'success',
};

@Component({
  selector: 'app-action-kind-badge',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" variant="soft">{{ t('actionKinds.' + kind) }}</app-badge>
  `,
})
export class ActionKindBadgeComponent {
  @Input({ required: true }) set kind(v: ActionKind) {
    this._kind.set(v);
  }
  get kind() {
    return this._kind();
  }
  private _kind = signal<ActionKind>('corretiva');
  protected readonly color = computed(() => ACTION_KIND_COLOR[this._kind()]);
}

export const CAUSE_ICON: Record<CauseCategory, string> = {
  metodo: 'list',
  maquina: 'wrench',
  'mao-de-obra': 'users',
  material: 'package',
  medida: 'target',
  'meio-ambiente': 'globe',
};

@Component({
  selector: 'app-cause-badge',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" color="brand" [icon]="icon()">{{ t('causes.' + category) }}</app-badge>
  `,
})
export class CauseBadgeComponent {
  @Input({ required: true }) set category(v: CauseCategory) {
    this._category.set(v);
  }
  get category() {
    return this._category();
  }
  private _category = signal<CauseCategory>('metodo');
  protected readonly icon = computed(() => CAUSE_ICON[this._category()]);
}

/** Ação atrasada: o número de dias faz parte do aviso. */
@Component({
  selector: 'app-late-badge',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      *transloco="let t"
      class="inline-flex items-center gap-1.5 rounded-full bg-error-50 px-2.5 py-1 text-xs font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
    >
      <app-icon name="alert-triangle" [size]="12" [strokeWidth]="2.2" />
      {{ t(pl('actions.lateBy', days), { count: days }) }}
    </span>
  `,
})
export class LateBadgeComponent {
  @Input({ required: true }) days = 0;
  protected pl = usePlural();
}

// ---- Documentos -------------------------------------------------------------

const DOC_STATUS_COLOR: Record<DocStatus, Color> = {
  rascunho: 'gray',
  'em-aprovacao': 'warning',
  vigente: 'success',
  obsoleto: 'error',
};

const DOC_STATUS_ICON: Record<DocStatus, string> = {
  rascunho: 'edit',
  'em-aprovacao': 'clock',
  vigente: 'file-check',
  obsoleto: 'archive',
};

@Component({
  selector: 'app-doc-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [icon]="icon()">{{ t('docStatuses.' + status) }}</app-badge>
  `,
})
export class DocStatusPillComponent {
  @Input({ required: true }) set status(v: DocStatus) {
    this._status.set(v);
  }
  get status() {
    return this._status();
  }
  private _status = signal<DocStatus>('rascunho');
  protected readonly color = computed(() => DOC_STATUS_COLOR[this._status()]);
  protected readonly icon = computed(() => DOC_STATUS_ICON[this._status()]);
}

const REVIEW_COLOR: Record<DocReviewState, Color> = {
  'em-dia': 'success',
  'a-vencer': 'warning',
  vencido: 'error',
  na: 'gray',
};

@Component({
  selector: 'app-review-state-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (state === 'na') {
      <span class="text-xs text-muted">—</span>
    } @else {
      <app-badge *transloco="let t" [color]="color()" [dot]="true">{{ t('reviewStates.' + state) }}</app-badge>
    }
  `,
})
export class ReviewStatePillComponent {
  @Input({ required: true }) set state(v: DocReviewState) {
    this._state.set(v);
  }
  get state() {
    return this._state();
  }
  private _state = signal<DocReviewState>('em-dia');
  protected readonly color = computed(() => REVIEW_COLOR[this._state()]);
}

// ---- Auditoria ---------------------------------------------------------------

const RESULT_COLOR: Record<AuditResult, Color> = {
  pendente: 'gray',
  conforme: 'success',
  'nao-conforme': 'error',
  observacao: 'warning',
  na: 'gray',
};

export const RESULT_ICON: Record<AuditResult, string> = {
  pendente: 'clock',
  conforme: 'check',
  'nao-conforme': 'x-circle',
  observacao: 'eye',
  na: 'minus',
};

@Component({
  selector: 'app-result-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [icon]="icon()">{{ t('auditResults.' + result) }}</app-badge>
  `,
})
export class ResultPillComponent {
  @Input({ required: true }) set result(v: AuditResult) {
    this._result.set(v);
  }
  get result() {
    return this._result();
  }
  private _result = signal<AuditResult>('pendente');
  protected readonly color = computed(() => RESULT_COLOR[this._result()]);
  protected readonly icon = computed(() => RESULT_ICON[this._result()]);
}

const AUDIT_STATE_COLOR: Record<AuditState, Color> = {
  planejada: 'gray',
  atrasada: 'error',
  'em-andamento': 'brand',
  realizada: 'success',
};

@Component({
  selector: 'app-audit-state-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [dot]="true">{{ t('auditStates.' + state) }}</app-badge>
  `,
})
export class AuditStatePillComponent {
  @Input({ required: true }) set state(v: AuditState) {
    this._state.set(v);
  }
  get state() {
    return this._state();
  }
  private _state = signal<AuditState>('planejada');
  protected readonly color = computed(() => AUDIT_STATE_COLOR[this._state()]);
}

// ---- Indicadores --------------------------------------------------------------

const INDICATOR_COLOR: Record<IndicatorState, Color> = {
  'na-meta': 'success',
  atencao: 'warning',
  fora: 'error',
};

@Component({
  selector: 'app-indicator-state-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [dot]="true">{{ t('indicatorStates.' + state) }}</app-badge>
  `,
})
export class IndicatorStatePillComponent {
  @Input({ required: true }) set state(v: IndicatorState) {
    this._state.set(v);
  }
  get state() {
    return this._state();
  }
  private _state = signal<IndicatorState>('na-meta');
  protected readonly color = computed(() => INDICATOR_COLOR[this._state()]);
}

/** Deixa explícito de que lado da meta o indicador está bem. */
@Component({
  selector: 'app-direction-badge',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span
      *transloco="let t"
      class="inline-flex items-center gap-1.5 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 dark:bg-gray-800 dark:text-gray-300"
    >
      <app-icon [name]="direction === 'maior-melhor' ? 'trending-up' : 'trending-down'" [size]="12" [strokeWidth]="2.2" />
      {{ t('directions.' + direction) }}
    </span>
  `,
})
export class DirectionBadgeComponent {
  @Input({ required: true }) direction: IndicatorDirection = 'maior-melhor';
}

// ---- Treinamentos --------------------------------------------------------------

const TRAINING_COLOR: Record<TrainingState, Color> = {
  'em-dia': 'success',
  'a-vencer': 'warning',
  vencido: 'error',
  pendente: 'gray',
};

export const TRAINING_ICON: Record<TrainingState, string> = {
  'em-dia': 'check-circle',
  'a-vencer': 'clock',
  vencido: 'alert-triangle',
  pendente: 'minus',
};

@Component({
  selector: 'app-training-state-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge *transloco="let t" [color]="color()" [icon]="icon()">{{ t('trainingStates.' + state) }}</app-badge>
  `,
})
export class TrainingStatePillComponent {
  @Input({ required: true }) set state(v: TrainingState) {
    this._state.set(v);
  }
  get state() {
    return this._state();
  }
  private _state = signal<TrainingState>('em-dia');
  protected readonly color = computed(() => TRAINING_COLOR[this._state()]);
  protected readonly icon = computed(() => TRAINING_ICON[this._state()]);
}

/** Quadradinho da matriz cargo × treinamento. */
export const TRAINING_CELL_CLASS: Record<TrainingState, string> = {
  'em-dia': 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
  'a-vencer': 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
  vencido: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
  pendente: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300',
};
