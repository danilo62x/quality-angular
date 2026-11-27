// ===== Conforme — Qualidade & ISO 9001: domínio =====

/** De onde veio a não conformidade. `publico` é o formulário aberto do site. */
export type NcOrigin = 'auditoria' | 'cliente' | 'processo' | 'fornecedor' | 'publico'

export type NcSeverity = 'baixa' | 'media' | 'alta' | 'critica'

/**
 * Situação da NC. **Nunca é escolhida à mão**: sai de `deriveNcStatus()` a
 * partir do que já foi preenchido (causa, ações, verificação de eficácia).
 */
export type NcStatus = 'aberta' | 'em-analise' | 'em-acao' | 'aguardando-eficacia' | 'encerrada'

export type ActionKind = 'corretiva' | 'preventiva' | 'contencao'

export type DocStatus = 'rascunho' | 'em-aprovacao' | 'vigente' | 'obsoleto'

/** Espinha de peixe (Ishikawa): os 6 M. */
export type CauseCategory = 'metodo' | 'maquina' | 'mao-de-obra' | 'material' | 'medida' | 'meio-ambiente'

/**
 * Resposta de um item do checklist. `pendente` é o item ainda não respondido —
 * uma auditoria planejada nasce com o checklist inteiro pendente e só pode ser
 * encerrada quando não sobra nenhum.
 */
export type AuditResult = 'pendente' | 'conforme' | 'nao-conforme' | 'observacao' | 'na'

/** Se o indicador melhora subindo ou descendo. Muda a comparação com a meta. */
export type IndicatorDirection = 'maior-melhor' | 'menor-melhor'

export interface Role {
  id: number
  name: string
}

export interface PersonTraining {
  trainingId: number
  /** Data da última realização. */
  doneAt: string
}

export interface Person {
  id: number
  name: string
  avatar: string
  roleId: number
  email: string
  trainings: PersonTraining[]
}

export interface Process {
  id: number
  slug: string
  name: string
  /** Dono do processo (id de `Person`). */
  ownerId: number
  color: string
  /** Nome de um ícone do `IconBase`. */
  icon: string
  description: string
}

export interface Action {
  id: number
  kind: ActionKind
  what: string
  ownerId: number
  dueAt: string
  /** `null` enquanto a ação não foi concluída. */
  doneAt: string | null
  evidence: string
}

export interface Effectiveness {
  checkedAt: string
  ok: boolean
  note: string
}

export interface Nc {
  id: number
  code: string
  title: string
  description: string
  processId: number
  origin: NcOrigin
  severity: NcSeverity
  /** Espelho de `deriveNcStatus()` — a store regrava a cada alteração. */
  status: NcStatus
  openedAt: string
  dueAt: string
  /** Quem registrou. `null` quando o reporte público veio anônimo. */
  openedById: number | null
  anonymous: boolean
  /** Onde aconteceu (setor, célula, máquina). */
  location: string
  /** Evidência objetiva do registro (relatório, foto, lote). */
  evidence: string
  /** Cinco porquês, em ordem. Posição vazia = ainda não respondido. */
  whys: string[]
  causeCategory: CauseCategory | null
  actions: Action[]
  effectiveness: Effectiveness | null
  /** Auditoria que originou a NC — o caminho de volta do achado. */
  auditId: number | null
}

export interface AuditItem {
  id: number
  /** Requisito da norma, ex.: `8.5.1`. */
  requirement: string
  question: string
  result: AuditResult
  note: string
  /** NC gerada por este item quando o resultado é `nao-conforme`. */
  ncId: number | null
}

export interface Audit {
  id: number
  code: string
  standard: string
  scope: string
  processIds: number[]
  auditorId: number
  plannedFor: string
  /** `null` enquanto a auditoria não foi realizada. */
  doneAt: string | null
  items: AuditItem[]
}

export interface DocHistoryEntry {
  version: string
  at: string
  note: string
}

export interface ControlledDoc {
  id: number
  code: string
  title: string
  processId: number
  version: string
  status: DocStatus
  approvedAt: string | null
  approverId: number
  /** Periodicidade da revisão, em meses. */
  reviewEveryMonths: number
  lastReviewAt: string
  summary: string
  /** Versões substituídas, da mais recente para a mais antiga. */
  history: DocHistoryEntry[]
}

export interface SeriesPoint {
  /** `AAAA-MM`. */
  month: string
  value: number
}

export interface Indicator {
  id: number
  name: string
  processId: number
  unit: string
  goal: number
  direction: IndicatorDirection
  series: SeriesPoint[]
}

export interface Training {
  id: number
  name: string
  /** Validade em meses a partir da realização. */
  validMonths: number
  /** Cargos que precisam deste treinamento. */
  roleIds: number[]
}

// ---- Site público --------------------------------------------------------

export interface ExternalAudit {
  at: string
  kind: 'certificacao' | 'manutencao' | 'recertificacao'
  body: string
  findings: number
  result: 'recomendado' | 'recomendado-com-ressalva'
}

export interface Certification {
  id: number
  standard: string
  title: string
  scope: string
  body: string
  certificate: string
  issuedAt: string
  validUntil: string
  history: ExternalAudit[]
}

export interface Standard {
  id: number
  code: string
  name: string
  /** Requisitos usados no checklist de auditoria. */
  clauses: { code: string; title: string }[]
}

export interface Organization {
  name: string
  cnpj: string
  site: string
  unit: string
  scope: string
  policyVersion: string
  policyApprovedAt: string
  qualityLeadId: number
}
