import { deriveNcStatus } from './query'
import type {
  Action,
  Audit,
  AuditItem,
  Certification,
  ControlledDoc,
  Indicator,
  Nc,
  Organization,
  Person,
  Process,
  Role,
  SeriesPoint,
  Standard,
  Training,
} from './types'

// ---- Imagens -------------------------------------------------------------
// Conjuntos Unsplash curados (IDs já verificados no monorepo). Nunca usar
// picsum.photos: a URL muda de foto a cada carregamento.

const IMG: Record<string, string[]> = {
  work: [
    '1497366216548-37526070297c',
    '1497366811353-6870744d04b2',
    '1542744173-8e7e53415bb0',
    '1568992687947-868a62a9f521',
    '1521737711867-e3b97375f902',
    '1504384308090-c894fdcc538d',
    '1560264280-88b68371db39',
    '1486312338219-ce68d2c6f44d',
    '1521791136064-7986c2920216',
    '1560472354-b33ff0c44a43',
    '1516321318423-f06f85e504b3',
    '1600880292203-757bb62b4baf',
  ],
  people: [
    '1500648767791-00dcc994a43e',
    '1494790108377-be9c29b29330',
    '1507003211169-0a1dd7228f2d',
    '1438761681033-6461ffad8d80',
    '1633332755192-727a05c4013d',
    '1573496359142-b8d87734a5a2',
  ],
}

function imgHash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return h
}

function imgCategory(seed: string): string {
  const s = seed.toLowerCase()
  if (/author|avatar|auditor|member|people|person|pessoa|profile|staff|team|user/.test(s)) return 'people'
  return 'work'
}

function unsplash(id: string, w: number, h: number): string {
  return 'https://images.unsplash.com/photo-' + id + '?w=' + w + '&h=' + h + '&fit=crop&q=70&auto=format'
}

/** URL determinística por seed — capas de processo/auditoria e avatares. */
export function quImage(seed: string, w = 960, h = 640): string {
  const ids = IMG[imgCategory(seed)]
  return unsplash(ids[imgHash('qu-' + seed) % ids.length], w, h)
}

const av = (seed: string) => unsplash(IMG.people[imgHash('qu-av-' + seed) % IMG.people.length], 160, 160)

// ---- Datas ---------------------------------------------------------------
// Tudo é relativo ao dia de hoje: ação atrasada, documento a revisar e
// treinamento vencido precisam continuar fazendo sentido em qualquer data.
// A âncora é resolvida UMA vez, na carga do módulo — nada aqui pode oscilar
// entre duas leituras da mesma tela.

const TODAY = new Date()
TODAY.setHours(9, 0, 0, 0)

function shiftDays(days: number): string {
  const d = new Date(TODAY)
  d.setDate(d.getDate() + days)
  return d.toISOString()
}

/** Data no passado, em dias. */
export function daysAgo(days: number): string {
  return shiftDays(-days)
}

/** Data no futuro, em dias. */
export function daysAhead(days: number): string {
  return shiftDays(days)
}

function shiftMonths(months: number): string {
  const d = new Date(TODAY)
  d.setMonth(d.getMonth() + months)
  return d.toISOString()
}

export function monthsAgo(months: number): string {
  return shiftMonths(-months)
}

export function monthsAhead(months: number): string {
  return shiftMonths(months)
}

/** Chave `AAAA-MM` de N meses atrás — usada nas séries dos indicadores. */
function monthKey(back: number): string {
  const d = new Date(TODAY.getFullYear(), TODAY.getMonth() - back, 1)
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
}

/** Série de 12 meses: o array vem do mais antigo para o mais recente. */
function series(values: number[]): SeriesPoint[] {
  return values.map((value, i) => ({ month: monthKey(values.length - 1 - i), value }))
}

export const CURRENT_YEAR = TODAY.getFullYear()

// ---- Cargos --------------------------------------------------------------

export const ROLES: Role[] = [
  { id: 1, name: 'Diretoria' },
  { id: 2, name: 'Coordenação da Qualidade' },
  { id: 3, name: 'Analista da Qualidade' },
  { id: 4, name: 'Engenharia de Processo' },
  { id: 5, name: 'Supervisão de Produção' },
  { id: 6, name: 'Operação de CNC' },
  { id: 7, name: 'Suprimentos e Logística' },
]

// ---- Pessoas -------------------------------------------------------------
// `[idDoTreinamento, mesesDesdeARealizacao]` — a validade é calculada, nunca
// gravada, então basta dizer quando cada um fez.

type TrainingSeed = [number, number]

interface PersonSeed {
  id: number
  name: string
  roleId: number
  email: string
  done: TrainingSeed[]
}

const PERSON_SEEDS: PersonSeed[] = [
  { id: 1, name: 'Helena Prado', roleId: 2, email: 'helena.prado', done: [[1, 8], [2, 6], [4, 5], [8, 10], [9, 14]] },
  { id: 2, name: 'Rogério Mattos', roleId: 1, email: 'rogerio.mattos', done: [[1, 20], [8, 9]] },
  { id: 3, name: 'Cláudia Bastos', roleId: 1, email: 'claudia.bastos', done: [[1, 30], [8, 26]] },
  { id: 4, name: 'Marcelo Vieira', roleId: 2, email: 'marcelo.vieira', done: [[1, 14], [2, 22], [4, 11], [8, 4], [9, 7]] },
  { id: 5, name: 'Tatiane Rocha', roleId: 3, email: 'tatiane.rocha', done: [[1, 6], [2, 4], [3, 9], [4, 3], [8, 2], [9, 5]] },
  { id: 6, name: 'Douglas Nery', roleId: 3, email: 'douglas.nery', done: [[1, 18], [2, 26], [3, 20], [4, 16], [8, 12], [9, 19]] },
  { id: 7, name: 'Priscila Amorim', roleId: 3, email: 'priscila.amorim', done: [[1, 3], [3, 5], [4, 2], [8, 1], [9, 4]] },
  { id: 8, name: 'Fernando Salles', roleId: 4, email: 'fernando.salles', done: [[1, 10], [3, 8], [4, 7], [5, 15], [6, 5], [8, 6], [9, 9]] },
  { id: 9, name: 'Bianca Teixeira', roleId: 4, email: 'bianca.teixeira', done: [[1, 5], [3, 26], [4, 4], [5, 12], [6, 14], [8, 3], [9, 6]] },
  { id: 10, name: 'Ricardo Peixoto', roleId: 4, email: 'ricardo.peixoto', done: [[1, 22], [3, 13], [4, 21], [5, 30], [6, 8], [8, 15], [9, 25]] },
  { id: 11, name: 'Sandra Lopes', roleId: 5, email: 'sandra.lopes', done: [[1, 7], [3, 6], [4, 5], [5, 18], [6, 4], [8, 8], [9, 10]] },
  { id: 12, name: 'Juliano Assis', roleId: 5, email: 'juliano.assis', done: [[1, 16], [3, 11], [4, 14], [5, 20], [6, 13], [8, 19], [9, 12]] },
  { id: 13, name: 'Vanessa Cordeiro', roleId: 5, email: 'vanessa.cordeiro', done: [[1, 4], [3, 3], [4, 2], [5, 9], [6, 2], [8, 5], [9, 3]] },
  { id: 14, name: 'Alexandre Pimenta', roleId: 5, email: 'alexandre.pimenta', done: [[1, 28], [3, 25], [4, 27], [5, 35], [6, 15], [8, 24], [9, 26]] },
  { id: 15, name: 'Wesley Duarte', roleId: 6, email: 'wesley.duarte', done: [[3, 7], [5, 10], [6, 6], [8, 9], [9, 11]] },
  { id: 16, name: 'Camila Andrade', roleId: 6, email: 'camila.andrade', done: [[3, 2], [5, 4], [6, 1], [8, 3], [9, 5]] },
  { id: 17, name: 'Everton Bispo', roleId: 6, email: 'everton.bispo', done: [[3, 19], [5, 22], [6, 14], [8, 20], [9, 23]] },
  { id: 18, name: 'Simone Faria', roleId: 6, email: 'simone.faria', done: [[3, 5], [5, 8], [6, 3], [8, 6], [9, 7]] },
  { id: 19, name: 'Otávio Brandão', roleId: 6, email: 'otavio.brandao', done: [[3, 26], [5, 40], [6, 13], [8, 27], [9, 28]] },
  { id: 20, name: 'Larissa Moura', roleId: 6, email: 'larissa.moura', done: [[3, 9], [5, 14], [6, 7], [8, 11], [9, 13]] },
  { id: 21, name: 'Jonas Ferrari', roleId: 6, email: 'jonas.ferrari', done: [[3, 1], [5, 2], [6, 1], [8, 2]] },
  { id: 22, name: 'Elaine Cardoso', roleId: 6, email: 'elaine.cardoso', done: [[3, 12], [5, 17], [6, 11], [8, 14], [9, 16]] },
  { id: 23, name: 'Paulo Sobral', roleId: 7, email: 'paulo.sobral', done: [[7, 6], [8, 8]] },
  { id: 24, name: 'Regina Vilar', roleId: 7, email: 'regina.vilar', done: [[7, 14], [8, 18]] },
  { id: 25, name: 'Ítalo Menezes', roleId: 7, email: 'italo.menezes', done: [[7, 3], [8, 4]] },
  { id: 26, name: 'Débora Quintela', roleId: 7, email: 'debora.quintela', done: [[8, 21]] },
]

export const PEOPLE: Person[] = PERSON_SEEDS.map((p) => ({
  id: p.id,
  name: p.name,
  avatar: av('pessoa-' + p.id),
  roleId: p.roleId,
  email: p.email + '@conforme.com',
  trainings: p.done.map(([trainingId, back]) => ({ trainingId, doneAt: monthsAgo(back) })),
}))

// ---- Treinamentos --------------------------------------------------------

export const TRAININGS: Training[] = [
  { id: 1, name: 'ISO 9001:2015 — interpretação da norma', validMonths: 36, roleIds: [1, 2, 3, 4, 5] },
  { id: 2, name: 'Formação de auditor interno da qualidade', validMonths: 24, roleIds: [2, 3] },
  { id: 3, name: 'Metrologia e uso de instrumentos de medição', validMonths: 24, roleIds: [3, 4, 5, 6] },
  { id: 4, name: 'Análise de causa raiz — 5 porquês e Ishikawa', validMonths: 24, roleIds: [2, 3, 4, 5] },
  { id: 5, name: 'Leitura e interpretação de desenho técnico', validMonths: 36, roleIds: [4, 5, 6] },
  { id: 6, name: 'Segurança em máquinas e equipamentos — NR-12', validMonths: 12, roleIds: [4, 5, 6] },
  { id: 7, name: 'Movimentação de cargas e empilhadeira — NR-11', validMonths: 12, roleIds: [7] },
  { id: 8, name: 'Boas práticas de 5S no chão de fábrica', validMonths: 24, roleIds: [1, 2, 3, 4, 5, 6, 7] },
  { id: 9, name: 'Controle estatístico de processo (CEP)', validMonths: 24, roleIds: [2, 3, 4, 5, 6] },
]

// ---- Processos -----------------------------------------------------------

export const PROCESSES: Process[] = [
  {
    id: 1,
    slug: 'comercial',
    name: 'Comercial e atendimento',
    ownerId: 2,
    color: '#465fff',
    icon: 'briefcase',
    description:
      'Análise crítica do pedido, prazo confirmado com a produção e retorno formal ao cliente. É por aqui que entra a reclamação e é daqui que sai a resposta.',
  },
  {
    id: 2,
    slug: 'engenharia',
    name: 'Engenharia de produto',
    ownerId: 8,
    color: '#0ba5ec',
    icon: 'sliders',
    description:
      'Desenho, ficha técnica, plano de controle e validação do primeiro lote. Toda alteração de projeto passa por aprovação registrada antes de virar produção.',
  },
  {
    id: 3,
    slug: 'suprimentos',
    name: 'Suprimentos',
    ownerId: 23,
    color: '#7592ff',
    icon: 'truck',
    description:
      'Qualificação e reavaliação de fornecedores, inspeção de recebimento e tratamento de material não conforme na entrada.',
  },
  {
    id: 4,
    slug: 'producao',
    name: 'Produção e usinagem',
    ownerId: 11,
    color: '#f79009',
    icon: 'factory',
    description:
      'Setup, primeira peça aprovada, controle de processo por amostragem e identificação do lote em toda a célula de usinagem.',
  },
  {
    id: 5,
    slug: 'qualidade',
    name: 'Garantia da qualidade',
    ownerId: 1,
    color: '#12b76a',
    icon: 'shield-check',
    description:
      'Inspeção final, calibração dos instrumentos, tratamento de não conformidade, auditoria interna e análise crítica pela direção.',
  },
  {
    id: 6,
    slug: 'manutencao',
    name: 'Manutenção',
    ownerId: 10,
    color: '#98a2b3',
    icon: 'wrench',
    description:
      'Plano preventivo por máquina, ordem de serviço para corretiva e registro de intervenção que possa afetar a capacidade do processo.',
  },
  {
    id: 7,
    slug: 'logistica',
    name: 'Logística e expedição',
    ownerId: 24,
    color: '#f04438',
    icon: 'package',
    description:
      'Embalagem conforme especificação, conferência do romaneio, coleta pela transportadora e comprovação de entrega no prazo combinado.',
  },
  {
    id: 8,
    slug: 'pessoas',
    name: 'Pessoas e competência',
    ownerId: 4,
    color: '#dc6803',
    icon: 'users',
    description:
      'Matriz de competência por cargo, plano anual de treinamento, avaliação de eficácia e registro de qualificação dos operadores.',
  },
]

// ---- Organização e normas ------------------------------------------------

export const ORGANIZATION: Organization = {
  name: 'Conforme Indústria Metalúrgica Ltda.',
  cnpj: '18.427.905/0001-64',
  site: 'conforme.com.br',
  unit: 'Planta Jundiaí — SP',
  scope:
    'Projeto, usinagem e assistência técnica de componentes metálicos de precisão para os setores automotivo e agrícola.',
  policyVersion: '4.0',
  policyApprovedAt: monthsAgo(7),
  qualityLeadId: 1,
}

export const STANDARDS: Standard[] = [
  {
    id: 1,
    code: 'ISO 9001:2015',
    name: 'Sistemas de gestão da qualidade — requisitos',
    clauses: [
      { code: '4.4', title: 'Sistema de gestão da qualidade e seus processos' },
      { code: '5.1', title: 'Liderança e comprometimento' },
      { code: '5.2', title: 'Política da qualidade' },
      { code: '6.1', title: 'Ações para abordar riscos e oportunidades' },
      { code: '6.2', title: 'Objetivos da qualidade e planejamento' },
      { code: '7.1.5', title: 'Recursos de monitoramento e medição' },
      { code: '7.2', title: 'Competência' },
      { code: '7.5', title: 'Informação documentada' },
      { code: '8.1', title: 'Planejamento e controle operacionais' },
      { code: '8.2', title: 'Requisitos para produtos e serviços' },
      { code: '8.4', title: 'Controle de provedores externos' },
      { code: '8.5.1', title: 'Controle de produção e provisão de serviço' },
      { code: '8.5.2', title: 'Identificação e rastreabilidade' },
      { code: '8.6', title: 'Liberação de produtos e serviços' },
      { code: '8.7', title: 'Controle de saídas não conformes' },
      { code: '9.1', title: 'Monitoramento, medição, análise e avaliação' },
      { code: '9.2', title: 'Auditoria interna' },
      { code: '9.3', title: 'Análise crítica pela direção' },
      { code: '10.2', title: 'Não conformidade e ação corretiva' },
      { code: '10.3', title: 'Melhoria contínua' },
    ],
  },
  {
    id: 2,
    code: 'IATF 16949:2016',
    name: 'Requisitos de sistema de gestão da qualidade para a cadeia automotiva',
    clauses: [
      { code: '7.1.5.1.1', title: 'Análise de sistema de medição (MSA)' },
      { code: '8.3.5', title: 'Saídas de projeto e desenvolvimento' },
      { code: '8.5.1.1', title: 'Plano de controle' },
      { code: '8.5.6.1', title: 'Controle de mudanças de processo' },
      { code: '9.1.1.1', title: 'Monitoramento de processos de manufatura' },
      { code: '10.2.3', title: 'Solução de problemas' },
    ],
  },
  {
    id: 3,
    code: 'ISO 14001:2015',
    name: 'Sistemas de gestão ambiental — requisitos',
    clauses: [
      { code: '6.1.2', title: 'Aspectos ambientais' },
      { code: '8.2', title: 'Preparação e resposta a emergências' },
      { code: '9.1.2', title: 'Avaliação do atendimento a requisitos legais' },
    ],
  },
]

export const CERTIFICATIONS: Certification[] = [
  {
    id: 1,
    standard: 'ISO 9001:2015',
    title: 'Sistema de gestão da qualidade',
    scope:
      'Projeto, usinagem e assistência técnica de componentes metálicos de precisão para os setores automotivo e agrícola — Planta Jundiaí (SP).',
    body: 'Bureau Latina Certificações',
    certificate: 'BLC-9001-2419',
    issuedAt: monthsAgo(20),
    validUntil: monthsAhead(16),
    history: [
      { at: monthsAgo(20), kind: 'recertificacao', body: 'Bureau Latina Certificações', findings: 2, result: 'recomendado' },
      { at: monthsAgo(8), kind: 'manutencao', body: 'Bureau Latina Certificações', findings: 1, result: 'recomendado' },
      { at: monthsAgo(32), kind: 'manutencao', body: 'Bureau Latina Certificações', findings: 3, result: 'recomendado-com-ressalva' },
      { at: monthsAgo(44), kind: 'certificacao', body: 'Bureau Latina Certificações', findings: 4, result: 'recomendado-com-ressalva' },
    ],
  },
  {
    id: 2,
    standard: 'IATF 16949:2016',
    title: 'Qualidade para a cadeia automotiva',
    scope: 'Usinagem de precisão de peças seriadas para montadoras e sistemistas — Planta Jundiaí (SP).',
    body: 'Bureau Latina Certificações',
    certificate: 'BLC-16949-0871',
    issuedAt: monthsAgo(11),
    validUntil: monthsAhead(25),
    history: [
      { at: monthsAgo(11), kind: 'certificacao', body: 'Bureau Latina Certificações', findings: 5, result: 'recomendado-com-ressalva' },
    ],
  },
  {
    id: 3,
    standard: 'ISO 14001:2015',
    title: 'Gestão ambiental',
    scope: 'Controle de resíduos de usinagem, fluidos de corte e emissões da planta de Jundiaí (SP).',
    body: 'Instituto Paulista de Conformidade',
    certificate: 'IPC-14001-0335',
    issuedAt: monthsAgo(29),
    validUntil: monthsAhead(7),
    history: [
      { at: monthsAgo(29), kind: 'certificacao', body: 'Instituto Paulista de Conformidade', findings: 3, result: 'recomendado' },
      { at: monthsAgo(5), kind: 'manutencao', body: 'Instituto Paulista de Conformidade', findings: 2, result: 'recomendado' },
    ],
  },
]

/** Diretrizes da política da qualidade — texto controlado exibido no site. */
export const POLICY_GUIDELINES: { title: string; text: string }[] = [
  {
    title: 'Entender o requisito antes de produzir',
    text: 'Nenhum pedido entra em produção sem análise crítica registrada do desenho, do prazo e da capacidade da célula que vai fabricar.',
  },
  {
    title: 'Medir o processo, não só a peça',
    text: 'Cada família de peça tem plano de controle, instrumento calibrado e frequência de amostragem definida. O que não é medido não é liberado.',
  },
  {
    title: 'Tratar a causa, não o sintoma',
    text: 'Toda não conformidade passa por análise de causa e plano de ação com responsável e prazo. O fechamento só acontece depois da verificação de eficácia.',
  },
  {
    title: 'Qualificar quem opera',
    text: 'A matriz de competência define o treinamento exigido por cargo, com validade e reciclagem. Operador sem qualificação vigente não assume a célula sozinho.',
  },
  {
    title: 'Escolher e acompanhar fornecedor',
    text: 'Fornecedor entra por qualificação documentada e permanece por desempenho medido em índice de aprovação de lote e pontualidade.',
  },
  {
    title: 'Melhorar com o que os números mostram',
    text: 'Os indicadores dos oito processos são analisados mensalmente e revisados pela direção a cada semestre, com decisão registrada.',
  },
]

// ---- Indicadores ---------------------------------------------------------
// A série vem do mais antigo para o mais recente. `direction` decide como o
// valor é comparado com a meta: nunca dá para usar `>=` para tudo.

export const INDICATORS: Indicator[] = [
  {
    id: 1,
    name: 'Índice de refugo na usinagem',
    processId: 4,
    unit: '%',
    goal: 1.5,
    direction: 'menor-melhor',
    series: series([2.4, 2.2, 2.5, 2.1, 1.9, 2.0, 1.8, 1.7, 1.6, 1.5, 1.4, 1.3]),
  },
  {
    id: 2,
    name: 'Retrabalho sobre peças produzidas',
    processId: 4,
    unit: '%',
    goal: 2,
    direction: 'menor-melhor',
    series: series([1.8, 2.0, 2.3, 2.6, 2.4, 2.7, 2.9, 3.1, 2.8, 3.0, 3.3, 3.5]),
  },
  {
    id: 3,
    name: 'Eficiência global dos equipamentos (OEE)',
    processId: 4,
    unit: '%',
    goal: 82,
    direction: 'maior-melhor',
    series: series([76, 77, 78, 79, 78, 80, 81, 80, 82, 83, 84, 85]),
  },
  {
    id: 4,
    name: 'Entregas no prazo acordado',
    processId: 7,
    unit: '%',
    goal: 96,
    direction: 'maior-melhor',
    series: series([97, 96, 95, 96, 94, 95, 93, 94, 92, 93, 91, 90]),
  },
  {
    id: 5,
    name: 'Reclamações de cliente no mês',
    processId: 1,
    unit: 'un',
    goal: 3,
    direction: 'menor-melhor',
    series: series([6, 5, 7, 4, 5, 4, 3, 4, 3, 2, 3, 2]),
  },
  {
    id: 6,
    name: 'Satisfação do cliente (pesquisa trimestral)',
    processId: 1,
    unit: 'pts',
    goal: 8.5,
    direction: 'maior-melhor',
    series: series([8.1, 8.1, 8.2, 8.3, 8.3, 8.4, 8.4, 8.5, 8.6, 8.6, 8.7, 8.8]),
  },
  {
    id: 7,
    name: 'Não conformidades encerradas no prazo',
    processId: 5,
    unit: '%',
    goal: 90,
    direction: 'maior-melhor',
    series: series([82, 84, 81, 85, 87, 86, 88, 89, 87, 90, 91, 89]),
  },
  {
    id: 8,
    name: 'Tempo médio de tratamento de NC',
    processId: 5,
    unit: 'dias',
    goal: 30,
    direction: 'menor-melhor',
    series: series([44, 42, 41, 39, 38, 36, 35, 33, 32, 31, 30, 29]),
  },
  {
    id: 9,
    name: 'Índice de aprovação de lotes recebidos',
    processId: 3,
    unit: '%',
    goal: 95,
    direction: 'maior-melhor',
    series: series([93, 94, 92, 95, 94, 96, 95, 96, 97, 96, 97, 97]),
  },
  {
    id: 10,
    name: 'Atendimento ao plano de manutenção preventiva',
    processId: 6,
    unit: '%',
    goal: 90,
    direction: 'maior-melhor',
    series: series([88, 86, 85, 84, 82, 83, 81, 80, 79, 78, 77, 76]),
  },
  {
    id: 11,
    name: 'Horas de treinamento por colaborador',
    processId: 8,
    unit: 'h',
    goal: 2,
    direction: 'maior-melhor',
    series: series([1.4, 1.6, 1.5, 1.8, 2.0, 1.9, 2.1, 2.2, 2.0, 2.3, 2.4, 2.5]),
  },
  {
    id: 12,
    name: 'Aderência ao cronograma de auditoria interna',
    processId: 5,
    unit: '%',
    goal: 100,
    direction: 'maior-melhor',
    series: series([100, 100, 75, 100, 100, 100, 80, 100, 100, 100, 100, 80]),
  },
]

// ---- Documentos controlados ---------------------------------------------
// `lastReviewAt + reviewEveryMonths` define quando o documento precisa voltar
// para revisão. A data nunca é gravada: sai da conta em `nextReviewAt()`.

interface DocSeed {
  id: number
  code: string
  title: string
  processId: number
  version: string
  status: ControlledDoc['status']
  /** Meses desde a aprovação. `null` = ainda não aprovado. */
  approved: number | null
  approverId: number
  reviewEveryMonths: number
  /** Meses desde a última revisão. */
  reviewed: number
  summary: string
  history: [string, number, string][]
}

const DOC_SEEDS: DocSeed[] = [
  {
    id: 1, code: 'MQ-01', title: 'Manual do sistema de gestão da qualidade', processId: 5, version: '6.0',
    status: 'vigente', approved: 7, approverId: 2, reviewEveryMonths: 24, reviewed: 7,
    summary: 'Escopo do SGQ, mapa dos oito processos, interações e exclusões justificadas.',
    history: [['5.0', 31, 'Substituída pela versão 6.0 — inclusão do processo de assistência técnica.'], ['4.0', 55, 'Substituída pela versão 5.0 — revisão do escopo após a planta de Jundiaí.']],
  },
  {
    id: 2, code: 'POL-01', title: 'Política da qualidade', processId: 5, version: '4.0',
    status: 'vigente', approved: 7, approverId: 2, reviewEveryMonths: 24, reviewed: 7,
    summary: 'Compromisso da direção, diretrizes e ligação com os objetivos da qualidade.',
    history: [['3.0', 33, 'Substituída pela versão 4.0 — nova diretriz sobre qualificação de operador.']],
  },
  {
    id: 3, code: 'PQ-01', title: 'Procedimento de controle de informação documentada', processId: 5, version: '5.0',
    status: 'vigente', approved: 14, approverId: 1, reviewEveryMonths: 24, reviewed: 14,
    summary: 'Como um documento nasce, é aprovado, distribuído, revisado e recolhido quando obsoleto.',
    history: [['4.0', 40, 'Substituída pela versão 5.0 — codificação por processo.']],
  },
  {
    id: 4, code: 'PQ-02', title: 'Procedimento de auditoria interna', processId: 5, version: '3.0',
    status: 'vigente', approved: 10, approverId: 1, reviewEveryMonths: 24, reviewed: 10,
    summary: 'Programa anual, critério de seleção do auditor, condução do checklist e relatório de achados.',
    history: [['2.0', 36, 'Substituída pela versão 3.0 — independência do auditor em relação ao processo auditado.']],
  },
  {
    id: 5, code: 'PQ-03', title: 'Procedimento de tratamento de não conformidade e ação corretiva', processId: 5, version: '4.0',
    status: 'vigente', approved: 3, approverId: 1, reviewEveryMonths: 24, reviewed: 3,
    summary: 'Registro, análise de causa pelos 5 porquês, plano de ação e verificação de eficácia.',
    history: [['3.0', 28, 'Substituída pela versão 4.0 — verificação de eficácia obrigatória antes do encerramento.']],
  },
  {
    id: 6, code: 'PQ-04', title: 'Procedimento de análise crítica pela direção', processId: 5, version: '2.0',
    status: 'vigente', approved: 26, approverId: 2, reviewEveryMonths: 24, reviewed: 26,
    summary: 'Pauta mínima, periodicidade semestral, entradas obrigatórias e registro das decisões.',
    history: [],
  },
  {
    id: 7, code: 'PQ-05', title: 'Procedimento de controle de saída não conforme', processId: 5, version: '3.0',
    status: 'vigente', approved: 9, approverId: 1, reviewEveryMonths: 24, reviewed: 9,
    summary: 'Identificação, segregação, decisão de destino (retrabalho, concessão ou refugo) e registro.',
    history: [['2.0', 35, 'Substituída pela versão 3.0 — inclusão do fluxo de concessão com o cliente.']],
  },
  {
    id: 8, code: 'PQ-06', title: 'Procedimento de calibração e controle de instrumentos', processId: 5, version: '4.0',
    status: 'vigente', approved: 19, approverId: 1, reviewEveryMonths: 12, reviewed: 19,
    summary: 'Inventário, periodicidade, laboratório acreditado e tratamento do instrumento fora de tolerância.',
    history: [['3.0', 43, 'Substituída pela versão 4.0 — inclusão do estudo de R&R.']],
  },
  {
    id: 9, code: 'PQ-07', title: 'Procedimento de qualificação e reavaliação de fornecedores', processId: 3, version: '3.0',
    status: 'vigente', approved: 16, approverId: 1, reviewEveryMonths: 12, reviewed: 16,
    summary: 'Critério de entrada, auditoria de segunda parte, índice de desempenho e descredenciamento.',
    history: [['2.0', 41, 'Substituída pela versão 3.0 — índice de aprovação de lote como critério de permanência.']],
  },
  {
    id: 10, code: 'PQ-08', title: 'Procedimento de análise crítica de pedido', processId: 1, version: '2.0',
    status: 'vigente', approved: 5, approverId: 2, reviewEveryMonths: 24, reviewed: 5,
    summary: 'Conferência de desenho, prazo, capacidade e condições comerciais antes do aceite formal.',
    history: [['1.0', 30, 'Substituída pela versão 2.0 — confirmação de prazo com a programação da produção.']],
  },
  {
    id: 11, code: 'PQ-09', title: 'Procedimento de controle de projeto e alteração de engenharia', processId: 2, version: '3.0',
    status: 'vigente', approved: 13, approverId: 1, reviewEveryMonths: 24, reviewed: 13,
    summary: 'Entradas, saídas, verificação, validação e comunicação de mudança ao cliente.',
    history: [['2.0', 38, 'Substituída pela versão 3.0 — aprovação de alteração antes da liberação de produção.']],
  },
  {
    id: 12, code: 'PQ-10', title: 'Procedimento de manutenção preventiva e corretiva', processId: 6, version: '2.0',
    status: 'vigente', approved: 22, approverId: 1, reviewEveryMonths: 12, reviewed: 22,
    summary: 'Plano por máquina, ordem de serviço, peças críticas e registro de intervenção.',
    history: [],
  },
  {
    id: 13, code: 'PQ-11', title: 'Procedimento de gestão de competência e treinamento', processId: 8, version: '3.0',
    status: 'vigente', approved: 6, approverId: 1, reviewEveryMonths: 24, reviewed: 6,
    summary: 'Matriz cargo × treinamento, plano anual, validade e avaliação de eficácia do treinamento.',
    history: [['2.0', 32, 'Substituída pela versão 3.0 — validade por treinamento e reciclagem obrigatória.']],
  },
  {
    id: 14, code: 'IT-01', title: 'Instrução de setup e aprovação da primeira peça', processId: 4, version: '5.0',
    status: 'vigente', approved: 4, approverId: 8, reviewEveryMonths: 12, reviewed: 4,
    summary: 'Sequência de setup na célula de usinagem e critério de liberação da primeira peça pela inspeção.',
    history: [['4.0', 17, 'Substituída pela versão 5.0 — dupla conferência de cota crítica.']],
  },
  {
    id: 15, code: 'IT-02', title: 'Instrução de inspeção de recebimento', processId: 3, version: '3.0',
    status: 'vigente', approved: 15, approverId: 1, reviewEveryMonths: 12, reviewed: 15,
    summary: 'Plano de amostragem por criticidade, conferência de certificado de material e registro no lote.',
    history: [],
  },
  {
    id: 16, code: 'IT-03', title: 'Instrução de inspeção final e liberação', processId: 5, version: '4.0',
    status: 'vigente', approved: 8, approverId: 1, reviewEveryMonths: 12, reviewed: 8,
    summary: 'Cotas obrigatórias, frequência, instrumento indicado e assinatura de liberação por lote.',
    history: [['3.0', 21, 'Substituída pela versão 4.0 — inclusão do ensaio de dureza por amostragem.']],
  },
  {
    id: 17, code: 'IT-04', title: 'Instrução de identificação e rastreabilidade de lote', processId: 4, version: '2.0',
    status: 'vigente', approved: 11, approverId: 8, reviewEveryMonths: 12, reviewed: 11,
    summary: 'Etiqueta de lote, registro da ordem de produção e amarração com a matéria-prima.',
    history: [],
  },
  {
    id: 18, code: 'IT-05', title: 'Instrução de embalagem e conferência de expedição', processId: 7, version: '3.0',
    status: 'vigente', approved: 18, approverId: 2, reviewEveryMonths: 12, reviewed: 18,
    summary: 'Padrão de embalagem por família, conferência dupla do romaneio e registro fotográfico da carga.',
    history: [['2.0', 39, 'Substituída pela versão 3.0 — embalagem retornável para o cliente automotivo.']],
  },
  {
    id: 19, code: 'IT-06', title: 'Instrução de operação do centro de usinagem CNC-04', processId: 4, version: '2.0',
    status: 'vigente', approved: 2, approverId: 8, reviewEveryMonths: 24, reviewed: 2,
    summary: 'Partida, referência de zero-peça, parâmetros de corte e parada segura do equipamento.',
    history: [],
  },
  {
    id: 20, code: 'IT-07', title: 'Instrução de descarte de fluido de corte e cavaco', processId: 6, version: '2.0',
    status: 'vigente', approved: 12, approverId: 1, reviewEveryMonths: 12, reviewed: 12,
    summary: 'Segregação por tipo, contenção de derramamento e nota do transportador licenciado.',
    history: [],
  },
  {
    id: 21, code: 'FR-01', title: 'Formulário de registro de não conformidade', processId: 5, version: '4.0',
    status: 'vigente', approved: 3, approverId: 1, reviewEveryMonths: 24, reviewed: 3,
    summary: 'Campos mínimos do registro: o quê, onde, quando, evidência, causa e plano de ação.',
    history: [],
  },
  {
    id: 22, code: 'FR-02', title: 'Formulário de checklist de auditoria interna', processId: 5, version: '3.0',
    status: 'vigente', approved: 10, approverId: 1, reviewEveryMonths: 24, reviewed: 10,
    summary: 'Requisito da norma, pergunta, resultado e evidência observada durante a auditoria.',
    history: [],
  },
  {
    id: 23, code: 'FR-03', title: 'Formulário de avaliação de eficácia de treinamento', processId: 8, version: '2.0',
    status: 'vigente', approved: 20, approverId: 1, reviewEveryMonths: 24, reviewed: 20,
    summary: 'Avaliação do supervisor 60 dias depois do treinamento, com evidência de aplicação prática.',
    history: [],
  },
  {
    id: 24, code: 'PQ-12', title: 'Procedimento de gestão de riscos e oportunidades', processId: 5, version: '1.0',
    status: 'em-aprovacao', approved: null, approverId: 1, reviewEveryMonths: 24, reviewed: 1,
    summary: 'Matriz de risco por processo, critério de priorização e acompanhamento das ações escolhidas.',
    history: [],
  },
  {
    id: 25, code: 'IT-08', title: 'Instrução de medição por scanner tridimensional', processId: 5, version: '1.0',
    status: 'em-aprovacao', approved: null, approverId: 1, reviewEveryMonths: 12, reviewed: 0,
    summary: 'Preparação da peça, referência de fixação e leitura do relatório de desvio dimensional.',
    history: [],
  },
  {
    id: 26, code: 'PQ-13', title: 'Procedimento de atendimento a reclamação de cliente', processId: 1, version: '1.0',
    status: 'em-aprovacao', approved: null, approverId: 2, reviewEveryMonths: 24, reviewed: 0,
    summary: 'Prazo de primeira resposta, abertura automática de NC e retorno formal com evidência de tratativa.',
    history: [],
  },
  {
    id: 27, code: 'IT-09', title: 'Instrução de troca rápida de ferramenta (SMED)', processId: 4, version: '0.3',
    status: 'rascunho', approved: null, approverId: 8, reviewEveryMonths: 12, reviewed: 0,
    summary: 'Separação de atividades internas e externas de setup na célula de usinagem.',
    history: [],
  },
  {
    id: 28, code: 'IT-10', title: 'Instrução de inspeção por atributo com gabarito', processId: 5, version: '0.2',
    status: 'rascunho', approved: null, approverId: 1, reviewEveryMonths: 12, reviewed: 0,
    summary: 'Uso do gabarito passa/não-passa nas famílias de peça sem cota crítica.',
    history: [],
  },
  {
    id: 29, code: 'PQ-14', title: 'Procedimento de controle de dispositivo de medição do cliente', processId: 5, version: '0.1',
    status: 'rascunho', approved: null, approverId: 1, reviewEveryMonths: 24, reviewed: 0,
    summary: 'Recebimento, guarda e devolução de dispositivo cedido pelo cliente para inspeção.',
    history: [],
  },
  {
    id: 30, code: 'IT-11', title: 'Instrução de operação do torno TRN-02 (recolhida)', processId: 4, version: '3.0',
    status: 'obsoleto', approved: 27, approverId: 8, reviewEveryMonths: 12, reviewed: 27,
    summary: 'Equipamento desativado na reforma da célula 2. Mantida apenas para consulta histórica.',
    history: [['2.0', 48, 'Substituída pela versão 3.0 — novo cabeçote de fixação.']],
  },
  {
    id: 31, code: 'PQ-15', title: 'Procedimento de inspeção por amostragem militar (recolhido)', processId: 5, version: '2.0',
    status: 'obsoleto', approved: 34, approverId: 1, reviewEveryMonths: 24, reviewed: 34,
    summary: 'Substituído pelo plano de controle por família de peça descrito na IT-03.',
    history: [],
  },
]

export const CONTROLLED_DOCS: ControlledDoc[] = DOC_SEEDS.map((d) => ({
  id: d.id,
  code: d.code,
  title: d.title,
  processId: d.processId,
  version: d.version,
  status: d.status,
  approvedAt: d.approved === null ? null : monthsAgo(d.approved),
  approverId: d.approverId,
  reviewEveryMonths: d.reviewEveryMonths,
  lastReviewAt: monthsAgo(d.reviewed),
  summary: d.summary,
  history: d.history.map(([version, back, note]) => ({ version, at: monthsAgo(back), note })),
}))

// ---- Auditorias internas -------------------------------------------------
// Item respondido como `nao-conforme` carrega o id da NC que ele gerou; a NC
// guarda o caminho de volta em `auditId`. Auditoria planejada nasce com o
// checklist inteiro `pendente` e só encerra quando nada sobra.

/** `[requisito, pergunta, resultado, observação, ncGerada]` */
type ItemSeed = [string, string, AuditItem['result'], string, number | null]

interface AuditSeed {
  id: number
  code: string
  standard: string
  scope: string
  processIds: number[]
  auditorId: number
  /** Dias em relação a hoje: negativo é passado. */
  plannedIn: number
  /** Dias atrás em que foi realizada; `null` = ainda planejada. */
  doneAgo: number | null
  items: ItemSeed[]
}

const AUDIT_SEEDS: AuditSeed[] = [
  {
    id: 1,
    code: 'AI-' + CURRENT_YEAR + '-01',
    standard: 'ISO 9001:2015',
    scope: 'Célula de usinagem 1 a 4: setup, primeira peça, controle de processo e identificação de lote.',
    processIds: [4],
    auditorId: 5,
    plannedIn: -302,
    doneAgo: 300,
    items: [
      ['8.1', 'A ordem de produção traz o roteiro, o plano de controle e a versão vigente do desenho?', 'conforme', 'Amostradas 6 ordens da semana; todas com a IT-01 na revisão vigente.', null],
      ['8.5.1', 'A primeira peça de cada setup é aprovada pela inspeção antes de liberar o lote?', 'conforme', 'Registro de primeira peça arquivado por ordem, com assinatura do inspetor.', null],
      ['8.5.1', 'A instrução de trabalho disponível no posto corresponde à revisão vigente?', 'nao-conforme', 'Célula 4 operando com a IT-01 revisão 3.0 enquanto a vigente é a 4.0.', 30],
      ['8.5.2', 'Cada lote em processo está identificado e amarrado à matéria-prima de origem?', 'conforme', 'Etiquetas conferidas em 4 lotes em curso.', null],
      ['7.1.5', 'Os instrumentos usados na célula estão dentro da validade de calibração?', 'observacao', 'Dois micrômetros vencem em menos de 30 dias; recomendável antecipar o envio.', null],
      ['8.7', 'A peça reprovada é segregada em local identificado até a decisão de destino?', 'conforme', 'Contentor vermelho identificado, com registro de destino no verso da ordem.', null],
      ['7.2', 'O operador da célula tem qualificação registrada para o equipamento?', 'conforme', 'Matriz de competência conferida para os quatro operadores do turno.', null],
      ['9.1', 'O índice de refugo da célula é acompanhado e comparado com a meta?', 'conforme', 'Quadro de gestão à vista atualizado semanalmente.', null],
    ],
  },
  {
    id: 2,
    code: 'AI-' + CURRENT_YEAR + '-02',
    standard: 'ISO 9001:2015',
    scope: 'Suprimentos: qualificação de fornecedor, inspeção de recebimento e material não conforme na entrada.',
    processIds: [3],
    auditorId: 6,
    plannedIn: -242,
    doneAgo: 240,
    items: [
      ['8.4', 'Existe critério documentado para qualificar um novo fornecedor?', 'conforme', 'PQ-07 aplicada nos três fornecedores incluídos no semestre.', null],
      ['8.4', 'O desempenho dos fornecedores é reavaliado na periodicidade definida?', 'observacao', 'Reavaliação feita, porém concentrada no fim do prazo.', null],
      ['8.4', 'Os lotes recebidos passam por inspeção conforme o plano de amostragem?', 'conforme', 'Registros da IT-02 conferidos em 8 notas.', null],
      ['8.7', 'O material reprovado no recebimento fica segregado e identificado?', 'nao-conforme', 'Dois paletes reprovados encontrados junto ao estoque liberado, sem identificação.', 20],
      ['8.5.2', 'O certificado de matéria-prima é arquivado e amarrado ao lote?', 'conforme', 'Arquivo digital por número de corrida.', null],
      ['7.5', 'A versão vigente da IT-02 está disponível no posto de recebimento?', 'conforme', 'Cópia controlada no posto, revisão 3.0.', null],
      ['9.1', 'O índice de aprovação de lotes é medido e analisado?', 'conforme', 'Indicador mensal com meta de 95%.', null],
    ],
  },
  {
    id: 3,
    code: 'AI-' + CURRENT_YEAR + '-03',
    standard: 'ISO 9001:2015',
    scope: 'Comercial: análise crítica de pedido, comunicação com o cliente e tratamento de reclamação.',
    processIds: [1],
    auditorId: 5,
    plannedIn: -182,
    doneAgo: 180,
    items: [
      ['8.2', 'Todo pedido passa por análise crítica registrada antes do aceite?', 'conforme', 'Amostradas 10 propostas do trimestre; todas com o registro da PQ-08.', null],
      ['8.2', 'O prazo prometido ao cliente é confirmado com a programação da produção?', 'observacao', 'Confirmação por mensagem, sem registro no sistema em 2 casos.', null],
      ['8.2', 'As alterações de pedido são comunicadas formalmente ao cliente?', 'conforme', 'Histórico de e-mail anexado à proposta.', null],
      ['10.2', 'A reclamação de cliente vira registro de não conformidade?', 'conforme', 'Cinco reclamações no período, todas com NC aberta.', null],
      ['9.1', 'A satisfação do cliente é medida na periodicidade definida?', 'conforme', 'Pesquisa trimestral com 32 respostas na última rodada.', null],
      ['7.5', 'Os registros comerciais têm tempo de guarda definido?', 'conforme', 'Cinco anos, conforme a PQ-01.', null],
    ],
  },
  {
    id: 4,
    code: 'AI-' + CURRENT_YEAR + '-04',
    standard: 'ISO 9001:2015',
    scope: 'Garantia da qualidade: calibração, inspeção final, tratamento de NC e análise crítica pela direção.',
    processIds: [5],
    auditorId: 4,
    plannedIn: -122,
    doneAgo: 120,
    items: [
      ['7.1.5', 'Todos os instrumentos do inventário estão com calibração dentro da validade?', 'nao-conforme', 'Paquímetro PQ-118 em uso na inspeção final com certificado vencido há 40 dias.', 8],
      ['7.1.5', 'O instrumento reprovado na calibração tem tratamento definido?', 'conforme', 'PQ-06 prevê bloqueio e avaliação retroativa dos lotes medidos.', null],
      ['8.6', 'A liberação do lote é registrada com assinatura do responsável?', 'nao-conforme', 'Seis registros de inspeção final do mês sem assinatura do inspetor.', 14],
      ['10.2', 'As não conformidades têm análise de causa e plano de ação?', 'conforme', 'Amostradas 8 NCs; todas com 5 porquês preenchidos.', null],
      ['10.2', 'A eficácia é verificada antes do encerramento da NC?', 'observacao', 'Verificação feita, mas em duas NCs sem registro do critério usado.', null],
      ['9.2', 'O programa anual de auditoria interna cobre todos os processos?', 'conforme', 'Programa aprovado com dez auditorias no ano.', null],
      ['9.3', 'A análise crítica pela direção aconteceu na periodicidade definida?', 'conforme', 'Ata da última reunião com as entradas obrigatórias.', null],
      ['5.2', 'A política da qualidade está comunicada e disponível?', 'conforme', 'Publicada no site e afixada nas áreas produtivas.', null],
    ],
  },
  {
    id: 5,
    code: 'AI-' + CURRENT_YEAR + '-05',
    standard: 'ISO 9001:2015',
    scope: 'Logística e expedição: embalagem, conferência de romaneio, carregamento e comprovação de entrega.',
    processIds: [7],
    auditorId: 7,
    plannedIn: -62,
    doneAgo: 60,
    items: [
      ['8.5.4', 'A embalagem segue o padrão definido para a família de peça?', 'conforme', 'Conferidas 5 cargas contra a IT-05.', null],
      ['8.6', 'O romaneio é conferido antes do carregamento?', 'nao-conforme', 'Conferência feita por uma só pessoa, contrariando a dupla checagem da IT-05.', 23],
      ['8.5.2', 'A identificação do lote se mantém legível até a expedição?', 'observacao', 'Etiqueta de duas caixas com impressão fraca.', null],
      ['9.1', 'A pontualidade de entrega é medida e analisada?', 'conforme', 'Indicador mensal com meta de 96%.', null],
      ['8.5.4', 'A carga é registrada em foto antes do fechamento do veículo?', 'conforme', 'Registro fotográfico arquivado por romaneio.', null],
      ['7.2', 'O operador de empilhadeira tem treinamento de NR-11 vigente?', 'conforme', 'Três operadores com certificado dentro da validade.', null],
      ['7.5', 'O comprovante de entrega é arquivado e recuperável?', 'conforme', 'Canhoto digitalizado em até 48 horas.', null],
    ],
  },
  {
    id: 6,
    code: 'AI-' + CURRENT_YEAR + '-06',
    standard: 'ISO 9001:2015',
    scope: 'Engenharia de produto e gestão de competência: alteração de projeto, matriz de treinamento e eficácia.',
    processIds: [2, 8],
    auditorId: 6,
    plannedIn: -6,
    // Sempre dentro do mês corrente: o KPI "auditorias no mês" precisa fazer sentido
    // mesmo quando a demonstração é aberta no dia 1.
    doneAgo: Math.max(0, Math.min(3, TODAY.getDate() - 1)),
    items: [
      ['8.3', 'As entradas de projeto estão documentadas e aprovadas pelo cliente?', 'conforme', 'Três desenvolvimentos no semestre, todos com aprovação registrada.', null],
      ['8.3', 'A alteração de engenharia é aprovada antes de chegar à produção?', 'nao-conforme', 'Desenho revisão 5 liberado na célula 1 sem aprovação registrada da alteração.', 17],
      ['8.3', 'A validação do primeiro lote é registrada antes da produção seriada?', 'conforme', 'Relatório dimensional completo anexado ao processo.', null],
      ['7.2', 'A matriz de competência está atualizada para todos os cargos?', 'conforme', 'Matriz revisada há dois meses, com nove treinamentos mapeados.', null],
      ['7.2', 'Os treinamentos obrigatórios estão dentro da validade?', 'observacao', 'Quatro colaboradores com reciclagem vencendo no próximo trimestre.', null],
      ['7.2', 'A eficácia do treinamento é avaliada depois da aplicação?', 'conforme', 'Formulário FR-03 preenchido pelo supervisor em 60 dias.', null],
      ['7.5', 'Os desenhos obsoletos são recolhidos dos postos de trabalho?', 'conforme', 'Recolhimento registrado na lista mestra.', null],
      ['6.2', 'Os objetivos da qualidade têm meta, responsável e prazo?', 'conforme', 'Doze indicadores com meta definida por processo.', null],
    ],
  },
  {
    id: 7,
    code: 'AI-' + CURRENT_YEAR + '-07',
    standard: 'ISO 9001:2015',
    scope: 'Manutenção: plano preventivo, ordem de serviço, peças críticas e efeito sobre a capacidade do processo.',
    processIds: [6],
    auditorId: 5,
    plannedIn: 18,
    doneAgo: null,
    items: [
      ['8.1', 'O plano de manutenção preventiva cobre todos os equipamentos críticos?', 'pendente', '', null],
      ['8.1', 'As intervenções são registradas em ordem de serviço?', 'pendente', '', null],
      ['8.5.1', 'A liberação do equipamento após manutenção passa por verificação?', 'pendente', '', null],
      ['7.1.3', 'As peças de reposição críticas têm estoque mínimo definido?', 'pendente', '', null],
      ['9.1', 'O atendimento ao plano preventivo é medido mensalmente?', 'pendente', '', null],
      ['7.2', 'A equipe de manutenção tem treinamento de NR-12 vigente?', 'pendente', '', null],
      ['7.5', 'Os registros de manutenção ficam recuperáveis por máquina?', 'pendente', '', null],
    ],
  },
  {
    id: 8,
    code: 'AI-' + CURRENT_YEAR + '-08',
    standard: 'IATF 16949:2016',
    scope: 'Produção seriada automotiva: plano de controle, MSA e controle de mudança de processo.',
    processIds: [4, 2],
    auditorId: 4,
    plannedIn: 46,
    doneAgo: null,
    items: [
      ['8.5.1.1', 'O plano de controle cobre todas as características especiais do cliente?', 'pendente', '', null],
      ['7.1.5.1.1', 'Os estudos de R&R estão dentro do critério de aceitação?', 'pendente', '', null],
      ['8.5.6.1', 'Toda mudança de processo é aprovada antes da implantação?', 'pendente', '', null],
      ['9.1.1.1', 'A capacidade do processo é monitorada nas características críticas?', 'pendente', '', null],
      ['10.2.3', 'O método de solução de problemas é aplicado nas reclamações?', 'pendente', '', null],
      ['8.3.5', 'As saídas de projeto atendem aos requisitos de manufatura?', 'pendente', '', null],
    ],
  },
  {
    id: 9,
    code: 'AI-' + CURRENT_YEAR + '-09',
    standard: 'ISO 9001:2015',
    scope: 'Pessoas e competência: plano anual de treinamento, qualificação de operador e avaliação de eficácia.',
    processIds: [8],
    auditorId: 7,
    plannedIn: 74,
    doneAgo: null,
    items: [
      ['7.2', 'O plano anual de treinamento foi cumprido no período?', 'pendente', '', null],
      ['7.2', 'A qualificação do operador é registrada por equipamento?', 'pendente', '', null],
      ['7.3', 'A conscientização sobre a política da qualidade alcança todos os turnos?', 'pendente', '', null],
      ['7.2', 'A reciclagem dos treinamentos vencidos foi programada?', 'pendente', '', null],
      ['9.1', 'As horas de treinamento por colaborador são medidas?', 'pendente', '', null],
      ['7.5', 'Os certificados de treinamento ficam arquivados e recuperáveis?', 'pendente', '', null],
    ],
  },
  {
    id: 10,
    code: 'AI-' + CURRENT_YEAR + '-10',
    standard: 'ISO 9001:2015',
    scope: 'Garantia da qualidade e comercial: fechamento do ciclo anual antes da auditoria de manutenção externa.',
    processIds: [5, 1],
    auditorId: 6,
    plannedIn: 112,
    doneAgo: null,
    items: [
      ['9.2', 'O programa anual de auditoria interna foi cumprido?', 'pendente', '', null],
      ['9.3', 'As saídas da análise crítica viraram ação com responsável e prazo?', 'pendente', '', null],
      ['10.2', 'As NCs do ano foram encerradas com verificação de eficácia?', 'pendente', '', null],
      ['6.1', 'Os riscos levantados no início do ano foram reavaliados?', 'pendente', '', null],
      ['9.1', 'Os indicadores fora da meta têm ação associada?', 'pendente', '', null],
      ['8.2', 'A satisfação do cliente foi analisada com o comercial?', 'pendente', '', null],
      ['10.3', 'As melhorias implantadas no ano estão registradas?', 'pendente', '', null],
    ],
  },
]

let auditItemId = 0

export const AUDITS: Audit[] = AUDIT_SEEDS.map((a) => ({
  id: a.id,
  code: a.code,
  standard: a.standard,
  scope: a.scope,
  processIds: [...a.processIds],
  auditorId: a.auditorId,
  plannedFor: daysAhead(a.plannedIn),
  doneAt: a.doneAgo === null ? null : daysAgo(a.doneAgo),
  items: a.items.map(([requirement, question, result, note, ncId]) => ({
    id: ++auditItemId,
    requirement,
    question,
    result,
    note,
    ncId,
  })),
}))

// ---- Não conformidades ---------------------------------------------------
// O campo `status` é só um espelho: quem manda é `deriveNcStatus()`, aplicada
// no fim deste arquivo e outra vez a cada alteração feita pela store.

/** `[tipo, o quê, responsável, prazo em dias, concluída há N dias, evidência]` */
type ActionSeed = [Action['kind'], string, number, number, number | null, string]

interface NcSeed {
  id: number
  title: string
  description: string
  processId: number
  origin: Nc['origin']
  severity: Nc['severity']
  openedAgo: number
  dueIn: number
  openedById: number | null
  anonymous: boolean
  location: string
  evidence: string
  whys: string[]
  cause: Nc['causeCategory']
  actions: ActionSeed[]
  /** `[verificada há N dias, eficaz, nota]` */
  eff: [number, boolean, string] | null
  auditId: number | null
}

const NC_SEEDS: NcSeed[] = [
  // ---- Abertas: registro feito, análise ainda não começou ----
  {
    id: 1,
    title: 'Peça entregue com rebarba na face usinada',
    description:
      'O cliente recusou 42 peças do lote 8841 por rebarba na face de apoio. As peças passaram pela inspeção final sem apontamento.',
    processId: 4, origin: 'cliente', severity: 'alta', openedAgo: 4, dueIn: 26,
    openedById: 2, anonymous: false,
    location: 'Célula de usinagem 2 — lote 8841',
    evidence: 'Relatório de recusa do cliente e 6 peças devolvidas para análise.',
    whys: [], cause: null, actions: [], eff: null, auditId: null,
  },
  {
    id: 2,
    title: 'Vazamento de fluido de corte no piso da célula 2',
    description:
      'Poça de fluido embaixo do centro de usinagem, com risco de escorregão na passagem entre as máquinas. O reservatório parece estar transbordando no ciclo de retorno.',
    processId: 6, origin: 'publico', severity: 'media', openedAgo: 2, dueIn: 28,
    openedById: null, anonymous: true,
    location: 'Célula de usinagem 2 — CNC-04',
    evidence: 'Foto enviada pelo formulário público de reporte.',
    whys: [], cause: null, actions: [], eff: null, auditId: null,
  },
  {
    id: 3,
    title: 'Lote recebido sem certificado de matéria-prima',
    description:
      'A corrida 55-2214 do aço SAE 1045 chegou sem o certificado de composição. O material foi identificado e segregado no recebimento.',
    processId: 3, origin: 'fornecedor', severity: 'alta', openedAgo: 6, dueIn: 24,
    openedById: 23, anonymous: false,
    location: 'Área de recebimento — palete 12',
    evidence: 'Nota fiscal 44.812 sem anexo de certificado; registro da IT-02 em branco.',
    whys: [], cause: null, actions: [], eff: null, auditId: null,
  },
  {
    id: 4,
    title: 'Etiqueta de lote ilegível depois da lavagem das peças',
    description:
      'A identificação do lote sai borrada quando a caixa passa pela lavadora, o que obriga a conferir a rastreabilidade pelo romaneio.',
    processId: 4, origin: 'processo', severity: 'baixa', openedAgo: 9, dueIn: 51,
    openedById: 13, anonymous: false,
    location: 'Lavadora — saída da célula 3',
    evidence: 'Duas etiquetas ilegíveis retiradas das caixas do lote 8903.',
    whys: [], cause: null, actions: [], eff: null, auditId: null,
  },
  {
    id: 5,
    title: 'Carregamento fora da janela combinada com o cliente',
    description:
      'O veículo chegou para coleta às 7h, mas o carregamento só começou às 11h40 por falta de conferência do romaneio.',
    processId: 7, origin: 'publico', severity: 'media', openedAgo: 3, dueIn: 27,
    openedById: 25, anonymous: false,
    location: 'Doca de expedição',
    evidence: 'Registro de portaria com entrada às 7h02 e saída às 13h15.',
    whys: [], cause: null, actions: [], eff: null, auditId: null,
  },

  // ---- Em análise: causa em investigação, sem plano de ação ----
  {
    id: 6,
    title: 'Divergência dimensional na cota 12,50 mm do item 7743',
    description:
      'Três peças do lote 8790 saíram com 12,58 mm na cota controlada, acima da tolerância de mais ou menos 0,02 mm.',
    processId: 4, origin: 'processo', severity: 'alta', openedAgo: 21, dueIn: 9,
    openedById: 5, anonymous: false,
    location: 'Célula de usinagem 1 — CNC-02',
    evidence: 'Relatório dimensional 8790-03 e registro de inspeção por amostragem.',
    whys: [
      'As peças saíram acima da tolerância na cota de 12,50 mm.',
      'A ferramenta de acabamento estava com desgaste além do previsto.',
    ],
    cause: null, actions: [], eff: null, auditId: null,
  },
  {
    id: 7,
    title: 'Embalagem chegou molhada na entrega do cliente Agrimec',
    description:
      'Duas caixas do romaneio 4471 chegaram encharcadas e com oxidação superficial em parte das peças.',
    processId: 7, origin: 'cliente', severity: 'media', openedAgo: 18, dueIn: 12,
    openedById: 24, anonymous: false,
    location: 'Transporte — rota Jundiaí/Piracicaba',
    evidence: 'Fotos do recebimento do cliente e canhoto com ressalva.',
    whys: [
      'As caixas chegaram molhadas ao cliente.',
      'A carga ficou exposta à chuva durante a espera na doca.',
      'A lona do veículo estava rasgada e não foi conferida no carregamento.',
    ],
    cause: 'meio-ambiente', actions: [], eff: null, auditId: null,
  },
  {
    id: 8,
    title: 'Paquímetro em uso na inspeção final com calibração vencida',
    description:
      'O paquímetro PQ-118 seguia em uso na bancada de inspeção com o certificado vencido há 40 dias, medindo lotes já liberados.',
    processId: 5, origin: 'auditoria', severity: 'alta', openedAgo: 120, dueIn: -90,
    openedById: 4, anonymous: false,
    location: 'Bancada de inspeção final',
    evidence: 'Certificado 2210-118 vencido e etiqueta de calibração desatualizada no instrumento.',
    whys: [
      'O instrumento foi usado com a calibração vencida.',
      'A etiqueta do instrumento não foi conferida antes do uso.',
      'O controle de validade está numa planilha que ninguém abre no dia a dia.',
      'Não existe aviso automático de vencimento para o inspetor.',
    ],
    cause: 'medida', actions: [], eff: null, auditId: 4,
  },
  {
    id: 9,
    title: 'Pedido aceito sem análise crítica registrada',
    description:
      'O pedido 9912 entrou em produção sem o registro de análise crítica exigido pela PQ-08, e o prazo prometido não foi confirmado com a programação.',
    processId: 1, origin: 'processo', severity: 'media', openedAgo: 14, dueIn: 16,
    openedById: 2, anonymous: false,
    location: 'Comercial — proposta 9912',
    evidence: 'Pasta do pedido sem o formulário de análise crítica preenchido.',
    whys: ['O pedido entrou em produção sem análise crítica registrada.'],
    cause: null, actions: [], eff: null, auditId: null,
  },
  {
    id: 10,
    title: 'Operador assumiu a CNC-04 sem qualificação registrada',
    description:
      'Um operador do turno da noite assumiu o centro de usinagem sem o registro de qualificação para o equipamento na matriz de competência.',
    processId: 8, origin: 'processo', severity: 'alta', openedAgo: 26, dueIn: 4,
    openedById: 4, anonymous: false,
    location: 'Célula de usinagem 2 — turno 3',
    evidence: 'Escala do turno cruzada com a matriz de competência de março.',
    whys: [
      'O operador assumiu a máquina sem qualificação registrada.',
      'A escala foi remontada às pressas por causa de um afastamento.',
      'A supervisão não tem a matriz de competência à mão na hora de montar a escala.',
      'A matriz só existe no arquivo do RH, atualizada uma vez por mês.',
      'Nunca foi definido quem confere a qualificação antes de publicar a escala.',
    ],
    cause: 'mao-de-obra', actions: [], eff: null, auditId: null,
  },
  {
    id: 11,
    title: 'Lote de tratamento térmico com dureza abaixo do especificado',
    description:
      'O laudo do fornecedor apontou 38 HRC no lote 3312, abaixo dos 42 a 46 HRC exigidos no desenho.',
    processId: 3, origin: 'fornecedor', severity: 'alta', openedAgo: 33, dueIn: -3,
    openedById: 23, anonymous: false,
    location: 'Recebimento — lote 3312 (fornecedor Têmpera Vale)',
    evidence: 'Laudo de dureza do fornecedor e ensaio de contraprova do laboratório interno.',
    whys: [
      'O lote voltou do tratamento térmico com dureza abaixo do especificado.',
      'O forno do fornecedor operou com o ciclo de revenimento mais longo que o padrão.',
    ],
    cause: 'material', actions: [], eff: null, auditId: null,
  },
  {
    id: 12,
    title: 'Ruído acima do esperado no exaustor da célula 3',
    description:
      'O exaustor passou a apresentar ruído alto e trepidação no início do turno, o que sugere folga no mancal.',
    processId: 6, origin: 'publico', severity: 'baixa', openedAgo: 11, dueIn: 49,
    openedById: null, anonymous: true,
    location: 'Célula de usinagem 3 — exaustor EX-03',
    evidence: 'Reporte anônimo pelo formulário público, com registro do horário.',
    whys: ['O exaustor está com ruído e trepidação fora do normal.'],
    cause: null, actions: [], eff: null, auditId: null,
  },

  // ---- Em ação: plano aberto, com prazos correndo (alguns vencidos) ----
  {
    id: 13,
    title: 'Refugo acima da meta na família de flanges',
    description:
      'O índice de refugo da família FL-200 chegou a 3,8% no mês, contra a meta de 1,5%, concentrado no acabamento do diâmetro interno.',
    processId: 4, origin: 'processo', severity: 'alta', openedAgo: 48, dueIn: -18,
    openedById: 5, anonymous: false,
    location: 'Célula de usinagem 1 — família FL-200',
    evidence: 'Relatório mensal de refugo por família e 18 peças refugadas separadas.',
    whys: [
      'O refugo da família FL-200 passou de duas vezes a meta.',
      'O diâmetro interno sai fora de tolerância no fim da vida da ferramenta.',
      'A troca de ferramenta é feita por percepção do operador, não por contagem de peças.',
      'O plano de controle não define o intervalo de troca por quantidade produzida.',
      'A revisão do plano de controle não incluiu a família FL-200 depois da mudança de insumo.',
    ],
    cause: 'metodo',
    actions: [
      ['contencao', 'Inspecionar 100% do estoque em processo da família FL-200 antes da liberação.', 5, -40, 41, 'Registro de inspeção 100% anexado à ordem 8814.'],
      ['corretiva', 'Definir intervalo de troca de ferramenta por contagem de peças e incluir no plano de controle.', 8, -12, null, ''],
      ['preventiva', 'Estender o critério de troca por contagem às demais famílias usinadas na célula 1.', 8, 22, null, ''],
    ],
    eff: null, auditId: null,
  },
  {
    id: 14,
    title: 'Registros de inspeção final sem assinatura do inspetor',
    description:
      'Seis registros de liberação do mês estavam sem a assinatura do responsável, contrariando o critério da IT-03.',
    processId: 5, origin: 'auditoria', severity: 'media', openedAgo: 118, dueIn: -58,
    openedById: 4, anonymous: false,
    location: 'Inspeção final — registros de maio',
    evidence: 'Seis formulários FR-04 sem assinatura, apontados no checklist da auditoria interna.',
    whys: [
      'Seis registros de liberação ficaram sem assinatura.',
      'O inspetor preenche o formulário em papel e assina só no fim do turno.',
      'No fim do turno o formulário já foi arquivado por outra pessoa.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Recuperar e assinar os seis registros pendentes com o inspetor responsável.', 5, -80, 82, 'Registros regularizados e arquivados na pasta de maio.'],
      ['preventiva', 'Migrar o registro de liberação para o formulário digital com assinatura no ato.', 6, -30, null, ''],
    ],
    eff: null, auditId: 4,
  },
  {
    id: 15,
    title: 'Peça expedida com nota fiscal de outro cliente',
    description:
      'A caixa do romaneio 4502 saiu com a nota do cliente Metalex, mas com peças do pedido da Agrimec. O erro foi identificado na conferência do cliente.',
    processId: 7, origin: 'cliente', severity: 'critica', openedAgo: 30, dueIn: 0,
    openedById: 24, anonymous: false,
    location: 'Doca de expedição — romaneio 4502',
    evidence: 'Nota 44.902 e foto da etiqueta da caixa enviada pelo cliente.',
    whys: [
      'A carga saiu com nota fiscal de outro cliente.',
      'As duas cargas estavam paradas na mesma posição da doca.',
      'A posição da doca não tem identificação por pedido.',
      'A IT-05 não prevê marcação de posição para carga em espera.',
    ],
    cause: 'metodo',
    actions: [
      ['contencao', 'Refazer a expedição das duas cargas e comunicar formalmente os dois clientes.', 24, -25, 26, 'Carga corrigida no mesmo dia e e-mail de retorno arquivado.'],
      ['corretiva', 'Marcar as posições da doca por pedido e conferir a nota contra a etiqueta antes do fechamento.', 24, 5, null, ''],
      ['preventiva', 'Incluir a dupla conferência de nota e etiqueta na revisão da IT-05.', 1, 20, null, ''],
    ],
    eff: null, auditId: null,
  },
  {
    id: 16,
    title: 'Plano de manutenção preventiva atrasado em quatro máquinas',
    description:
      'Quatro equipamentos críticos estão com a preventiva vencida há mais de 60 dias, e o indicador de atendimento ao plano caiu para 76%.',
    processId: 6, origin: 'processo', severity: 'alta', openedAgo: 40, dueIn: -10,
    openedById: 10, anonymous: false,
    location: 'Manutenção — CNC-01, CNC-04, TRN-05 e RET-02',
    evidence: 'Relatório do plano preventivo com quatro ordens vencidas.',
    whys: [
      'Quatro máquinas ficaram com a preventiva vencida.',
      'A equipe de manutenção passou o mês atendendo corretivas.',
      'As corretivas cresceram porque o preventivo já vinha atrasado do trimestre anterior.',
      'O plano foi montado com a equipe completa, mas duas vagas seguem abertas.',
    ],
    cause: 'mao-de-obra',
    actions: [
      ['corretiva', 'Contratar apoio externo para zerar as quatro preventivas vencidas.', 10, -25, null, ''],
      ['preventiva', 'Repactuar o plano preventivo com a capacidade real da equipe e revisar mensalmente.', 10, 15, null, ''],
    ],
    eff: null, auditId: null,
  },
  {
    id: 17,
    title: 'Desenho revisão 5 liberado na produção sem aprovação da alteração',
    description:
      'A célula 1 recebeu o desenho do item 4410 na revisão 5 sem o registro de aprovação da alteração de engenharia exigido pela PQ-09.',
    processId: 2, origin: 'auditoria', severity: 'alta', openedAgo: 3, dueIn: 27,
    openedById: 6, anonymous: false,
    location: 'Engenharia de produto — item 4410',
    evidence: 'Desenho revisão 5 no posto e lista mestra sem o registro de aprovação.',
    whys: [
      'O desenho foi liberado para a produção sem aprovação registrada.',
      'A alteração foi combinada por telefone com o cliente e enviada direto ao chão de fábrica.',
      'O fluxo de aprovação não é obrigatório no envio de desenho.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Regularizar a aprovação da revisão 5 e conferir os lotes produzidos com o desenho anterior.', 8, 10, null, ''],
      ['preventiva', 'Bloquear a liberação de desenho sem aprovação registrada na lista mestra.', 9, 25, null, ''],
    ],
    eff: null, auditId: 6,
  },
  {
    id: 18,
    title: 'Instrumento de medição sem identificação de calibração',
    description:
      'Dois relógios comparadores em uso na célula 3 estavam sem etiqueta de calibração, impedindo confirmar a validade no posto.',
    processId: 5, origin: 'processo', severity: 'media', openedAgo: 20, dueIn: 10,
    openedById: 7, anonymous: false,
    location: 'Célula de usinagem 3 — bancada de processo',
    evidence: 'Fotos dos dois instrumentos sem etiqueta e inventário de calibração.',
    whys: [
      'Dois instrumentos estavam sem identificação de calibração.',
      'A etiqueta se solta com o contato do fluido de corte.',
    ],
    cause: 'material',
    actions: [
      ['corretiva', 'Reidentificar os dois instrumentos e conferir o inventário completo da célula 3.', 7, 3, null, ''],
      ['preventiva', 'Trocar o modelo de etiqueta por uma resistente a fluido de corte.', 7, 18, null, ''],
    ],
    eff: null, auditId: null,
  },
  {
    id: 19,
    title: 'Atraso recorrente de entrega no cliente Agrimec',
    description:
      'Três das últimas cinco entregas ao cliente saíram com atraso médio de dois dias, e a pontualidade do mês caiu para 90%.',
    processId: 7, origin: 'cliente', severity: 'alta', openedAgo: 36, dueIn: -6,
    openedById: 2, anonymous: false,
    location: 'Logística — carteira Agrimec',
    evidence: 'Comparativo de data prometida e data de entrega das cinco últimas remessas.',
    whys: [
      'As entregas do cliente estão saindo com atraso.',
      'A produção libera o lote perto do fim da janela de coleta.',
      'A programação da produção usa o prazo comercial, não o prazo de expedição.',
      'O prazo do pedido é fechado sem descontar o tempo de embalagem e coleta.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Recalcular o prazo comercial descontando embalagem e coleta na análise crítica do pedido.', 2, -8, null, ''],
      ['corretiva', 'Antecipar a liberação do lote da carteira Agrimec em um dia útil.', 11, -2, 4, 'Programação alterada na semana 34, com registro na reunião de produção.'],
      ['preventiva', 'Revisar a PQ-08 para incluir o tempo de expedição no prazo prometido.', 2, 24, null, ''],
    ],
    eff: null, auditId: null,
  },
  {
    id: 20,
    title: 'Material reprovado sem segregação na área de recebimento',
    description:
      'Dois paletes reprovados na inspeção de recebimento estavam junto ao estoque liberado, sem identificação de bloqueio.',
    processId: 3, origin: 'auditoria', severity: 'media', openedAgo: 238, dueIn: -208,
    openedById: 6, anonymous: false,
    location: 'Área de recebimento — corredor B',
    evidence: 'Fotos dos dois paletes sem identificação, registradas na auditoria interna.',
    whys: [
      'Material reprovado ficou junto do estoque liberado.',
      'A área de bloqueio estava ocupada por embalagem retornável.',
      'A área de bloqueio não tem tamanho definido no leiaute.',
    ],
    cause: 'meio-ambiente',
    actions: [
      ['contencao', 'Identificar e mover os dois paletes para a área de bloqueio no mesmo dia.', 23, -230, 236, 'Registro fotográfico do material bloqueado e identificado.'],
      ['corretiva', 'Redefinir a área de bloqueio no leiaute do recebimento, com demarcação no piso.', 23, -180, null, ''],
    ],
    eff: null, auditId: 2,
  },
  {
    id: 21,
    title: 'Falta de registro de temperatura no tratamento superficial',
    description:
      'O registro de temperatura do banho de fosfatização ficou em branco em quatro turnos, impedindo comprovar o processo dos lotes tratados.',
    processId: 4, origin: 'processo', severity: 'media', openedAgo: 95, dueIn: -35,
    openedById: 5, anonymous: false,
    location: 'Tratamento superficial — banho 2',
    evidence: 'Planilha de acompanhamento com quatro turnos sem preenchimento.',
    whys: [
      'O registro de temperatura ficou em branco em quatro turnos.',
      'O operador anota a temperatura no fim do turno, de memória.',
      'O termômetro fica longe do posto de trabalho.',
    ],
    cause: 'maquina',
    actions: [
      ['corretiva', 'Instalar indicador de temperatura visível no posto do banho 2.', 10, -60, 58, 'Nota fiscal do indicador e foto da instalação.'],
      ['preventiva', 'Treinar os três turnos no preenchimento por hora do registro de processo.', 4, -45, 44, 'Lista de presença dos três turnos.'],
    ],
    eff: [12, false, 'Dois turnos voltaram a deixar o registro incompleto na semana seguinte. A ação não sustentou o resultado; é preciso rever o método de registro.'],
    auditId: null,
  },

  // ---- Aguardando eficácia: plano concluído, verificação pendente ----
  {
    id: 22,
    title: 'Troca de ferramenta fora do intervalo previsto gerando refugo',
    description:
      'O refugo por acabamento subiu na célula 4 depois que a troca de ferramenta passou a ser feita fora do intervalo do plano de controle.',
    processId: 4, origin: 'processo', severity: 'alta', openedAgo: 74, dueIn: -14,
    openedById: 5, anonymous: false,
    location: 'Célula de usinagem 4 — CNC-07',
    evidence: 'Histórico de refugo por turno e registro de troca de ferramenta.',
    whys: [
      'O refugo por acabamento subiu na célula 4.',
      'A ferramenta ficou em uso além do intervalo previsto.',
      'O contador de peças da máquina estava desabilitado.',
      'O contador foi zerado numa manutenção e não voltou a ser configurado.',
    ],
    cause: 'maquina',
    actions: [
      ['corretiva', 'Reconfigurar o contador de peças da CNC-07 e conferir nas demais máquinas da célula.', 10, -50, 47, 'Ordem de serviço 2291 concluída, com teste de contagem.'],
      ['preventiva', 'Incluir a conferência do contador na liberação de equipamento após manutenção.', 10, -35, 31, 'PQ-10 revisada com o item de verificação incluído.'],
    ],
    eff: null, auditId: null,
  },
  {
    id: 23,
    title: 'Romaneio conferido por uma só pessoa',
    description:
      'A conferência do romaneio vinha sendo feita por um único conferente, contrariando a dupla checagem prevista na IT-05.',
    processId: 7, origin: 'auditoria', severity: 'media', openedAgo: 58, dueIn: 2,
    openedById: 7, anonymous: false,
    location: 'Expedição — conferência de carga',
    evidence: 'Cinco romaneios do período com uma única assinatura de conferência.',
    whys: [
      'O romaneio foi conferido por uma pessoa só.',
      'O segundo conferente foi remanejado para o inventário.',
      'O remanejamento não considerou a exigência de dupla conferência.',
    ],
    cause: 'mao-de-obra',
    actions: [
      ['corretiva', 'Recompor a dupla de conferência na expedição em todos os turnos.', 24, -40, 38, 'Escala de expedição atualizada e publicada.'],
      ['preventiva', 'Bloquear o fechamento do romaneio sem as duas assinaturas no sistema.', 25, -20, 16, 'Campo obrigatório configurado e testado com dois romaneios.'],
    ],
    eff: null, auditId: 5,
  },
  {
    id: 24,
    title: 'Cliente recebeu peça com oxidação superficial',
    description:
      'O cliente Metalex recusou 120 peças por oxidação leve na superfície usinada, aparecida durante o transporte.',
    processId: 7, origin: 'cliente', severity: 'alta', openedAgo: 86, dueIn: -26,
    openedById: 2, anonymous: false,
    location: 'Expedição — romaneio 4388',
    evidence: 'Fotos do recebimento do cliente e amostra de 6 peças devolvidas.',
    whys: [
      'As peças chegaram ao cliente com oxidação superficial.',
      'O óleo protetivo aplicado não cobriu toda a superfície usinada.',
      'A aplicação era feita por borrifador manual, sem padrão de cobertura.',
      'A IT-05 não definia o método nem a quantidade de protetivo por peça.',
    ],
    cause: 'metodo',
    actions: [
      ['contencao', 'Reprocessar e reenviar as 120 peças recusadas com nova proteção.', 24, -70, 72, 'Romaneio 4402 com aceite do cliente.'],
      ['corretiva', 'Padronizar a aplicação do protetivo por imersão, com tempo definido.', 8, -50, 52, 'IT-05 revisada e treinamento aplicado na expedição.'],
      ['preventiva', 'Incluir teste de névoa salina por amostragem nas famílias expostas ao transporte longo.', 5, -30, 27, 'Dois ensaios realizados no laboratório parceiro, com laudo arquivado.'],
    ],
    eff: null, auditId: null,
  },
  {
    id: 25,
    title: 'Operador com treinamento de NR-12 vencido em operação',
    description:
      'Dois operadores do turno 2 seguiam operando centro de usinagem com o treinamento de segurança em máquinas vencido há mais de 90 dias.',
    processId: 8, origin: 'processo', severity: 'critica', openedAgo: 64, dueIn: -4,
    openedById: 4, anonymous: false,
    location: 'Célula de usinagem 3 — turno 2',
    evidence: 'Matriz de competência cruzada com a escala do turno 2.',
    whys: [
      'Dois operadores atuaram com o treinamento de NR-12 vencido.',
      'A reciclagem estava prevista para o semestre anterior e não foi realizada.',
      'O plano anual de treinamento não foi refeito depois do corte de orçamento.',
      'Ninguém acompanha o vencimento dos treinamentos fora da revisão anual da matriz.',
    ],
    cause: 'mao-de-obra',
    actions: [
      ['contencao', 'Afastar os dois operadores da operação autônoma até a reciclagem.', 11, -60, 61, 'Registro de remanejamento assinado pela supervisão.'],
      ['corretiva', 'Aplicar a reciclagem de NR-12 nos dois operadores e nos demais com vencimento no trimestre.', 4, -30, 26, 'Certificados dos oito participantes arquivados.'],
    ],
    eff: null, auditId: null,
  },
  {
    id: 26,
    title: 'Divergência entre plano de controle e instrução de inspeção',
    description:
      'O plano de controle do item 4410 exigia ensaio de dureza por amostragem que não constava na instrução de inspeção final.',
    processId: 5, origin: 'processo', severity: 'media', openedAgo: 100, dueIn: -40,
    openedById: 7, anonymous: false,
    location: 'Inspeção final — item 4410',
    evidence: 'Plano de controle revisão 4 comparado com a IT-03 revisão 3.',
    whys: [
      'O ensaio previsto no plano de controle não era executado na inspeção final.',
      'A instrução de inspeção não foi atualizada junto com o plano de controle.',
      'A revisão do plano de controle não dispara revisão dos documentos ligados.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Atualizar a IT-03 com o ensaio de dureza por amostragem e treinar a inspeção.', 5, -70, 66, 'IT-03 revisão 4 aprovada e lista de presença do treinamento.'],
      ['preventiva', 'Incluir a lista de documentos ligados no cabeçalho de cada plano de controle.', 8, -45, 43, 'Modelo de plano de controle atualizado na lista mestra.'],
    ],
    eff: null, auditId: null,
  },
  {
    id: 27,
    title: 'Fornecedor sem reavaliação anual documentada',
    description:
      'Dois fornecedores críticos seguiam ativos sem a reavaliação anual exigida pela PQ-07.',
    processId: 3, origin: 'processo', severity: 'media', openedAgo: 110, dueIn: -50,
    openedById: 23, anonymous: false,
    location: 'Suprimentos — cadastro de fornecedores',
    evidence: 'Cadastro dos dois fornecedores com a última avaliação de 26 meses atrás.',
    whys: [
      'Dois fornecedores críticos ficaram sem reavaliação anual.',
      'A reavaliação depende de puxar os dados de aprovação de lote manualmente.',
      'A rotina de reavaliação não tem data fixa no calendário do processo.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Reavaliar os dois fornecedores com base no índice de aprovação de lote dos últimos 12 meses.', 23, -80, 76, 'Fichas de reavaliação assinadas e arquivadas.'],
      ['preventiva', 'Fixar a reavaliação no calendário do processo, sempre no primeiro mês do semestre.', 23, -55, 51, 'Calendário do processo publicado com a rotina incluída.'],
    ],
    eff: null, auditId: null,
  },

  // ---- Encerradas: eficácia verificada e comprovada ----
  {
    id: 28,
    title: 'Trinca detectada na inspeção final do item 2208',
    description:
      'Peças do lote 8611 apresentaram trinca na região do rasgo de chaveta, identificada por ensaio visual com líquido penetrante.',
    processId: 4, origin: 'processo', severity: 'critica', openedAgo: 200, dueIn: -170,
    openedById: 5, anonymous: false,
    location: 'Inspeção final — lote 8611',
    evidence: 'Laudo de líquido penetrante e 4 peças segregadas para análise.',
    whys: [
      'Peças do lote apresentaram trinca no rasgo de chaveta.',
      'O avanço da fresa estava acima do parâmetro do plano de processo.',
      'O programa CNC usado era uma cópia antiga, sem a correção de avanço.',
      'Os programas ficavam em pasta compartilhada, sem controle de versão.',
    ],
    cause: 'maquina',
    actions: [
      ['contencao', 'Bloquear o lote 8611 e inspecionar 100% das peças em estoque.', 5, -190, 192, 'Registro de bloqueio e relatório de inspeção 100%.'],
      ['corretiva', 'Publicar os programas CNC em repositório com versão e liberar só o programa aprovado.', 8, -170, 168, 'Repositório publicado e acesso configurado por célula.'],
      ['preventiva', 'Conferir o número da versão do programa na abertura de cada setup.', 11, -150, 149, 'IT-01 revisada com o item de conferência.'],
    ],
    eff: [120, true, 'Nenhuma reincidência em 5 lotes seguintes da mesma família e nenhuma divergência de versão de programa nos últimos 60 dias.'],
    auditId: null,
  },
  {
    id: 29,
    title: 'Quantidade a menor na entrega do cliente Metalex',
    description:
      'A entrega do romaneio 4290 saiu com 40 peças a menos que o pedido, identificado na conferência do cliente.',
    processId: 7, origin: 'cliente', severity: 'media', openedAgo: 175, dueIn: -145,
    openedById: 24, anonymous: false,
    location: 'Expedição — romaneio 4290',
    evidence: 'Divergência entre a nota fiscal e a contagem do cliente, com foto das caixas.',
    whys: [
      'A carga saiu com quantidade menor que a pedida.',
      'A contagem foi feita por caixa cheia, e uma caixa estava incompleta.',
      'Não havia critério de conferência para caixa fracionada.',
    ],
    cause: 'metodo',
    actions: [
      ['contencao', 'Enviar a diferença de 40 peças em remessa complementar no dia seguinte.', 24, -170, 172, 'Romaneio 4293 com aceite do cliente.'],
      ['corretiva', 'Definir etiqueta específica e conferência unitária para caixa fracionada.', 24, -150, 152, 'IT-05 revisada e etiqueta amarela em uso.'],
    ],
    eff: [110, true, 'Nenhuma divergência de quantidade nas 14 remessas seguintes.'],
    auditId: null,
  },
  {
    id: 30,
    title: 'Instrução de trabalho desatualizada em uso na célula 4',
    description:
      'A célula 4 operava com a IT-01 na revisão 3.0 enquanto a revisão vigente era a 4.0, com mudança no critério de primeira peça.',
    processId: 4, origin: 'auditoria', severity: 'media', openedAgo: 298, dueIn: -268,
    openedById: 5, anonymous: false,
    location: 'Célula de usinagem 4 — posto de setup',
    evidence: 'Cópia da IT-01 revisão 3.0 encontrada no posto durante a auditoria.',
    whys: [
      'O posto operava com uma revisão antiga da instrução.',
      'A revisão nova foi distribuída por e-mail, sem recolher a cópia antiga.',
      'A PQ-01 não previa comprovação de recolhimento da versão obsoleta.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Recolher todas as cópias obsoletas da IT-01 e substituir pela revisão vigente.', 5, -290, 292, 'Lista de recolhimento assinada por posto.'],
      ['preventiva', 'Incluir na PQ-01 a comprovação de recolhimento antes de fechar a distribuição.', 1, -270, 271, 'PQ-01 revisão 5.0 aprovada e publicada.'],
    ],
    eff: [200, true, 'Auditoria de acompanhamento não encontrou nenhuma cópia obsoleta em circulação nos oito postos verificados.'],
    auditId: 1,
  },
  {
    id: 31,
    title: 'Item novo liberado sem plano de amostragem definido',
    description:
      'O item 5120 entrou em produção seriada sem plano de amostragem na inspeção final, e o primeiro lote foi liberado por conferência visual.',
    processId: 5, origin: 'processo', severity: 'alta', openedAgo: 160, dueIn: -130,
    openedById: 7, anonymous: false,
    location: 'Inspeção final — item 5120',
    evidence: 'Ordem 8702 liberada sem registro dimensional por amostragem.',
    whys: [
      'O item entrou em produção sem plano de amostragem.',
      'A engenharia liberou o processo antes de o plano de controle ficar pronto.',
      'A liberação de item novo não tinha lista de verificação obrigatória.',
    ],
    cause: 'metodo',
    actions: [
      ['contencao', 'Inspecionar 100% do primeiro lote do item 5120 antes da expedição.', 7, -155, 156, 'Relatório de inspeção 100% arquivado na ordem 8702.'],
      ['corretiva', 'Criar lista de verificação obrigatória para liberação de item novo.', 8, -135, 133, 'Formulário FR-05 aprovado e em uso nos dois últimos lançamentos.'],
    ],
    eff: [90, true, 'Os quatro itens lançados depois disso entraram com plano de controle e plano de amostragem aprovados antes do primeiro lote.'],
    auditId: null,
  },
  {
    id: 32,
    title: 'Furo fora de posição no item 4410',
    description:
      'Peças do lote 8655 saíram com o furo de fixação deslocado 0,3 mm, reprovadas no dispositivo de verificação do cliente.',
    processId: 4, origin: 'processo', severity: 'alta', openedAgo: 145, dueIn: -115,
    openedById: 5, anonymous: false,
    location: 'Célula de usinagem 1 — lote 8655',
    evidence: 'Relatório do dispositivo de verificação e 8 peças reprovadas.',
    whys: [
      'O furo saiu deslocado em relação ao desenho.',
      'O dispositivo de fixação estava com folga no batente.',
      'O batente sofreu desgaste e não estava no plano de verificação periódica.',
      'O inventário de dispositivos não previa verificação dimensional periódica.',
    ],
    cause: 'maquina',
    actions: [
      ['contencao', 'Segregar o lote 8655 e verificar 100% das peças no dispositivo.', 5, -140, 141, 'Registro de segregação e relatório de verificação.'],
      ['corretiva', 'Recuperar o batente do dispositivo e registrar a verificação dimensional.', 10, -125, 123, 'Ordem de serviço 2188 com laudo dimensional do dispositivo.'],
      ['preventiva', 'Incluir os dispositivos de fixação no plano de verificação periódica dos instrumentos.', 7, -110, 108, 'Inventário de calibração ampliado com 14 dispositivos.'],
    ],
    eff: [70, true, 'Nenhuma peça reprovada por posição de furo nos 9 lotes seguintes do item 4410.'],
    auditId: null,
  },
  {
    id: 33,
    title: 'Extintor obstruído por embalagem na área de expedição',
    description:
      'O acesso a um extintor da expedição estava bloqueado por paletes de embalagem retornável.',
    processId: 7, origin: 'publico', severity: 'baixa', openedAgo: 130, dueIn: -100,
    openedById: null, anonymous: true,
    location: 'Expedição — corredor de saída',
    evidence: 'Foto anexada ao reporte público, com o extintor atrás dos paletes.',
    whys: [
      'O acesso ao extintor estava bloqueado.',
      'A embalagem retornável ficou parada no corredor por falta de espaço no depósito.',
      'O depósito de embalagem não comporta o volume atual de retornáveis.',
    ],
    cause: 'meio-ambiente',
    actions: [
      ['contencao', 'Liberar o acesso ao extintor no mesmo dia e demarcar a área de circulação.', 24, -128, 129, 'Foto do corredor liberado e demarcação pintada.'],
      ['corretiva', 'Definir área externa coberta para a embalagem retornável.', 24, -110, 112, 'Área definida no leiaute e em uso desde então.'],
    ],
    eff: [60, true, 'Inspeção de segurança mensal não encontrou nova obstrução em três verificações seguidas.'],
    auditId: null,
  },
  {
    id: 34,
    title: 'Lote entregue sem o relatório dimensional exigido pelo cliente',
    description:
      'O cliente Metalex exige relatório dimensional por lote; a remessa 4331 saiu sem o documento anexado.',
    processId: 5, origin: 'cliente', severity: 'media', openedAgo: 118, dueIn: -88,
    openedById: 2, anonymous: false,
    location: 'Inspeção final — remessa 4331',
    evidence: 'E-mail do cliente cobrando o relatório e romaneio sem anexo.',
    whys: [
      'A remessa saiu sem o relatório dimensional.',
      'O requisito do cliente não estava na instrução de inspeção do item.',
      'O requisito ficou registrado apenas no contrato comercial.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Enviar o relatório do lote 4331 e incluir o requisito na instrução de inspeção do item.', 7, -112, 114, 'Relatório enviado e IT-03 atualizada com o requisito do cliente.'],
      ['preventiva', 'Transferir os requisitos específicos de cliente do contrato para o plano de controle.', 8, -95, 92, 'Plano de controle das três famílias do cliente atualizado.'],
    ],
    eff: [55, true, 'As 11 remessas seguintes do cliente saíram com o relatório anexado ao romaneio.'],
    auditId: null,
  },
  {
    id: 35,
    title: 'Falta de registro do treinamento de integração de novos operadores',
    description:
      'Três operadores admitidos no trimestre não tinham registro do treinamento de integração no sistema da qualidade.',
    processId: 8, origin: 'processo', severity: 'baixa', openedAgo: 190, dueIn: -160,
    openedById: 4, anonymous: false,
    location: 'Pessoas e competência — admissões do trimestre',
    evidence: 'Pasta dos três colaboradores sem a lista de presença da integração.',
    whys: [
      'Três admissões ficaram sem registro de integração.',
      'A integração foi feita, mas a lista ficou com o supervisor da área.',
      'Não havia prazo para devolver a lista de presença à qualidade.',
    ],
    cause: 'metodo',
    actions: [
      ['corretiva', 'Recuperar as três listas de presença e arquivar nas pastas dos colaboradores.', 4, -180, 182, 'Listas assinadas e digitalizadas.'],
      ['preventiva', 'Definir prazo de 5 dias para a devolução da lista de presença à qualidade.', 4, -165, 162, 'PQ-11 revisada com o prazo definido.'],
    ],
    eff: [140, true, 'As seis admissões seguintes tiveram a integração registrada dentro do prazo.'],
    auditId: null,
  },
]

function padWhys(list: string[]): string[] {
  const out = list.slice(0, 5)
  while (out.length < 5) out.push('')
  return out
}

let actionId = 0

const NC_LIST: Nc[] = NC_SEEDS.map((n) => ({
  id: n.id,
  code: 'NC-' + CURRENT_YEAR + '-' + String(n.id).padStart(3, '0'),
  title: n.title,
  description: n.description,
  processId: n.processId,
  origin: n.origin,
  severity: n.severity,
  status: 'aberta',
  openedAt: daysAgo(n.openedAgo),
  dueAt: daysAhead(n.dueIn),
  openedById: n.openedById,
  anonymous: n.anonymous,
  location: n.location,
  evidence: n.evidence,
  whys: padWhys(n.whys),
  causeCategory: n.cause,
  actions: n.actions.map(([kind, what, ownerId, dueIn, doneAgo, evidence]) => ({
    id: ++actionId,
    kind,
    what,
    ownerId,
    dueAt: daysAhead(dueIn),
    doneAt: doneAgo === null ? null : daysAgo(doneAgo),
    evidence,
  })),
  effectiveness: n.eff === null ? null : { checkedAt: daysAgo(n.eff[0]), ok: n.eff[1], note: n.eff[2] },
  auditId: n.auditId,
}))

/** O status nasce derivado — nunca escrito à mão na semente. */
export const NCS: Nc[] = NC_LIST.map((nc) => ({ ...nc, status: deriveNcStatus(nc) }))
