import { Injectable, effect, signal } from '@angular/core';
import {
  AUDITS,
  CERTIFICATIONS,
  CONTROLLED_DOCS,
  INDICATORS,
  NCS,
  ORGANIZATION,
  PEOPLE,
  PROCESSES,
  ROLES,
  STANDARDS,
  TRAININGS,
  quImage,
} from '../data/mock';
import { bumpVersion, deriveNcStatus, monthKeyOf, openActions, slugify } from '../data/query';
import type {
  Action,
  ActionKind,
  Audit,
  AuditResult,
  Certification,
  ControlledDoc,
  Indicator,
  Nc,
  NcOrigin,
  NcSeverity,
  Organization,
  Person,
  Process,
  Role,
  Standard,
  Training,
} from '../data/types';

const STORAGE_KEY = 'qu-data';

const nextId = (rows: { id: number }[]) => (rows.length ? Math.max(...rows.map((r) => r.id)) + 1 : 1);

/**
 * Resultado de uma ação que pode ser recusada, com o motivo junto: a tela
 * precisa dizer *o que falta*, não só que não deu.
 */
export type QmsResult =
  | { ok: true }
  | { ok: false; reason: 'notFound' }
  | { ok: false; reason: 'noActions' }
  | { ok: false; reason: 'openActions'; pending: number }
  | { ok: false; reason: 'pendingItems'; pending: number }
  | { ok: false; reason: 'obsolete' };

/** O que mudou no mundo quando um item do checklist trocou de resultado. */
export interface AuditItemChange {
  /** NC aberta pelo item marcado como não conforme. */
  createdNcId: number | null;
  /** NC descartada porque o item deixou de ser não conforme e nada foi tratado. */
  removedNcId: number | null;
  /** NC que já tinha tratativa: fica no sistema, só perde o vínculo. */
  keptNcId: number | null;
}

export interface NewNcInput {
  title: string;
  description: string;
  processId: number;
  origin: NcOrigin;
  severity: NcSeverity;
  location: string;
  evidence: string;
  openedById: number | null;
  anonymous: boolean;
  /** Prazo de tratamento em dias a partir de hoje. */
  dueInDays?: number;
}

export interface NewActionInput {
  kind: ActionKind;
  what: string;
  ownerId: number;
  dueAt: string;
}

export interface NewDocInput {
  code: string;
  title: string;
  processId: number;
  reviewEveryMonths: number;
  summary: string;
  approverId: number;
}

export interface NewAuditInput {
  standard: string;
  scope: string;
  processIds: number[];
  auditorId: number;
  plannedFor: string;
  /** Requisitos escolhidos da norma — o checklist nasce todo pendente. */
  questions: { requirement: string; question: string }[];
}

export interface NewProcessInput {
  name: string;
  ownerId: number;
  color: string;
  icon: string;
  description: string;
}

function isoNow(): string {
  return new Date().toISOString();
}

function inDays(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString();
}

/** O status da NC nunca é escrito à mão: sai sempre da derivação. */
function refresh(nc: Nc): Nc {
  return { ...nc, status: deriveNcStatus(nc) };
}

function ncCode(list: Nc[]): string {
  const year = new Date().getFullYear();
  const seq = list.filter((n) => n.code.includes(String(year))).length + 1;
  return 'NC-' + year + '-' + String(seq).padStart(3, '0');
}

/** A NC gerada por auditoria só pode ser descartada enquanto ninguém a tratou. */
function isUntouched(nc: Nc): boolean {
  return (
    nc.actions.length === 0 &&
    nc.effectiveness === null &&
    nc.causeCategory === null &&
    nc.whys.every((w) => w.trim() === '')
  );
}

interface Snapshot {
  processes: Process[];
  people: Person[];
  roles: Role[];
  ncs: Nc[];
  audits: Audit[];
  docs: ControlledDoc[];
  indicators: Indicator[];
  trainings: Training[];
  standards: Standard[];
  certifications: Certification[];
  organization: Organization;
}

const seed = (): Snapshot => ({
  processes: PROCESSES.map((p) => ({ ...p })),
  people: PEOPLE.map((p) => ({ ...p, trainings: p.trainings.map((t) => ({ ...t })) })),
  roles: ROLES.map((r) => ({ ...r })),
  ncs: NCS.map((n) => ({ ...n, whys: [...n.whys], actions: n.actions.map((a) => ({ ...a })) })),
  audits: AUDITS.map((a) => ({ ...a, processIds: [...a.processIds], items: a.items.map((i) => ({ ...i })) })),
  docs: CONTROLLED_DOCS.map((d) => ({ ...d, history: d.history.map((h) => ({ ...h })) })),
  indicators: INDICATORS.map((i) => ({ ...i, series: i.series.map((s) => ({ ...s })) })),
  trainings: TRAININGS.map((t) => ({ ...t, roleIds: [...t.roleIds] })),
  standards: STANDARDS.map((s) => ({ ...s, clauses: s.clauses.map((c) => ({ ...c })) })),
  certifications: CERTIFICATIONS.map((c) => ({ ...c, history: c.history.map((h) => ({ ...h })) })),
  organization: { ...ORGANIZATION },
});

function loadPersisted(): Snapshot {
  const fallback = seed();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { state?: Partial<Snapshot> } & Partial<Snapshot>;
      const s = parsed.state ?? parsed;
      return { ...fallback, ...s };
    }
  } catch {}
  return fallback;
}

@Injectable({ providedIn: 'root' })
export class QmsService {
  private initial = loadPersisted();

  readonly processes = signal<Process[]>(this.initial.processes);
  readonly people = signal<Person[]>(this.initial.people);
  readonly roles = signal<Role[]>(this.initial.roles);
  readonly ncs = signal<Nc[]>(this.initial.ncs);
  readonly audits = signal<Audit[]>(this.initial.audits);
  readonly docs = signal<ControlledDoc[]>(this.initial.docs);
  readonly indicators = signal<Indicator[]>(this.initial.indicators);
  readonly trainings = signal<Training[]>(this.initial.trainings);
  readonly standards = signal<Standard[]>(this.initial.standards);
  readonly certifications = signal<Certification[]>(this.initial.certifications);
  readonly organization = signal<Organization>(this.initial.organization);

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({
            processes: this.processes(),
            people: this.people(),
            roles: this.roles(),
            ncs: this.ncs(),
            audits: this.audits(),
            docs: this.docs(),
            indicators: this.indicators(),
            trainings: this.trainings(),
            standards: this.standards(),
            certifications: this.certifications(),
            organization: this.organization(),
          })
        );
      } catch {}
    });
  }

  // ---- Não conformidades --------------------------------------------------

  openNc(data: NewNcInput): Nc {
    const ncs = this.ncs();
    const nc = refresh({
      id: nextId(ncs),
      code: ncCode(ncs),
      title: data.title,
      description: data.description,
      processId: data.processId,
      origin: data.origin,
      severity: data.severity,
      status: 'aberta',
      openedAt: isoNow(),
      dueAt: inDays(data.dueInDays ?? 30),
      openedById: data.anonymous ? null : data.openedById,
      anonymous: data.anonymous,
      location: data.location,
      evidence: data.evidence,
      whys: ['', '', '', '', ''],
      causeCategory: null,
      actions: [],
      effectiveness: null,
      auditId: null,
    });
    this.ncs.set([nc, ...ncs]);
    return nc;
  }

  updateNc(id: number, patch: Partial<Nc>) {
    this.ncs.update((list) => list.map((n) => (n.id === id ? refresh({ ...n, ...patch }) : n)));
  }

  removeNc(id: number) {
    this.ncs.update((list) => list.filter((n) => n.id !== id));
    // O item do checklist que gerou a NC perde o vínculo junto.
    this.audits.update((list) =>
      list.map((a) => ({ ...a, items: a.items.map((i) => (i.ncId === id ? { ...i, ncId: null } : i)) }))
    );
  }

  /** Grava um porquê; apagar um deles limpa os seguintes (a cadeia se rompe). */
  setWhy(ncId: number, index: number, text: string) {
    this.ncs.update((list) =>
      list.map((n) => {
        if (n.id !== ncId) return n;
        const whys = [...n.whys];
        whys[index] = text;
        // Apagar um porquê derruba os de baixo: a cadeia de causa se rompe.
        if (text.trim() === '') {
          for (let i = index + 1; i < whys.length; i++) whys[i] = '';
        }
        return refresh({ ...n, whys });
      })
    );
  }

  setCauseCategory(ncId: number, category: Nc['causeCategory']) {
    this.ncs.update((list) => list.map((n) => (n.id === ncId ? refresh({ ...n, causeCategory: category }) : n)));
  }

  addAction(ncId: number, data: NewActionInput): Action | null {
    const nc = this.ncs().find((n) => n.id === ncId);
    if (!nc) return null;
    const action: Action = {
      id: nextId(this.ncs().flatMap((n) => n.actions)),
      kind: data.kind,
      what: data.what,
      ownerId: data.ownerId,
      dueAt: data.dueAt,
      doneAt: null,
      evidence: '',
    };
    this.ncs.update((list) =>
      list.map((n) => (n.id === ncId ? refresh({ ...n, actions: [...n.actions, action] }) : n))
    );
    return action;
  }

  updateAction(ncId: number, actionId: number, patch: Partial<Action>) {
    this.ncs.update((list) =>
      list.map((n) =>
        n.id === ncId
          ? refresh({ ...n, actions: n.actions.map((a) => (a.id === actionId ? { ...a, ...patch } : a)) })
          : n
      )
    );
  }

  completeAction(ncId: number, actionId: number, evidence: string) {
    this.ncs.update((list) =>
      list.map((n) =>
        n.id === ncId
          ? refresh({
              ...n,
              actions: n.actions.map((a) =>
                a.id === actionId ? { ...a, doneAt: a.doneAt ?? isoNow(), evidence } : a
              ),
            })
          : n
      )
    );
  }

  reopenAction(ncId: number, actionId: number) {
    this.ncs.update((list) =>
      list.map((n) =>
        n.id === ncId
          ? refresh({
              ...n,
              actions: n.actions.map((a) => (a.id === actionId ? { ...a, doneAt: null } : a)),
              // Reabrir uma ação invalida a verificação que existia.
              effectiveness: null,
            })
          : n
      )
    );
  }

  removeAction(ncId: number, actionId: number) {
    this.ncs.update((list) =>
      list.map((n) => (n.id === ncId ? refresh({ ...n, actions: n.actions.filter((a) => a.id !== actionId) }) : n))
    );
  }

  /**
   * A eficácia só pode ser verificada depois que todas as ações fecharam — é
   * a regra que impede encerrar NC com plano pela metade.
   */
  verifyEffectiveness(ncId: number, ok: boolean, note: string): QmsResult {
    const nc = this.ncs().find((n) => n.id === ncId);
    if (!nc) return { ok: false, reason: 'notFound' };
    if (nc.actions.length === 0) return { ok: false, reason: 'noActions' };
    const pending = openActions(nc);
    if (pending.length > 0) return { ok: false, reason: 'openActions', pending: pending.length };
    this.ncs.update((list) =>
      list.map((n) => (n.id === ncId ? refresh({ ...n, effectiveness: { checkedAt: isoNow(), ok, note } }) : n))
    );
    return { ok: true };
  }

  clearEffectiveness(ncId: number) {
    this.ncs.update((list) => list.map((n) => (n.id === ncId ? refresh({ ...n, effectiveness: null }) : n)));
  }

  // ---- Auditorias ----------------------------------------------------------

  addAudit(data: NewAuditInput): Audit {
    const audits = this.audits();
    const year = new Date().getFullYear();
    const seq = audits.filter((a) => a.code.includes(String(year))).length + 1;
    let itemId = nextId(audits.flatMap((a) => a.items)) - 1;
    const audit: Audit = {
      id: nextId(audits),
      code: 'AI-' + year + '-' + String(seq).padStart(2, '0'),
      standard: data.standard,
      scope: data.scope,
      processIds: [...data.processIds],
      auditorId: data.auditorId,
      plannedFor: data.plannedFor,
      doneAt: null,
      items: data.questions.map((q) => ({
        id: ++itemId,
        requirement: q.requirement,
        question: q.question,
        result: 'pendente',
        note: '',
        ncId: null,
      })),
    };
    this.audits.set([audit, ...audits]);
    return audit;
  }

  /**
   * Item marcado como **não conforme abre uma NC vinculada**, e a NC guarda o
   * caminho de volta em `auditId`. Ao sair de não conforme, a NC gerada some
   * se ninguém a tratou; se já tem causa ou ação, ela permanece e só o
   * vínculo é desfeito.
   */
  setAuditItemResult(auditId: number, itemId: number, result: AuditResult, note: string): AuditItemChange {
    const change: AuditItemChange = { createdNcId: null, removedNcId: null, keptNcId: null };
    const audit = this.audits().find((a) => a.id === auditId);
    const item = audit?.items.find((i) => i.id === itemId);
    if (!audit || !item) return change;

    let ncs = this.ncs();
    let linkedNcId = item.ncId;

    if (result === 'nao-conforme' && item.ncId === null) {
      const processId = audit.processIds[0] ?? 1;
      const nc = refresh({
        id: nextId(ncs),
        code: ncCode(ncs),
        title: item.question.replace(/\?$/, ''),
        description:
          note.trim() || 'Achado registrado na auditoria ' + audit.code + ', requisito ' + item.requirement + '.',
        processId,
        origin: 'auditoria' as NcOrigin,
        severity: 'media' as NcSeverity,
        status: 'aberta' as Nc['status'],
        openedAt: isoNow(),
        dueAt: inDays(30),
        openedById: audit.auditorId,
        anonymous: false,
        location: audit.code + ' — requisito ' + item.requirement,
        evidence: note,
        whys: ['', '', '', '', ''],
        causeCategory: null,
        actions: [],
        effectiveness: null,
        auditId: audit.id,
      });
      ncs = [nc, ...ncs];
      linkedNcId = nc.id;
      change.createdNcId = nc.id;
    } else if (result !== 'nao-conforme' && item.ncId !== null) {
      const linked = ncs.find((n) => n.id === item.ncId);
      if (linked && isUntouched(linked)) {
        ncs = ncs.filter((n) => n.id !== linked.id);
        change.removedNcId = linked.id;
      } else if (linked) {
        ncs = ncs.map((n) => (n.id === linked.id ? refresh({ ...n, auditId: null }) : n));
        change.keptNcId = linked.id;
      }
      linkedNcId = null;
    }

    this.ncs.set(ncs);
    this.audits.update((list) =>
      list.map((a) =>
        a.id === auditId
          ? { ...a, items: a.items.map((i) => (i.id === itemId ? { ...i, result, note, ncId: linkedNcId } : i)) }
          : a
      )
    );
    return change;
  }

  /** A auditoria só encerra com o checklist inteiro respondido. */
  completeAudit(auditId: number): QmsResult {
    const audit = this.audits().find((a) => a.id === auditId);
    if (!audit) return { ok: false, reason: 'notFound' };
    const pending = audit.items.filter((i) => i.result === 'pendente').length;
    if (pending > 0) return { ok: false, reason: 'pendingItems', pending };
    this.audits.update((list) => list.map((a) => (a.id === auditId ? { ...a, doneAt: isoNow() } : a)));
    return { ok: true };
  }

  reopenAudit(auditId: number) {
    this.audits.update((list) => list.map((a) => (a.id === auditId ? { ...a, doneAt: null } : a)));
  }

  removeAudit(id: number) {
    this.audits.update((list) => list.filter((a) => a.id !== id));
    this.ncs.update((list) => list.map((n) => (n.auditId === id ? refresh({ ...n, auditId: null }) : n)));
  }

  // ---- Documentos controlados -----------------------------------------------

  addDoc(data: NewDocInput): ControlledDoc {
    const doc: ControlledDoc = {
      id: nextId(this.docs()),
      code: data.code.toUpperCase(),
      title: data.title,
      processId: data.processId,
      version: '0.1',
      status: 'rascunho',
      approvedAt: null,
      approverId: data.approverId,
      reviewEveryMonths: data.reviewEveryMonths,
      lastReviewAt: isoNow(),
      summary: data.summary,
      history: [],
    };
    this.docs.set([doc, ...this.docs()]);
    return doc;
  }

  submitDoc(id: number) {
    this.docs.update((list) => list.map((d) => (d.id === id ? { ...d, status: 'em-aprovacao' } : d)));
  }

  /**
   * Aprovar publica a versão seguinte: a anterior sai de circulação e vai
   * para o histórico marcada como substituída. Nada some.
   */
  approveDoc(id: number, approverId: number): QmsResult {
    const doc = this.docs().find((d) => d.id === id);
    if (!doc) return { ok: false, reason: 'notFound' };
    if (doc.status === 'obsoleto') return { ok: false, reason: 'obsolete' };
    const version = bumpVersion(doc.version);
    const now = isoNow();
    this.docs.update((list) =>
      list.map((d) =>
        d.id === id
          ? {
              ...d,
              version,
              status: 'vigente',
              approvedAt: now,
              approverId,
              lastReviewAt: now,
              history: [
                {
                  version: d.version,
                  at: d.approvedAt ?? d.lastReviewAt,
                  note: 'Obsoleta — substituída pela versão ' + version + '.',
                },
                ...d.history,
              ],
            }
          : d
      )
    );
    return { ok: true };
  }

  /** Revisão periódica sem alteração: reinicia a contagem, mantém a versão. */
  reviewDoc(id: number) {
    this.docs.update((list) => list.map((d) => (d.id === id ? { ...d, lastReviewAt: isoNow() } : d)));
  }

  obsoleteDoc(id: number) {
    this.docs.update((list) => list.map((d) => (d.id === id ? { ...d, status: 'obsoleto' } : d)));
  }

  removeDoc(id: number) {
    this.docs.update((list) => list.filter((d) => d.id !== id));
  }

  // ---- Indicadores -----------------------------------------------------------

  /** Lançar medição: o mês repetido substitui, e a série guarda 12 meses. */
  addMeasure(indicatorId: number, month: string, value: number) {
    this.indicators.update((list) =>
      list.map((i) => {
        if (i.id !== indicatorId) return i;
        const rest = i.series.filter((p) => p.month !== month);
        const series = [...rest, { month, value }].sort((a, b) => a.month.localeCompare(b.month)).slice(-12);
        return { ...i, series };
      })
    );
  }

  updateIndicator(id: number, patch: Partial<Indicator>) {
    this.indicators.update((list) => list.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }

  // ---- Treinamentos e pessoas -------------------------------------------------

  registerTraining(personId: number, trainingId: number, doneAt: string) {
    this.people.update((list) =>
      list.map((p) => {
        if (p.id !== personId) return p;
        const rest = p.trainings.filter((t) => t.trainingId !== trainingId);
        return { ...p, trainings: [...rest, { trainingId, doneAt }] };
      })
    );
  }

  addTraining(data: Omit<Training, 'id'>): Training {
    const training: Training = { id: nextId(this.trainings()), ...data, roleIds: [...data.roleIds] };
    this.trainings.set([...this.trainings(), training]);
    return training;
  }

  updateTraining(id: number, patch: Partial<Training>) {
    this.trainings.update((list) => list.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }

  removeTraining(id: number) {
    this.trainings.update((list) => list.filter((t) => t.id !== id));
    this.people.update((list) => list.map((p) => ({ ...p, trainings: p.trainings.filter((t) => t.trainingId !== id) })));
  }

  updatePerson(id: number, patch: Partial<Person>) {
    this.people.update((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  // ---- Configurações -----------------------------------------------------------

  addProcess(data: NewProcessInput): Process {
    const id = nextId(this.processes());
    const process: Process = {
      id,
      slug: slugify(data.name) || 'processo-' + id,
      name: data.name,
      ownerId: data.ownerId,
      color: data.color,
      icon: data.icon,
      description: data.description,
    };
    this.processes.set([...this.processes(), process]);
    return process;
  }

  updateProcess(id: number, patch: Partial<Process>) {
    this.processes.update((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  }

  removeProcess(id: number) {
    this.processes.update((list) => list.filter((p) => p.id !== id));
  }

  updateOrganization(patch: Partial<Organization>) {
    this.organization.update((o) => ({ ...o, ...patch }));
  }

  reset() {
    const fresh = seed();
    this.processes.set(fresh.processes);
    this.people.set(fresh.people);
    this.roles.set(fresh.roles);
    this.ncs.set(fresh.ncs);
    this.audits.set(fresh.audits);
    this.docs.set(fresh.docs);
    this.indicators.set(fresh.indicators);
    this.trainings.set(fresh.trainings);
    this.standards.set(fresh.standards);
    this.certifications.set(fresh.certifications);
    this.organization.set(fresh.organization);
  }
}

export { monthKeyOf, quImage };
