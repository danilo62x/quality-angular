import type {
  Action,
  Audit,
  AuditItem,
  ControlledDoc,
  Indicator,
  IndicatorDirection,
  Nc,
  NcSeverity,
  NcStatus,
  Person,
  Process,
  Role,
  Training,
} from './types'

// Este arquivo é o único lugar onde as regras do SGQ moram. Nada aqui lê a
// store nem o mock: são funções puras sobre os dados, para que a mesma conta
// valha na tela, no gráfico e no KPI.

const DAY = 86_400_000

// ---- Lookups -------------------------------------------------------------

export function processById(list: Process[], id: number): Process | undefined {
  return list.find((p) => p.id === id)
}

export function processBySlug(list: Process[], slug: string): Process | undefined {
  return list.find((p) => p.slug === slug)
}

export function personById(list: Person[], id: number | null): Person | undefined {
  if (id === null) return undefined
  return list.find((p) => p.id === id)
}

export function roleById(list: Role[], id: number): Role | undefined {
  return list.find((r) => r.id === id)
}

export function trainingById(list: Training[], id: number): Training | undefined {
  return list.find((t) => t.id === id)
}

export function ncById(list: Nc[], id: number): Nc | undefined {
  return list.find((n) => n.id === id)
}

/** Aceita o id numérico ou o código (`NC-2026-013`) que aparece na URL. */
export function ncByRef(list: Nc[], ref: string): Nc | undefined {
  const asNumber = Number(ref)
  if (!Number.isNaN(asNumber)) {
    const byId = list.find((n) => n.id === asNumber)
    if (byId) return byId
  }
  const wanted = ref.toLowerCase()
  return list.find((n) => n.code.toLowerCase() === wanted)
}

export function auditById(list: Audit[], id: number | null): Audit | undefined {
  if (id === null) return undefined
  return list.find((a) => a.id === id)
}

export function docById(list: ControlledDoc[], id: number): ControlledDoc | undefined {
  return list.find((d) => d.id === id)
}

export function indicatorById(list: Indicator[], id: number): Indicator | undefined {
  return list.find((i) => i.id === id)
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// ---- Datas ---------------------------------------------------------------
// Toda função que precisa de "hoje" recebe a âncora por parâmetro. Quem
// desenha uma tela inteira resolve `new Date()` UMA vez e passa adiante — dois
// `new Date()` no meio do mesmo render fazem o número piscar na virada do dia.

/** Dias inteiros até a data (negativo = já passou). */
export function daysUntil(iso: string, now: Date = new Date()): number {
  const target = new Date(iso)
  target.setHours(0, 0, 0, 0)
  const today = new Date(now)
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / DAY)
}

/** Sobe N meses respeitando fim de mês (31/01 + 1 mês = 28/02, não 03/03). */
export function addMonths(iso: string, months: number): string {
  const d = new Date(iso)
  const day = d.getDate()
  d.setMonth(d.getMonth() + months)
  if (d.getDate() < day) d.setDate(0)
  return d.toISOString()
}

/** `AAAA-MM` de uma data. */
export function monthKeyOf(iso: string): string {
  const d = new Date(iso)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
}

const LOCALE: Record<string, string> = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' }

/** Rótulo curto do mês a partir da chave `AAAA-MM`. */
export function formatMonthLabel(monthKey: string, lang = 'pt-BR'): string {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, (month || 1) - 1, 1)
  return new Intl.DateTimeFormat(LOCALE[lang] ?? 'pt-BR', { month: 'short' }).format(date)
}

export function formatMonthLong(monthKey: string, lang = 'pt-BR'): string {
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(year, (month || 1) - 1, 1)
  return new Intl.DateTimeFormat(LOCALE[lang] ?? 'pt-BR', { month: 'long', year: 'numeric' }).format(date)
}

// ---- Não conformidade: o status é derivado --------------------------------
// A NC nunca tem um seletor de status. O que existe é o preenchimento: sem
// causa ela está em análise; com plano de ação em aberto está em ação; com o
// plano concluído está aguardando a verificação de eficácia; verificada e
// comprovada, encerrada. Eficácia reprovada devolve a NC para o plano.

export const NC_FLOW: NcStatus[] = ['aberta', 'em-analise', 'em-acao', 'aguardando-eficacia', 'encerrada']

export function ncStep(status: NcStatus): number {
  return Math.max(0, NC_FLOW.indexOf(status))
}

export function filledWhys(nc: Pick<Nc, 'whys'>): string[] {
  return nc.whys.filter((w) => w.trim() !== '')
}

/** Há análise de causa quando existe ao menos um porquê ou a categoria escolhida. */
export function hasCause(nc: Pick<Nc, 'whys' | 'causeCategory'>): boolean {
  return nc.causeCategory !== null || filledWhys(nc).length > 0
}

/** A causa está fechada quando os cinco porquês e a categoria estão preenchidos. */
export function causeComplete(nc: Pick<Nc, 'whys' | 'causeCategory'>): boolean {
  return nc.causeCategory !== null && filledWhys(nc).length === 5
}

export function allActionsDone(nc: Pick<Nc, 'actions'>): boolean {
  return nc.actions.length > 0 && nc.actions.every((a) => a.doneAt !== null)
}

export function openActions(nc: Pick<Nc, 'actions'>): Action[] {
  return nc.actions.filter((a) => a.doneAt === null)
}

/**
 * Situação da NC a partir do que já foi preenchido. Esta função é a fonte:
 * o campo `status` do registro é só um espelho que a store regrava.
 */
export function deriveNcStatus(nc: Pick<Nc, 'whys' | 'causeCategory' | 'actions' | 'effectiveness'>): NcStatus {
  if (nc.effectiveness !== null && nc.effectiveness.ok) return 'encerrada'
  if (nc.actions.length > 0) {
    if (!allActionsDone(nc)) return 'em-acao'
    // Plano concluído: aguarda verificação. Eficácia reprovada volta ao plano.
    return nc.effectiveness !== null ? 'em-acao' : 'aguardando-eficacia'
  }
  if (hasCause(nc)) return 'em-analise'
  return 'aberta'
}

/** O que falta para a NC sair da etapa atual — o texto vem da tradução. */
export type NcNeed =
  | { key: 'cause' }
  | { key: 'actions' }
  | { key: 'finishActions'; count: number }
  | { key: 'effectiveness' }
  | { key: 'reopened' }
  | { key: 'done' }

export function ncNeed(nc: Pick<Nc, 'whys' | 'causeCategory' | 'actions' | 'effectiveness'>): NcNeed {
  const status = deriveNcStatus(nc)
  if (status === 'encerrada') return { key: 'done' }
  if (status === 'aguardando-eficacia') return { key: 'effectiveness' }
  if (status === 'em-acao') {
    if (nc.effectiveness !== null && !nc.effectiveness.ok) return { key: 'reopened' }
    return { key: 'finishActions', count: openActions(nc).length }
  }
  if (status === 'em-analise') return nc.actions.length === 0 ? { key: 'actions' } : { key: 'cause' }
  return { key: 'cause' }
}

// ---- Cinco porquês --------------------------------------------------------

/**
 * O campo seguinte só abre quando o anterior está respondido. O primeiro está
 * sempre aberto; do segundo em diante depende do de cima.
 */
export function whyEnabled(whys: string[], index: number): boolean {
  if (index === 0) return true
  return (whys[index - 1] ?? '').trim() !== ''
}

/** Índice do próximo porquê a responder; `-1` quando os cinco estão prontos. */
export function nextWhyIndex(whys: string[]): number {
  for (let i = 0; i < 5; i++) {
    if ((whys[i] ?? '').trim() === '') return i
  }
  return -1
}

// ---- Ações ---------------------------------------------------------------

/** Ação atrasada: prazo no passado e ainda sem conclusão. */
export function isActionLate(action: Action, now: Date = new Date()): boolean {
  return action.doneAt === null && daysUntil(action.dueAt, now) < 0
}

/** Quantos dias a ação está atrasada (0 quando está no prazo). */
export function actionLateDays(action: Action, now: Date = new Date()): number {
  if (!isActionLate(action, now)) return 0
  return -daysUntil(action.dueAt, now)
}

export function lateActions(nc: Pick<Nc, 'actions'>, now: Date = new Date()): Action[] {
  return nc.actions.filter((a) => isActionLate(a, now))
}

export interface ActionRow {
  nc: Nc
  action: Action
  /** Dias até o prazo — negativo quando já passou. */
  daysLeft: number
  late: boolean
}

/** Todas as ações em aberto do sistema, da mais atrasada para a mais folgada. */
export function pendingActions(ncs: Nc[], now: Date = new Date()): ActionRow[] {
  const rows: ActionRow[] = []
  for (const nc of ncs) {
    for (const action of nc.actions) {
      if (action.doneAt !== null) continue
      const daysLeft = daysUntil(action.dueAt, now)
      rows.push({ nc, action, daysLeft, late: daysLeft < 0 })
    }
  }
  return rows.sort((a, b) => a.daysLeft - b.daysLeft)
}

export function lateActionCount(ncs: Nc[], now: Date = new Date()): number {
  return pendingActions(ncs, now).filter((r) => r.late).length
}

// ---- Eficácia ------------------------------------------------------------
// A verificação de eficácia só existe depois que o plano inteiro fechou. Antes
// disso a tela não mostra um botão desabilitado sem explicação: ela diz o que
// falta.

/** Prazo sugerido para a verificação: 30 dias depois da última ação concluída. */
export const EFFECTIVENESS_WAIT_DAYS = 30

export type EffectivenessCheck =
  | { can: true; suggestedFrom: string; ripe: boolean }
  | { can: false; reason: 'noActions' }
  | { can: false; reason: 'openActions'; pending: number; late: number }

export function lastActionDoneAt(nc: Pick<Nc, 'actions'>): string | null {
  const done = nc.actions.map((a) => a.doneAt).filter((d): d is string => d !== null)
  if (done.length === 0) return null
  return done.sort()[done.length - 1]
}

/**
 * Pode verificar a eficácia? Só com plano de ação existente e inteiramente
 * concluído. `ripe` diz se já passou o intervalo recomendado de observação.
 */
export function effectivenessCheck(nc: Pick<Nc, 'actions'>, now: Date = new Date()): EffectivenessCheck {
  if (nc.actions.length === 0) return { can: false, reason: 'noActions' }
  const pending = openActions(nc)
  if (pending.length > 0) {
    return {
      can: false,
      reason: 'openActions',
      pending: pending.length,
      late: pending.filter((a) => isActionLate(a, now)).length,
    }
  }
  const last = lastActionDoneAt(nc) as string
  const suggestedFrom = addMonths(last, 1)
  return { can: true, suggestedFrom, ripe: daysUntil(suggestedFrom, now) <= 0 }
}

// ---- Recortes de NC ------------------------------------------------------

export function isNcOpen(nc: Pick<Nc, 'status'>): boolean {
  return nc.status !== 'encerrada'
}

export function openNcs(ncs: Nc[]): Nc[] {
  return ncs.filter(isNcOpen)
}

/** NC vencida: prazo de tratamento no passado e ainda não encerrada. */
export function isNcLate(nc: Nc, now: Date = new Date()): boolean {
  return isNcOpen(nc) && daysUntil(nc.dueAt, now) < 0
}

export const SEVERITY_ORDER: NcSeverity[] = ['critica', 'alta', 'media', 'baixa']

export function severityRank(severity: NcSeverity): number {
  return SEVERITY_ORDER.indexOf(severity)
}

export function ncsOfProcess(ncs: Nc[], processId: number): Nc[] {
  return ncs.filter((n) => n.processId === processId)
}

export function ncsOfAudit(ncs: Nc[], auditId: number): Nc[] {
  return ncs.filter((n) => n.auditId === auditId)
}

export function countByStatus(ncs: Nc[]): Record<NcStatus, number> {
  const out = { aberta: 0, 'em-analise': 0, 'em-acao': 0, 'aguardando-eficacia': 0, encerrada: 0 } as Record<
    NcStatus,
    number
  >
  for (const nc of ncs) out[nc.status] += 1
  return out
}

export function countBySeverity(ncs: Nc[]): Record<NcSeverity, number> {
  const out = { baixa: 0, media: 0, alta: 0, critica: 0 } as Record<NcSeverity, number>
  for (const nc of ncs) out[nc.severity] += 1
  return out
}

export interface ProcessCount {
  processId: number
  open: number
  total: number
}

/** NCs por processo — a barra do painel. */
export function ncsByProcess(ncs: Nc[], processes: Process[]): ProcessCount[] {
  return processes
    .map((p) => ({
      processId: p.id,
      open: ncs.filter((n) => n.processId === p.id && isNcOpen(n)).length,
      total: ncs.filter((n) => n.processId === p.id).length,
    }))
    .sort((a, b) => b.open - a.open || b.total - a.total)
}

/** Autor do registro. `null` quando o reporte veio anônimo — a tela não inventa. */
export function ncAuthor(nc: Nc, people: Person[]): Person | null {
  if (nc.anonymous) return null
  return personById(people, nc.openedById) ?? null
}

/** Dias corridos de tratamento — encerra na verificação de eficácia. */
export function ncAgeDays(nc: Nc, now: Date = new Date()): number {
  const end = nc.effectiveness ? new Date(nc.effectiveness.checkedAt) : now
  return Math.max(0, Math.round((end.getTime() - new Date(nc.openedAt).getTime()) / DAY))
}

// ---- Documentos controlados ----------------------------------------------
// A próxima revisão não é um campo: é `lastReviewAt + reviewEveryMonths`.

export type DocReviewState = 'em-dia' | 'a-vencer' | 'vencido' | 'na'

/** Dias de antecedência em que o documento entra na lista de "a revisar". */
export const REVIEW_WARN_DAYS = 60

export function nextReviewAt(doc: Pick<ControlledDoc, 'lastReviewAt' | 'reviewEveryMonths'>): string {
  return addMonths(doc.lastReviewAt, doc.reviewEveryMonths)
}

export function docReviewState(doc: ControlledDoc, now: Date = new Date()): DocReviewState {
  if (doc.status !== 'vigente') return 'na'
  const left = daysUntil(nextReviewAt(doc), now)
  if (left < 0) return 'vencido'
  if (left <= REVIEW_WARN_DAYS) return 'a-vencer'
  return 'em-dia'
}

export function docReviewDays(doc: ControlledDoc, now: Date = new Date()): number {
  return daysUntil(nextReviewAt(doc), now)
}

/** Documentos vigentes que já passaram (ou estão perto) da revisão. */
export function docsToReview(docs: ControlledDoc[], now: Date = new Date()): ControlledDoc[] {
  return docs
    .filter((d) => {
      const state = docReviewState(d, now)
      return state === 'vencido' || state === 'a-vencer'
    })
    .sort((a, b) => docReviewDays(a, now) - docReviewDays(b, now))
}

/** Próxima versão maior: `3.0` vira `4.0`, `0.3` vira `1.0`. */
export function bumpVersion(version: string): string {
  const major = Number.parseInt(version.split('.')[0] ?? '0', 10)
  return (Number.isNaN(major) ? 1 : major + 1) + '.0'
}

export function docsByStatus(docs: ControlledDoc[], status: ControlledDoc['status']): ControlledDoc[] {
  return docs.filter((d) => d.status === status)
}

// ---- Indicadores ---------------------------------------------------------
// Comparar sempre com `>=` está errado: refugo e prazo de tratamento melhoram
// caindo. `direction` decide de que lado da meta o indicador está bem.

export type IndicatorState = 'na-meta' | 'atencao' | 'fora'

/** Faixa de atenção: 10% da meta (ou 1 unidade quando a meta é zero). */
function tolerance(goal: number): number {
  return goal === 0 ? 1 : Math.abs(goal) * 0.1
}

export function indicatorStateOf(direction: IndicatorDirection, goal: number, value: number): IndicatorState {
  const tol = tolerance(goal)
  if (direction === 'maior-melhor') {
    if (value >= goal) return 'na-meta'
    return value >= goal - tol ? 'atencao' : 'fora'
  }
  if (value <= goal) return 'na-meta'
  return value <= goal + tol ? 'atencao' : 'fora'
}

export function lastValue(indicator: Indicator): number | null {
  const point = indicator.series[indicator.series.length - 1]
  return point ? point.value : null
}

export function indicatorState(indicator: Indicator): IndicatorState | null {
  const value = lastValue(indicator)
  if (value === null) return null
  return indicatorStateOf(indicator.direction, indicator.goal, value)
}

export interface IndicatorTrend {
  /** Diferença entre o mês atual e o de três meses atrás. */
  delta: number
  /** Variação percentual sobre o ponto de partida; `null` se a base é zero. */
  pct: number | null
  direction: 'sobe' | 'desce' | 'estavel'
  /**
   * A tendência ajuda ou atrapalha, considerando `direction` do indicador.
   * `null` quando não se moveu.
   */
  improving: boolean | null
  months: number
}

/** Tendência dos últimos três meses da série. */
export function indicatorTrend(indicator: Indicator): IndicatorTrend {
  const points = indicator.series.slice(-3)
  if (points.length < 2) {
    return { delta: 0, pct: null, direction: 'estavel', improving: null, months: points.length }
  }
  const first = points[0].value
  const last = points[points.length - 1].value
  const delta = last - first
  const flat = Math.abs(delta) < 1e-9
  const pct = first === 0 ? null : (delta / Math.abs(first)) * 100
  const direction: IndicatorTrend['direction'] = flat ? 'estavel' : delta > 0 ? 'sobe' : 'desce'
  const improving = flat ? null : indicator.direction === 'maior-melhor' ? delta > 0 : delta < 0
  return { delta, pct, direction, improving, months: points.length }
}

/** Quantos indicadores estão dentro da meta — o KPI do painel. */
export function onTargetCount(indicators: Indicator[]): number {
  return indicators.filter((i) => indicatorState(i) === 'na-meta').length
}

export function onTargetRatio(indicators: Indicator[]): number {
  if (indicators.length === 0) return 0
  return onTargetCount(indicators) / indicators.length
}

export function formatIndicatorValue(value: number, unit: string, lang = 'pt-BR'): string {
  const decimals = Number.isInteger(value) ? 0 : 1
  const text = new Intl.NumberFormat(LOCALE[lang] ?? 'pt-BR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)
  return unit === '%' ? text + '%' : text + ' ' + unit
}

// ---- Auditorias ----------------------------------------------------------

export type AuditState = 'planejada' | 'atrasada' | 'em-andamento' | 'realizada'

export function answeredItems(audit: Pick<Audit, 'items'>): AuditItem[] {
  return audit.items.filter((i) => i.result !== 'pendente')
}

/** Nenhum item pendente: a auditoria pode ser encerrada. */
export function auditComplete(audit: Pick<Audit, 'items'>): boolean {
  return audit.items.length > 0 && audit.items.every((i) => i.result !== 'pendente')
}

export function auditProgress(audit: Pick<Audit, 'items'>): number {
  if (audit.items.length === 0) return 0
  return answeredItems(audit).length / audit.items.length
}

export function auditState(audit: Audit, now: Date = new Date()): AuditState {
  if (audit.doneAt !== null) return 'realizada'
  if (answeredItems(audit).length > 0) return 'em-andamento'
  return daysUntil(audit.plannedFor, now) < 0 ? 'atrasada' : 'planejada'
}

export interface AuditTally {
  conforme: number
  naoConforme: number
  observacao: number
  na: number
  pendente: number
}

export function auditTally(audit: Pick<Audit, 'items'>): AuditTally {
  const out: AuditTally = { conforme: 0, naoConforme: 0, observacao: 0, na: 0, pendente: 0 }
  for (const item of audit.items) {
    if (item.result === 'conforme') out.conforme += 1
    else if (item.result === 'nao-conforme') out.naoConforme += 1
    else if (item.result === 'observacao') out.observacao += 1
    else if (item.result === 'na') out.na += 1
    else out.pendente += 1
  }
  return out
}

/** Auditorias realizadas dentro do mês corrente. */
export function auditsInMonth(audits: Audit[], now: Date = new Date()): Audit[] {
  const key = monthKeyOf(now.toISOString())
  return audits.filter((a) => a.doneAt !== null && monthKeyOf(a.doneAt) === key)
}

export function auditsPlannedAhead(audits: Audit[], now: Date = new Date()): Audit[] {
  return audits
    .filter((a) => a.doneAt === null)
    .sort((a, b) => daysUntil(a.plannedFor, now) - daysUntil(b.plannedFor, now))
}

// ---- Treinamentos --------------------------------------------------------
// Vencimento é `doneAt + validMonths`. "Pendente" é o treinamento exigido pelo
// cargo que a pessoa nunca fez — diferente de "vencido".

export type TrainingState = 'em-dia' | 'a-vencer' | 'vencido' | 'pendente'

/** Antecedência com que o treinamento entra em "a vencer". */
export const TRAINING_WARN_DAYS = 60

export interface TrainingCell {
  trainingId: number
  personId: number
  state: TrainingState
  doneAt: string | null
  expiresAt: string | null
  daysLeft: number | null
}

export function trainingExpiry(training: Training, doneAt: string): string {
  return addMonths(doneAt, training.validMonths)
}

export function personTraining(
  person: Person,
  training: Training,
  now: Date = new Date()
): TrainingCell {
  const record = person.trainings.find((t) => t.trainingId === training.id)
  if (!record) {
    return { trainingId: training.id, personId: person.id, state: 'pendente', doneAt: null, expiresAt: null, daysLeft: null }
  }
  const expiresAt = trainingExpiry(training, record.doneAt)
  const daysLeft = daysUntil(expiresAt, now)
  const state: TrainingState = daysLeft < 0 ? 'vencido' : daysLeft <= TRAINING_WARN_DAYS ? 'a-vencer' : 'em-dia'
  return { trainingId: training.id, personId: person.id, state, doneAt: record.doneAt, expiresAt, daysLeft }
}

export function trainingRequired(training: Training, roleId: number): boolean {
  return training.roleIds.includes(roleId)
}

export function requiredTrainings(trainings: Training[], roleId: number): Training[] {
  return trainings.filter((t) => trainingRequired(t, roleId))
}

export function peopleOfRole(people: Person[], roleId: number): Person[] {
  return people.filter((p) => p.roleId === roleId)
}

export interface MatrixCell {
  roleId: number
  trainingId: number
  required: boolean
  total: number
  emDia: number
  aVencer: number
  vencido: number
  pendente: number
}

/** Uma célula da matriz cargo × treinamento. */
export function matrixCell(
  people: Person[],
  training: Training,
  roleId: number,
  now: Date = new Date()
): MatrixCell {
  const cell: MatrixCell = {
    roleId,
    trainingId: training.id,
    required: trainingRequired(training, roleId),
    total: 0,
    emDia: 0,
    aVencer: 0,
    vencido: 0,
    pendente: 0,
  }
  if (!cell.required) return cell
  for (const person of peopleOfRole(people, roleId)) {
    cell.total += 1
    const state = personTraining(person, training, now).state
    if (state === 'em-dia') cell.emDia += 1
    else if (state === 'a-vencer') cell.aVencer += 1
    else if (state === 'vencido') cell.vencido += 1
    else cell.pendente += 1
  }
  return cell
}

/** Situação da célula inteira: o pior caso manda na cor. */
export function cellState(cell: MatrixCell): TrainingState | null {
  if (!cell.required || cell.total === 0) return null
  if (cell.vencido > 0) return 'vencido'
  if (cell.pendente > 0) return 'pendente'
  if (cell.aVencer > 0) return 'a-vencer'
  return 'em-dia'
}

export interface PersonTrainingRow {
  person: Person
  cells: TrainingCell[]
  vencido: number
  aVencer: number
  pendente: number
  emDia: number
}

/** Uma linha por pessoa, só com os treinamentos exigidos pelo cargo dela. */
export function personTrainingRows(
  people: Person[],
  trainings: Training[],
  now: Date = new Date()
): PersonTrainingRow[] {
  return people.map((person) => {
    const cells = requiredTrainings(trainings, person.roleId).map((t) => personTraining(person, t, now))
    return {
      person,
      cells,
      vencido: cells.filter((c) => c.state === 'vencido').length,
      aVencer: cells.filter((c) => c.state === 'a-vencer').length,
      pendente: cells.filter((c) => c.state === 'pendente').length,
      emDia: cells.filter((c) => c.state === 'em-dia').length,
    }
  })
}

export interface TrainingTally {
  emDia: number
  aVencer: number
  vencido: number
  pendente: number
  total: number
}

/** Números da matriz inteira — usados no cabeçalho da tela e no painel. */
export function trainingTally(people: Person[], trainings: Training[], now: Date = new Date()): TrainingTally {
  const out: TrainingTally = { emDia: 0, aVencer: 0, vencido: 0, pendente: 0, total: 0 }
  for (const row of personTrainingRows(people, trainings, now)) {
    out.emDia += row.emDia
    out.aVencer += row.aVencer
    out.vencido += row.vencido
    out.pendente += row.pendente
    out.total += row.cells.length
  }
  return out
}

/** Quantas pessoas têm ao menos um treinamento vencido. */
export function peopleWithExpired(people: Person[], trainings: Training[], now: Date = new Date()): Person[] {
  return personTrainingRows(people, trainings, now)
    .filter((r) => r.vencido > 0)
    .map((r) => r.person)
}
