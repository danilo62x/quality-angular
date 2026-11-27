import { Injectable, computed, effect, signal } from '@angular/core';
import type { NcOrigin, NcSeverity, NcStatus } from '../data/types';

export type ProcessFilter = number | 'todos';
export type OriginFilter = NcOrigin | 'todos';
export type SeverityFilter = NcSeverity | 'todos';
export type StatusFilter = NcStatus | 'todos';

/** Janela de análise usada no painel e nos indicadores. */
export type PeriodKey = '3m' | '6m' | '12m';

export const PERIOD_KEYS: PeriodKey[] = ['3m', '6m', '12m'];

export const PERIOD_MONTHS: Record<PeriodKey, number> = { '3m': 3, '6m': 6, '12m': 12 };

const STORAGE_KEY = 'qu-filters';

interface Persisted {
  processId: ProcessFilter;
  origin: OriginFilter;
  severity: SeverityFilter;
  status: StatusFilter;
  period: PeriodKey;
}

const EMPTY: Omit<Persisted, 'period'> = {
  processId: 'todos',
  origin: 'todos',
  severity: 'todos',
  status: 'todos',
};

function load(): Persisted {
  const fallback: Persisted = { ...EMPTY, period: '12m' };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Persisted> } & Partial<Persisted>;
      const s = parsed.state ?? parsed;
      return { ...fallback, ...s };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class FiltersService {
  private initial = load();

  /** Busca por código, título ou local da NC. */
  readonly search = signal('');
  readonly processId = signal<ProcessFilter>(this.initial.processId);
  readonly origin = signal<OriginFilter>(this.initial.origin);
  readonly severity = signal<SeverityFilter>(this.initial.severity);
  readonly status = signal<StatusFilter>(this.initial.status);
  readonly period = signal<PeriodKey>(this.initial.period);

  /** Quantos filtros da listagem estão ativos (o período não conta). */
  readonly activeCount = computed(
    () =>
      [
        this.search() !== '',
        this.processId() !== 'todos',
        this.origin() !== 'todos',
        this.severity() !== 'todos',
        this.status() !== 'todos',
      ].filter(Boolean).length
  );

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            processId: this.processId(),
            origin: this.origin(),
            severity: this.severity(),
            status: this.status(),
            period: this.period(),
          })
        );
      } catch {}
    });
  }

  setSearch(value: string) {
    this.search.set(value);
  }
  setProcessId(value: ProcessFilter) {
    this.processId.set(value);
  }
  setOrigin(value: OriginFilter) {
    this.origin.set(value);
  }
  setSeverity(value: SeverityFilter) {
    this.severity.set(value);
  }
  setStatus(value: StatusFilter) {
    this.status.set(value);
  }
  setPeriod(value: PeriodKey) {
    this.period.set(value);
  }
  clear() {
    this.search.set('');
    this.processId.set('todos');
    this.origin.set('todos');
    this.severity.set('todos');
    this.status.set('todos');
  }
}
