import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  Clock,
  CloudRain,
  Crosshair,
  Hand,
  Heart,
  HeartHandshake,
  HeartPulse,
  Hourglass,
  Layers,
  Leaf,
  Loader2,
  Lock,
  Phone,
  Quote,
  Repeat,
  RotateCcw,
  Scale,
  Smartphone,
  Sparkles,
  Sprout,
  Star,
  Stethoscope,
  Target,
  TrendingDown,
  Users,
  Wallet,
  X,
  Zap,
} from 'lucide-react'
import { cn } from '../lib/cn'
import { tapHaptic } from '../lib/haptics.js'
import { supabase } from '../lib/supabase.js'
import { ProvaDesafio } from './ProvaDesafio.jsx'

// ─────────────────────────────────────────────────────────────────────────────
// Jornada guiada de um desafio (avaliacao.formato = 'jornada').
//
// O conteúdo vem do banco (treinamentos.avaliacao.etapas): cada etapa tem uma
// ou mais "telas" (capa, história, infográfico, cards, mitos e verdades, ciclo,
// simulador, reflexão, guia, avaliação e encerramento). A pessoa avança uma
// tela por vez; as telas interativas liberam o "Continuar" quando a atividade
// é feita. As atividades formativas (perguntas da história, mitos, simulador)
// dão feedback na hora, no próprio app, e NADA é gravado.
//
// A avaliação final usa a prova do desafio (treinamentos.prova): cada resposta
// é conferida no servidor (conferir_questao, que não grava nada) e o envio
// final segue o fluxo de sempre (responder_prova): correção no servidor,
// progresso, pontos na carteira e limite diário. O gabarito não vem pro app.
//
// Só o número da tela alcançada fica no aparelho (localStorage), pra pessoa
// retomar de onde parou. Respostas e reflexões não são guardadas.
// ─────────────────────────────────────────────────────────────────────────────

const ICONES = {
  Brain,
  Clock,
  CloudRain,
  Crosshair,
  Hand,
  Heart,
  HeartHandshake,
  Hourglass,
  Leaf,
  Phone,
  Repeat,
  RotateCcw,
  Scale,
  Sparkles,
  Sprout,
  Stethoscope,
  Target,
  TrendingDown,
  Users,
  Wallet,
  Zap,
}
const Icone = ({ nome, ...p }) => {
  const C = ICONES[nome] || Sparkles
  return <C {...p} />
}

// telas que exigem uma ação antes de liberar o "Continuar"
const INTERATIVAS = new Set([
  'historia',
  'explorar',
  'cards',
  'mitos',
  'ciclo',
  'comparativo',
  'escolha',
  'perguntas',
  'prova',
])

function lerProgresso(chave) {
  try {
    const v = JSON.parse(localStorage.getItem(chave) || 'null')
    return Number.isInteger(v?.max) ? v.max : 0
  } catch {
    return 0
  }
}
function gravarProgresso(chave, max) {
  try {
    localStorage.setItem(chave, JSON.stringify({ max }))
  } catch {
    /* sem armazenamento: segue sem retomar */
  }
}
function limparProgresso(chave) {
  try {
    localStorage.removeItem(chave)
  } catch {
    /* ignora */
  }
}

// ═════════════════════════════ Componente principal ══════════════════════════
export function JornadaDesafio({
  treinoId,
  pontos = 0,
  config,
  prova,
  concluido,
  personalizar = (s) => s,
  onEnviarProva,
  onFinalizar,
  onFechar,
}) {
  const p = useCallback((s) => (typeof s === 'string' ? personalizar(s) : s), [personalizar])
  const etapas = useMemo(() => (Array.isArray(config?.etapas) ? config.etapas : []), [config])
  const telas = useMemo(
    () =>
      etapas.flatMap((e, ei) =>
        (e.telas || []).map((t, ti) => ({ ...t, _etapa: ei, _ti: ti, _nt: (e.telas || []).length })),
      ),
    [etapas],
  )
  const ultima = Math.max(0, telas.length - 1)
  const chave = `jornada:${treinoId}`

  const [idx, setIdx] = useState(() => (concluido ? 0 : Math.min(lerProgresso(chave), ultima)))
  const [maxIdx, setMaxIdx] = useState(() => (concluido ? ultima : Math.min(lerProgresso(chave), ultima)))
  const [feitas, setFeitas] = useState(() => new Set())
  const [acoes, setAcoes] = useState({}) // ação própria do rodapé (avaliação)
  const [aprovado, setAprovado] = useState(null) // { pontos } quando aprovou nesta sessão
  const scrollRef = useRef(null)

  const tela = telas[idx]
  const etapaAtual = tela ? tela._etapa : 0

  const pronta = (i) =>
    concluido || !!aprovado || i < maxIdx || feitas.has(i) || !INTERATIVAS.has(telas[i]?.tipo)

  const marcar = useCallback(
    (i) => setFeitas((s) => (s.has(i) ? s : new Set(s).add(i))),
    [],
  )
  const definirAcao = useCallback((i, a) => setAcoes((s) => ({ ...s, [i]: a })), [])

  const irPara = useCallback(
    (i) => {
      const alvo = Math.max(0, Math.min(ultima, i))
      setIdx(alvo)
      setMaxIdx((m) => {
        const novo = Math.max(m, alvo)
        if (!concluido) gravarProgresso(chave, novo)
        return novo
      })
    },
    [ultima, concluido, chave],
  )

  // volta pro topo a cada troca de tela
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [idx])

  function avancar() {
    if (!pronta(idx)) return
    tapHaptic()
    irPara(idx + 1)
  }

  function aoAprovar(pts) {
    setAprovado({ pontos: pts })
    limparProgresso(chave)
    irPara(idx + 1)
  }

  if (!telas.length) {
    return (
      <div className="flex-1 px-5 py-10 text-center text-sm text-muted">
        Conteúdo do desafio em preparação.
      </div>
    )
  }

  // rodapé: ação própria da tela (avaliação/encerramento) ou "Continuar"
  let acao = acoes[idx]
  if (tela.tipo === 'prova' && (concluido || aprovado)) acao = null
  if (tela.tipo === 'fim') {
    acao = aprovado
      ? { rotulo: 'Concluir desafio', onClick: () => onFinalizar?.(aprovado.pontos) }
      : { rotulo: 'Fechar', onClick: () => onFechar?.() }
  }
  const liberada = pronta(idx)
  const rotulo = tela.botao || (idx === 0 ? 'Começar' : 'Continuar')

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Barra de etapas */}
      <div className="shrink-0 border-b border-line px-5 pb-3 pt-3">
        <div className="hstack justify-between gap-3 text-[11px] font-semibold uppercase tracking-wide">
          <span className="text-muted">
            Etapa {String(etapaAtual + 1).padStart(2, '0')} de {String(etapas.length).padStart(2, '0')}
          </span>
          <span className="truncate text-accent">{etapas[etapaAtual]?.formato}</span>
        </div>
        <p className="mt-0.5 truncate font-display text-[15px] font-bold">{etapas[etapaAtual]?.titulo}</p>
        <div className="mt-2.5 flex gap-1">
          {etapas.map((e, ei) => {
            const inicio = telas.findIndex((t) => t._etapa === ei)
            const acessivel = inicio >= 0 && inicio <= maxIdx
            const feita = ei < etapaAtual || (concluido && ei !== etapaAtual)
            return (
              <button
                key={ei}
                type="button"
                disabled={!acessivel}
                onClick={() => acessivel && irPara(inicio)}
                aria-label={`Etapa ${ei + 1}: ${e.titulo}`}
                aria-current={ei === etapaAtual ? 'step' : undefined}
                className="flex-1 py-1"
              >
                <span
                  className={cn(
                    'block h-1.5 rounded-full transition-colors',
                    ei === etapaAtual ? 'bg-accent' : feita ? 'bg-accent/45' : 'bg-line',
                  )}
                />
              </button>
            )
          })}
        </div>
      </div>

      {/* Telas (as já visitadas ficam montadas pra guardar o estado da sessão) */}
      <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        {telas.map((t, i) =>
          i <= maxIdx ? (
            <div key={i} hidden={i !== idx} className="animate-page">
              {t._nt > 1 && t.tipo !== 'prova' && (
                <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-muted-2">
                  Parte {t._ti + 1} de {t._nt}
                </p>
              )}
              <Tela
                tela={t}
                i={i}
                p={p}
                pronta={pronta(i)}
                onPronto={marcar}
                config={config}
                pontos={pontos}
                totalEtapas={etapas.length}
                treinoId={treinoId}
                prova={prova}
                concluido={concluido}
                aprovado={aprovado}
                onEnviarProva={onEnviarProva}
                onAprovado={aoAprovar}
                definirAcao={definirAcao}
              />
            </div>
          ) : null,
        )}
      </div>

      {/* Rodapé de navegação */}
      <div className="safe-bottom shrink-0 border-t border-line px-5 py-3">
        <div className="hstack gap-2">
          {idx > 0 && tela.tipo !== 'fim' && (
            <button
              type="button"
              onClick={() => irPara(idx - 1)}
              aria-label="Tela anterior"
              className="btn-ghost !h-12 !w-12 shrink-0 !px-0"
            >
              <ChevronLeft size={20} />
            </button>
          )}
          {acao ? (
            <button
              type="button"
              onClick={acao.onClick}
              disabled={acao.disabled || acao.carregando}
              className={cn(
                'btn-primary h-12 flex-1 text-sm',
                (acao.disabled || acao.carregando) && 'opacity-50',
              )}
            >
              {acao.carregando ? <Loader2 size={18} className="animate-spin" /> : acao.rotulo}
            </button>
          ) : (
            <button
              type="button"
              onClick={avancar}
              disabled={!liberada}
              className={cn('btn-primary h-12 flex-1 text-sm', !liberada && 'opacity-50')}
            >
              {rotulo} <ArrowRight size={16} />
            </button>
          )}
        </div>
        {!acao && !liberada && tela.dica && (
          <p className="mt-2 text-center text-[11px] text-muted-2">{tela.dica}</p>
        )}
        {acao?.dica && <p className="mt-2 text-center text-[11px] text-muted-2">{acao.dica}</p>}
      </div>
    </div>
  )
}

// Despacha o tipo de tela
function Tela(props) {
  const { tela } = props
  switch (tela.tipo) {
    case 'capa':
      return <TelaCapa {...props} />
    case 'historia':
      return <TelaHistoria {...props} />
    case 'explorar':
      return <TelaExplorar {...props} />
    case 'cards':
      return <TelaCards {...props} />
    case 'mitos':
      return <TelaMitos {...props} />
    case 'ciclo':
      return <TelaCiclo {...props} />
    case 'comparativo':
      return <TelaComparativo {...props} />
    case 'escolha':
      return <TelaEscolha {...props} />
    case 'reflexao':
      return <TelaReflexao {...props} />
    case 'perguntas':
      return <TelaPerguntas {...props} />
    case 'lista':
      return <TelaLista {...props} />
    case 'guia':
      return <TelaGuia {...props} />
    case 'prova':
      return <TelaProva {...props} />
    case 'fim':
      return <TelaFim {...props} />
    default:
      return null
  }
}

// ── peças comuns ─────────────────────────────────────────────────────────────
function Titulo({ children }) {
  return <h3 className="text-balance font-display text-[1.25rem] font-bold leading-snug">{children}</h3>
}
function Intro({ children }) {
  return <p className="mt-1.5 text-sm leading-relaxed text-muted">{children}</p>
}
function Nota({ children, icone: I = CircleAlert }) {
  return (
    <div className="mt-5 hstack items-start gap-2.5 rounded-card border border-line bg-surface-2 px-4 py-3">
      <I size={16} className="mt-0.5 shrink-0 text-accent" />
      <p className="text-[13px] leading-snug text-muted">{children}</p>
    </div>
  )
}
function Feedback({ certo, children }) {
  return (
    <div
      role="status"
      className={cn(
        'mt-3 rounded-card border px-4 py-3 text-[13px] leading-snug',
        certo ? 'border-accent/40 bg-accent-soft' : 'border-warn/40 bg-warn/10',
      )}
    >
      <p className={cn('mb-0.5 text-xs font-bold', certo ? 'text-accent' : 'text-warn')}>
        {certo ? 'Resposta certa' : 'Vamos rever'}
      </p>
      {children}
    </div>
  )
}

// Pergunta formativa (história e simulador): feedback na hora, para qualquer
// alternativa. Errou → explica e deixa tentar de novo. Acertou → mostra o
// porquê de todas as alternativas. Nada é gravado.
function EscolhaFormativa({ enunciado, opcoes = [], p, onCerta, jaFeita }) {
  const [tentadas, setTentadas] = useState([])
  const [ultima, setUltima] = useState(null)
  const certaIdx = opcoes.findIndex((o) => o.correta)
  const acertou = ultima === certaIdx && certaIdx >= 0

  function escolher(i) {
    if (acertou) return
    tapHaptic()
    setUltima(i)
    if (i === certaIdx) onCerta?.()
    else setTentadas((t) => (t.includes(i) ? t : [...t, i]))
  }

  return (
    <div>
      <p className="text-[15px] font-bold leading-snug">{p(enunciado)}</p>
      <div className="mt-3 flex flex-col gap-2">
        {opcoes.map((o, i) => {
          const errada = tentadas.includes(i)
          const certa = acertou && i === certaIdx
          return (
            <div key={i}>
              <button
                type="button"
                onClick={() => escolher(i)}
                disabled={acertou || errada}
                className={cn(
                  'hstack w-full items-start gap-3 rounded-card border px-4 py-3 text-left text-sm transition-colors',
                  !acertou && !errada && 'tap',
                  certa
                    ? 'border-accent bg-accent-soft'
                    : errada
                      ? 'border-warn/50 bg-warn/10'
                      : 'border-line bg-surface',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold',
                    certa
                      ? 'border-accent bg-accent text-black'
                      : errada
                        ? 'border-warn bg-warn text-black'
                        : 'border-muted-2 text-muted',
                  )}
                >
                  {certa ? <Check size={12} strokeWidth={3} /> : errada ? <X size={12} strokeWidth={3} /> : String.fromCharCode(65 + i)}
                </span>
                <span className={cn('flex-1 leading-snug', (certa || errada) && 'font-medium')}>{p(o.texto)}</span>
              </button>
              {/* depois de acertar: o porquê de cada alternativa */}
              {acertou && (
                <p
                  className={cn(
                    'mt-1.5 px-1 text-[12.5px] leading-snug',
                    i === certaIdx ? 'text-accent' : 'text-muted',
                  )}
                >
                  {p(o.feedback)}
                </p>
              )}
            </div>
          )
        })}
      </div>
      {ultima != null && !acertou && (
        <Feedback certo={false}>
          {p(opcoes[ultima]?.feedback)} <span className="font-semibold">Tente outra alternativa.</span>
        </Feedback>
      )}
      {acertou && <Feedback certo>Veja acima o porquê de cada alternativa.</Feedback>}
      {jaFeita && !acertou && ultima == null && (
        <p className="mt-2 text-[11px] text-muted-2">Você já respondeu esta pergunta. Pode responder de novo, se quiser.</p>
      )}
    </div>
  )
}

// ═══════════════════════════════════ Telas ═══════════════════════════════════

// Etapa 01 · Boas-vindas
function TelaCapa({ tela, p, config, pontos, totalEtapas }) {
  return (
    <div>
      <Cena nome={tela.cena || 'equilibrio'} />
      <h2 className="mt-5 text-balance font-display text-[1.7rem] font-bold leading-tight">
        {p(config?.titulo || 'Quando a Emoção Decide')}
      </h2>
      {config?.subtitulo && <p className="mt-1 text-sm font-semibold text-accent">{p(config.subtitulo)}</p>}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {config?.categoria && (
          <span className="pill bg-surface-2 text-muted">
            <HeartPulse size={12} /> {config.categoria}
          </span>
        )}
        {config?.duracao && (
          <span className="pill bg-surface-2 text-muted">
            <Clock size={12} /> {config.duracao}
          </span>
        )}
        <span className="pill bg-surface-2 text-muted">
          <Layers size={12} /> {totalEtapas} etapas
        </span>
        {pontos > 0 && (
          <span className="pill bg-accent-soft text-accent">
            <Star size={12} /> {pontos} pts
          </span>
        )}
      </div>
      <div className="mt-5 rounded-card border border-line bg-surface px-4 py-4">
        {tela.saudacao && <p className="font-display text-lg font-bold">{p(tela.saudacao)}</p>}
        {(tela.paragrafos || []).map((t, i) => (
          <p key={i} className="mt-2 text-sm leading-relaxed">
            {p(t)}
          </p>
        ))}
      </div>
      {tela.nota && <Nota icone={Lock}>{p(tela.nota)}</Nota>}
      {tela.credito && <p className="mt-4 text-[11px] leading-snug text-muted-2">{p(tela.credito)}</p>}
    </div>
  )
}

// Etapas 02 e 07 · História ilustrada (quadro a quadro)
function TelaHistoria({ tela, i, p, pronta, onPronto }) {
  const quadros = tela.quadros || []
  const [q, setQ] = useState(0)
  const [vistos, setVistos] = useState(1)
  const fim = vistos >= quadros.length
  const temPergunta = !!tela.pergunta

  useEffect(() => {
    if (fim && !temPergunta) onPronto(i)
  }, [fim, temPergunta, onPronto, i])

  function ir(n) {
    const alvo = Math.max(0, Math.min(quadros.length - 1, n))
    setQ(alvo)
    setVistos((v) => Math.max(v, alvo + 1))
  }

  const quadro = quadros[q]
  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      <div className={cn(tela.titulo && 'mt-4')}>
        <div
          role="button"
          tabIndex={0}
          onClick={() => q < quadros.length - 1 && (tapHaptic(), ir(q + 1))}
          onKeyDown={(e) => {
            if ((e.key === 'Enter' || e.key === ' ') && q < quadros.length - 1) {
              e.preventDefault()
              ir(q + 1)
            }
          }}
          className="block w-full cursor-pointer rounded-2xl text-left"
          aria-label={`Quadro ${q + 1} de ${quadros.length}. ${p(quadro?.texto || '')}`}
        >
          <div key={q} className="animate-page">
            <Cena nome={quadro?.cena} />
            <p className="mt-3 min-h-[3.75rem] text-[15px] leading-relaxed">{p(quadro?.texto)}</p>
          </div>
        </div>
        <div className="mt-2 hstack justify-between">
          <button
            type="button"
            onClick={() => ir(q - 1)}
            disabled={q === 0}
            aria-label="Quadro anterior"
            className={cn('btn-ghost !h-9 !w-9 !px-0', q === 0 && 'invisible')}
          >
            <ChevronLeft size={17} />
          </button>
          <div className="hstack gap-1.5" aria-label={`Quadro ${q + 1} de ${quadros.length}`}>
            {quadros.map((_, k) => (
              <span
                key={k}
                className={cn('h-1.5 rounded-full transition-all', k === q ? 'w-5 bg-accent' : k < vistos ? 'w-1.5 bg-accent/45' : 'w-1.5 bg-line')}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={() => (tapHaptic(), ir(q + 1))}
            disabled={q >= quadros.length - 1}
            aria-label="Próximo quadro"
            className={cn('btn-ghost !h-9 !w-9 !px-0', q >= quadros.length - 1 && 'invisible')}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      </div>

      {fim && (
        <div className="animate-page">
          {tela.fecho && (
            <div className="mt-6 rounded-card border border-accent/30 bg-accent-soft px-4 py-4">
              <p className="text-sm font-semibold leading-relaxed">{p(tela.fecho)}</p>
              {Array.isArray(tela.chips) && tela.chips.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {tela.chips.map((c) => (
                    <span key={c} className="pill bg-surface text-text">
                      {c}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          {temPergunta && (
            <div className="mt-6">
              <EscolhaFormativa
                enunciado={tela.pergunta.enunciado}
                opcoes={tela.pergunta.opcoes}
                p={p}
                onCerta={() => onPronto(i)}
                jaFeita={pronta}
              />
            </div>
          )}
        </div>
      )}
      {!fim && (
        <p className="mt-4 text-center text-[11px] text-muted-2">Toque no quadro para continuar a história</p>
      )}
    </div>
  )
}

// Etapa 03 · Infográfico: tocar em cada parte
function TelaExplorar({ tela, i, p, onPronto }) {
  const itens = tela.itens || []
  const [sel, setSel] = useState(null)
  const [vistos, setVistos] = useState([])
  useEffect(() => {
    if (itens.length && vistos.length >= itens.length) onPronto(i)
  }, [vistos, itens.length, onPronto, i])

  function abrir(k) {
    tapHaptic()
    setSel(k)
    setVistos((v) => (v.includes(k) ? v : [...v, k]))
  }
  const item = sel != null ? itens[sel] : null
  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}

      <div className="relative mt-5">
        {/* cérebro no centro do infográfico */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-bg bg-accent text-black">
          <Brain size={26} />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {itens.map((it, k) => {
            const visto = vistos.includes(k)
            return (
              <button
                key={k}
                type="button"
                onClick={() => abrir(k)}
                aria-pressed={sel === k}
                className={cn(
                  'flex min-h-[7.5rem] flex-col justify-between rounded-card border p-3.5 text-left tap transition-colors',
                  sel === k ? 'border-accent bg-accent-soft' : 'border-line bg-surface',
                  k % 2 === 1 && 'items-end text-right',
                  // abre espaço pro cérebro do centro nos cards de cima
                  k === 0 && 'pr-9',
                  k === 1 && 'pl-9',
                )}
              >
                <span
                  className={cn(
                    'grid h-9 w-9 place-items-center rounded-xl',
                    visto ? 'bg-accent text-black' : 'bg-surface-2 text-accent',
                  )}
                >
                  {visto ? <Check size={17} strokeWidth={3} /> : <Icone nome={it.icone} size={18} />}
                </span>
                <span>
                  <span className="block text-sm font-bold leading-tight">{it.titulo}</span>
                  <span className="mt-0.5 block text-[11.5px] leading-snug text-muted">{it.resumo}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="mt-3 min-h-[6rem]">
        {item ? (
          <div key={sel} className="animate-page rounded-card border border-line bg-surface px-4 py-4">
            <div className="hstack gap-2">
              <Icone nome={item.icone} size={16} className="text-accent" />
              <p className="text-sm font-bold">{item.titulo}</p>
            </div>
            <p className="mt-2 text-sm leading-relaxed">{p(item.texto)}</p>
            {item.extra && <p className="mt-2 text-sm leading-relaxed text-muted">{p(item.extra)}</p>}
          </div>
        ) : (
          <p className="pt-3 text-center text-[12px] text-muted-2">Toque em uma das partes acima</p>
        )}
      </div>
      <p className="mt-1 text-right text-[11px] font-semibold text-muted-2">
        {vistos.length} de {itens.length} exploradas
      </p>
      {tela.nota && <Nota>{p(tela.nota)}</Nota>}
    </div>
  )
}

// Etapa 04 · Armadilhas da mente: 3 cards independentes
function TelaCards({ tela, i, p, onPronto }) {
  const cards = tela.cards || []
  const [abertos, setAbertos] = useState([])
  useEffect(() => {
    if (cards.length && abertos.length >= cards.length) onPronto(i)
  }, [abertos, cards.length, onPronto, i])

  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}
      <div className="mt-5 flex flex-col gap-3">
        {cards.map((c, k) => {
          const aberto = abertos.includes(k)
          return (
            <div
              key={k}
              className={cn(
                'overflow-hidden rounded-card border transition-colors',
                aberto ? 'border-accent/40 bg-surface' : 'border-line bg-surface',
              )}
            >
              <button
                type="button"
                onClick={() => {
                  tapHaptic()
                  setAbertos((a) => (a.includes(k) ? a : [...a, k]))
                }}
                aria-expanded={aberto}
                className="hstack w-full gap-3 px-4 py-4 text-left tap"
              >
                <span
                  className={cn(
                    'grid h-11 w-11 shrink-0 place-items-center rounded-2xl',
                    aberto ? 'bg-accent text-black' : 'bg-accent-soft text-accent',
                  )}
                >
                  <Icone nome={c.icone} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold leading-tight">{c.titulo}</span>
                  <span className="mt-0.5 block text-[13px] italic text-muted">{p(c.gancho)}</span>
                </span>
                {!aberto && <span className="text-[11px] font-semibold text-accent">Abrir</span>}
              </button>
              {aberto && (
                <div className="animate-page grid gap-3 border-t border-line px-4 py-4">
                  <BlocoCard rotulo="O que é" texto={p(c.conceito)} />
                  <BlocoCard rotulo="No dia a dia" texto={p(c.exemplo)} />
                  <div className="rounded-xl bg-accent-soft px-3 py-2.5">
                    <p className="text-[10.5px] font-bold uppercase tracking-wide text-accent">Para refletir</p>
                    <p className="mt-0.5 text-sm font-semibold leading-snug">{p(c.reflexao)}</p>
                  </div>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-right text-[11px] font-semibold text-muted-2">
        {abertos.length} de {cards.length} abertos
      </p>
      {tela.nota && <Nota>{p(tela.nota)}</Nota>}
    </div>
  )
}
function BlocoCard({ rotulo, texto }) {
  return (
    <div>
      <p className="text-[10.5px] font-bold uppercase tracking-wide text-muted-2">{rotulo}</p>
      <p className="mt-0.5 text-sm leading-relaxed">{texto}</p>
    </div>
  )
}

// Etapa 05 · Mitos e verdades
function TelaMitos({ tela, i, p, onPronto }) {
  const itens = tela.itens || []
  const [resp, setResp] = useState({}) // k → true (verdade) / false (mito)
  const total = Object.keys(resp).length
  const acertos = itens.filter((it, k) => k in resp && resp[k] === !!it.verdade).length
  useEffect(() => {
    if (itens.length && total >= itens.length) onPronto(i)
  }, [total, itens.length, onPronto, i])

  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}
      <div className="mt-5 flex flex-col gap-3">
        {itens.map((it, k) => {
          const r = resp[k]
          const respondeu = r !== undefined
          const certo = respondeu && r === !!it.verdade
          return (
            <div key={k} className="rounded-card border border-line bg-surface px-4 py-4">
              <p className="text-[15px] font-semibold leading-snug">“{p(it.afirmacao)}”</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {[
                  { v: false, rotulo: 'Mito' },
                  { v: true, rotulo: 'Verdade' },
                ].map(({ v, rotulo }) => {
                  const escolhida = respondeu && r === v
                  const correta = respondeu && v === !!it.verdade
                  return (
                    <button
                      key={rotulo}
                      type="button"
                      disabled={respondeu}
                      onClick={() => {
                        tapHaptic()
                        setResp((s) => ({ ...s, [k]: v }))
                      }}
                      className={cn(
                        'rounded-pill border py-2.5 text-sm font-semibold transition-colors',
                        !respondeu && 'tap border-line bg-surface-2',
                        respondeu && correta && 'border-accent bg-accent-soft text-accent',
                        respondeu && escolhida && !correta && 'border-warn/50 bg-warn/10 text-warn',
                        respondeu && !escolhida && !correta && 'border-line bg-surface-2 text-muted-2',
                      )}
                    >
                      {rotulo}
                    </button>
                  )
                })}
              </div>
              {respondeu && (
                <div role="status" className="animate-page mt-3">
                  <p className={cn('text-xs font-bold', certo ? 'text-accent' : 'text-warn')}>
                    {certo ? 'Acertou!' : 'Não é bem assim.'} {it.verdade ? 'É verdade.' : 'É mito.'}
                  </p>
                  <p className="mt-0.5 text-[13px] leading-snug text-muted">{p(it.explicacao)}</p>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-2 text-right text-[11px] font-semibold text-muted-2">
        {total} de {itens.length} respondidas{total > 0 ? ` · ${acertos} acertos` : ''}
      </p>

      {tela.destaque && (
        <div className="mt-6 rounded-card border border-accent/30 bg-surface px-4 py-4">
          <div className="hstack gap-2">
            <Wallet size={17} className="text-accent" />
            <p className="text-[15px] font-bold">{p(tela.destaque.titulo)}</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(tela.destaque.itens || []).map((d, k) => (
              <div key={k} className={cn('rounded-xl px-3 py-3', k === 1 ? 'bg-accent-soft' : 'bg-surface-2')}>
                <p className={cn('text-xs font-bold uppercase tracking-wide', k === 1 ? 'text-accent' : 'text-muted')}>
                  {d.nome}
                </p>
                <p className="mt-1 text-[13px] leading-snug">{p(d.texto)}</p>
              </div>
            ))}
          </div>
          {tela.destaque.pergunta && (
            <p className="mt-3 text-sm font-semibold leading-snug">{p(tela.destaque.pergunta)}</p>
          )}
        </div>
      )}
    </div>
  )
}

// Etapa 06 · O ciclo da decisão impulsiva (infográfico circular)
function TelaCiclo({ tela, i, p, onPronto }) {
  const fases = tela.fases || []
  const n = fases.length || 1
  const [sel, setSel] = useState(0)
  const [vistas, setVistas] = useState([0])
  useEffect(() => {
    if (fases.length && vistas.length >= fases.length) onPronto(i)
  }, [vistas, fases.length, onPronto, i])

  function ir(k) {
    const alvo = ((k % n) + n) % n
    tapHaptic()
    setSel(alvo)
    setVistas((v) => (v.includes(alvo) ? v : [...v, alvo]))
  }

  // geometria
  const W = 360
  const H = 300
  const cx = W / 2
  const cy = 146
  const R = 92
  const rN = 21
  const ang = (k) => -Math.PI / 2 + (k * 2 * Math.PI) / n
  const pos = (k, r = R) => [cx + r * Math.cos(ang(k)), cy + r * Math.sin(ang(k))]
  const delta = (rN + 7) / R
  const arco = (k) => {
    const a1 = ang(k) + delta
    const a2 = ang(k + 1) - delta - 0.04
    const [x1, y1] = [cx + R * Math.cos(a1), cy + R * Math.sin(a1)]
    const [x2, y2] = [cx + R * Math.cos(a2), cy + R * Math.sin(a2)]
    return `M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`
  }
  const fase = fases[sel]

  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}

      <div className="mx-auto mt-3 max-w-[360px]">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="group" aria-label="Ciclo da decisão impulsiva">
          <defs>
            <marker id="ciclo-seta" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 Z" className="fill-muted-2" />
            </marker>
          </defs>
          {fases.map((_, k) => (
            <path key={`a${k}`} d={arco(k)} className="fill-none stroke-muted-2/60" strokeWidth="2" markerEnd="url(#ciclo-seta)" />
          ))}
          {/* centro: fase atual */}
          <circle cx={cx} cy={cy} r={R - rN - 12} className="fill-surface-2" />
          {(() => {
            const nome = String(fase?.nome || '').split(' ')
            const duas = nome.length > 1
            return (
              <>
                <text x={cx} y={duas ? cy - 14 : cy - 6} textAnchor="middle" className="fill-muted" fontSize="11" fontWeight="600">
                  Fase {sel + 1} de {n}
                </text>
                <text x={cx} y={duas ? cy + 6 : cy + 14} textAnchor="middle" className="fill-text" fontSize="16" fontWeight="700">
                  <tspan x={cx}>{duas ? nome[0] : fase?.nome}</tspan>
                  {duas && (
                    <tspan x={cx} dy="18">
                      {nome.slice(1).join(' ')}
                    </tspan>
                  )}
                </text>
              </>
            )
          })()}
          {fases.map((f, k) => {
            const [x, y] = pos(k)
            const [lx, ly] = pos(k, R + rN + 12)
            const atual = k === sel
            const vista = vistas.includes(k)
            const ancora = Math.abs(lx - cx) < 12 ? 'middle' : lx > cx ? 'start' : 'end'
            const linhas = String(f.nome).split(' ')
            const dy = ly < cy - 40 ? -4 - (linhas.length - 1) * 12 : ly > cy + 40 ? 10 : 4 - (linhas.length - 1) * 6
            return (
              <g
                key={k}
                role="button"
                tabIndex={0}
                aria-label={`Fase ${k + 1}: ${f.nome}`}
                onClick={() => ir(k)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), ir(k))}
                className="cursor-pointer"
              >
                {f.pausa && (
                  <circle cx={x} cy={y} r={rN + 5} className="fill-none stroke-accent" strokeWidth="2" strokeDasharray="3 3" />
                )}
                <circle
                  cx={x}
                  cy={y}
                  r={rN}
                  className={cn(atual ? 'fill-accent' : vista ? 'fill-accent/25' : 'fill-surface-3')}
                />
                <text
                  x={x}
                  y={y + 5}
                  textAnchor="middle"
                  fontSize="14"
                  fontWeight="700"
                  className={atual ? 'fill-black' : vista ? 'fill-accent' : 'fill-muted'}
                >
                  {k + 1}
                </text>
                <text x={lx} y={ly + dy} textAnchor={ancora} fontSize="11.5" fontWeight={atual ? 700 : 500} className={atual ? 'fill-text' : 'fill-muted'}>
                  {linhas.map((l, li) => (
                    <tspan key={li} x={lx} dy={li === 0 ? 0 : 13}>
                      {l}
                    </tspan>
                  ))}
                </text>
              </g>
            )
          })}
        </svg>
      </div>

      <div key={sel} className="animate-page rounded-card border border-line bg-surface px-4 py-4" role="status">
        <p className="text-[11px] font-bold uppercase tracking-wide text-accent">Fase {sel + 1} · {fase?.nome}</p>
        <p className="mt-1 text-sm leading-relaxed">{p(fase?.texto)}</p>
        {fase?.pausa && (
          <div className="mt-3 hstack items-start gap-2 rounded-xl border border-dashed border-accent/60 px-3 py-2.5">
            <Hand size={15} className="mt-0.5 shrink-0 text-accent" />
            <p className="text-[13px] leading-snug">
              <span className="font-bold text-accent">Ponto de pausa: </span>
              {p(fase.pausa)}
            </p>
          </div>
        )}
      </div>
      <div className="mt-3 hstack gap-2">
        <button type="button" onClick={() => ir(sel - 1)} className="btn-ghost flex-1 !py-2.5 text-xs">
          <ChevronLeft size={15} /> Fase anterior
        </button>
        <button type="button" onClick={() => ir(sel + 1)} className="btn-ghost flex-1 !py-2.5 text-xs">
          Próxima fase <ChevronRight size={15} />
        </button>
      </div>
      <p className="mt-2 text-right text-[11px] font-semibold text-muted-2">
        {vistas.length} de {fases.length} fases vistas · <span className="text-accent">círculo tracejado</span> = ponto de pausa
      </p>
      {tela.nota && <Nota>{p(tela.nota)}</Nota>}
    </div>
  )
}

// Etapa 07 · Impulso pontual x padrão repetitivo
function TelaComparativo({ tela, i, p, onPronto }) {
  const lados = tela.lados || []
  const [sel, setSel] = useState(0)
  const [vistos, setVistos] = useState([0])
  useEffect(() => {
    if (lados.length && vistos.length >= lados.length) onPronto(i)
  }, [vistos, lados.length, onPronto, i])
  const lado = lados[sel]
  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}
      <div className="mt-5 grid grid-cols-2 gap-1 rounded-pill bg-surface-2 p-1" role="tablist">
        {lados.map((l, k) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={sel === k}
            onClick={() => {
              tapHaptic()
              setSel(k)
              setVistos((v) => (v.includes(k) ? v : [...v, k]))
            }}
            className={cn(
              'hstack justify-center gap-1.5 rounded-pill py-2.5 text-[13px] font-semibold transition-colors',
              sel === k ? 'bg-accent text-black' : 'text-muted',
            )}
          >
            <Icone nome={l.icone} size={14} /> {l.nome}
          </button>
        ))}
      </div>
      <div key={sel} className="animate-page mt-3 rounded-card border border-line bg-surface px-4 py-4">
        <ul className="flex flex-col gap-3">
          {(lado?.itens || []).map((t, k) => (
            <li key={k} className="hstack items-start gap-2.5 text-sm leading-snug">
              <span className={cn('mt-1.5 h-2 w-2 shrink-0 rounded-full', sel === 0 ? 'bg-accent' : 'bg-warn')} />
              {p(t)}
            </li>
          ))}
        </ul>
      </div>
      {tela.nota && <Nota icone={Heart}>{p(tela.nota)}</Nota>}
    </div>
  )
}

// Etapa 08 · Simulador de decisão
function TelaEscolha({ tela, i, p, pronta, onPronto }) {
  return (
    <div>
      {tela.rotulo && (
        <p className="text-[11px] font-bold uppercase tracking-wide text-accent">{p(tela.rotulo)}</p>
      )}
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      <div className="mt-3 rounded-card border border-line bg-surface px-4 py-4">
        <p className="text-[15px] leading-relaxed">{p(tela.contexto)}</p>
        {tela.notificacao && (
          <div className="mt-3 hstack gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-2.5" aria-hidden>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-3 text-muted">
              <Smartphone size={17} />
            </span>
            <span className="min-w-0">
              <span className="block text-[10.5px] font-semibold uppercase tracking-wide text-muted-2">
                {p(tela.notificacao.titulo)} · agora
              </span>
              <span className="block text-[13px] font-semibold leading-snug">{p(tela.notificacao.texto)}</span>
            </span>
          </div>
        )}
      </div>
      <div className="mt-5">
        <EscolhaFormativa
          enunciado={tela.pergunta}
          opcoes={tela.opcoes}
          p={p}
          onCerta={() => onPronto(i)}
          jaFeita={pronta}
        />
      </div>
    </div>
  )
}

// Etapa 08 · Momento de reflexão individual (nada é digitado nem salvo)
function TelaReflexao({ tela, p }) {
  return (
    <div>
      <div className="relative overflow-hidden rounded-card border border-line bg-surface px-5 py-7 text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center">
          <span className="absolute h-20 w-20 rounded-full bg-accent/15 motion-safe:animate-pulse" />
          <span className="relative grid h-12 w-12 place-items-center rounded-full bg-accent-soft text-accent">
            <Leaf size={22} />
          </span>
        </div>
        <p className="mt-3 text-[11px] font-bold uppercase tracking-wide text-muted-2">Respire. Sem pressa.</p>
        {tela.titulo && <h3 className="mt-2 font-display text-xl font-bold">{p(tela.titulo)}</h3>}
        <p className="mx-auto mt-2 max-w-[22rem] text-sm leading-relaxed">{p(tela.texto)}</p>
        {tela.pergunta && <p className="mx-auto mt-4 max-w-[22rem] text-[15px] font-bold leading-snug">{p(tela.pergunta)}</p>}
        {Array.isArray(tela.emocoes) && (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5" aria-hidden>
            {tela.emocoes.map((e) => (
              <span key={e} className="pill bg-surface-2 text-muted">
                {e}
              </span>
            ))}
          </div>
        )}
      </div>
      {tela.fecho && (
        <p className="mt-5 text-center text-[15px] font-semibold leading-snug">{p(tela.fecho)}</p>
      )}
      {tela.nota && <Nota icone={Lock}>{p(tela.nota)}</Nota>}
    </div>
  )
}

// Etapa 08 · Ferramenta de pausa: 3 perguntas em cards bem diferentes
const ESTILO_PERGUNTA = [
  'border-accent/50 bg-accent-soft',
  'border-carbon/50 bg-surface-2',
  'border-text/20 bg-text text-bg',
]
function TelaPerguntas({ tela, i, p, onPronto }) {
  const itens = tela.itens || []
  const [abertas, setAbertas] = useState([])
  useEffect(() => {
    if (itens.length && abertas.length >= itens.length) onPronto(i)
  }, [abertas, itens.length, onPronto, i])
  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}
      <div className="mt-5 flex flex-col gap-3">
        {itens.map((it, k) => {
          const aberta = abertas.includes(k)
          const escuro = k === 2
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                tapHaptic()
                setAbertas((a) => (a.includes(k) ? a : [...a, k]))
              }}
              aria-expanded={aberta}
              className={cn('rounded-card border px-4 py-4 text-left tap', ESTILO_PERGUNTA[k % 3])}
            >
              <div className="hstack gap-3">
                <span
                  className={cn(
                    'grid h-10 w-10 shrink-0 place-items-center rounded-full font-display text-lg font-bold',
                    k === 0 ? 'bg-accent text-black' : k === 1 ? 'bg-carbon text-white' : 'bg-bg text-text',
                  )}
                >
                  {k + 1}
                </span>
                <span className="min-w-0 flex-1 font-display text-[16px] font-bold leading-snug">{p(it.pergunta)}</span>
                <Icone nome={it.icone} size={20} className={cn('shrink-0', escuro ? 'opacity-70' : 'text-accent')} />
              </div>
              {aberta ? (
                <p className={cn('animate-page mt-3 text-sm leading-relaxed', escuro ? 'opacity-80' : 'text-muted')}>
                  {p(it.texto)}
                </p>
              ) : (
                <p className={cn('mt-2 text-[11px] font-semibold', escuro ? 'opacity-60' : 'text-muted-2')}>
                  Toque para entender
                </p>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

// Etapa 08 · Estratégias complementares
function TelaLista({ tela, p }) {
  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}
      <div className="mt-5 flex flex-col gap-3">
        {(tela.grupos || []).map((g, k) => (
          <div key={k} className="rounded-card border border-line bg-surface px-4 py-4">
            <div className="hstack gap-2.5">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-soft text-accent">
                <Icone nome={g.icone} size={18} />
              </span>
              <p className="text-[15px] font-bold">{g.titulo}</p>
            </div>
            <ul className="mt-3 flex flex-col gap-2">
              {(g.itens || []).map((t, j) => (
                <li key={j} className="hstack items-start gap-2 text-sm leading-snug">
                  <Check size={15} className="mt-0.5 shrink-0 text-accent" strokeWidth={3} />
                  {p(t)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      {tela.citacao && (
        <figure className="mt-5 rounded-card bg-surface-2 px-4 py-4">
          <Quote size={18} className="text-accent" />
          <blockquote className="mt-1 text-[15px] font-semibold leading-snug">{p(tela.citacao)}</blockquote>
        </figure>
      )}
    </div>
  )
}

// Etapa 09 · Quando buscar ajuda (guia visual)
function TelaGuia({ tela, p }) {
  return (
    <div>
      {tela.titulo && <Titulo>{p(tela.titulo)}</Titulo>}
      {tela.intro && <Intro>{p(tela.intro)}</Intro>}

      <p className="mt-5 text-[11px] font-bold uppercase tracking-wide text-muted-2">Sinais de atenção</p>
      <div className="mt-2 grid grid-cols-2 gap-2">
        {(tela.sinais || []).map((s, k) => (
          <div key={k} className="rounded-card border border-line bg-surface px-3 py-3">
            <Icone nome={s.icone} size={17} className="text-warn" />
            <p className="mt-1.5 text-[13px] leading-snug">{p(s.texto)}</p>
          </div>
        ))}
      </div>

      <p className="mt-6 text-[11px] font-bold uppercase tracking-wide text-muted-2">Onde buscar apoio</p>
      <div className="mt-2 flex flex-col gap-2.5">
        {(tela.canais || []).map((c, k) => (
          <div key={k} className="rounded-card border border-line bg-surface px-4 py-3.5">
            <div className="hstack gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
                <Icone nome={c.icone} size={19} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold leading-tight">{c.nome}</p>
                {c.descricao && <p className="text-[12px] text-muted">{c.descricao}</p>}
              </div>
              {c.selo && <span className="pill shrink-0 bg-surface-2 !px-2.5 text-[10.5px] text-muted">{c.selo}</span>}
            </div>
            <p className="mt-2 text-[13px] leading-snug text-muted">{p(c.texto)}</p>
            {c.acao?.href && (
              <a href={c.acao.href} className="btn-primary mt-3 w-full !py-2.5 text-sm">
                <Phone size={15} /> {c.acao.rotulo}
              </a>
            )}
          </div>
        ))}
      </div>
      {tela.nota && <Nota>{p(tela.nota)}</Nota>}
      {tela.fecho && (
        <div className="mt-5 hstack gap-3 rounded-card border border-accent/30 bg-accent-soft px-4 py-4">
          <HeartHandshake size={22} className="shrink-0 text-accent" />
          <p className="text-[15px] font-bold leading-snug">{p(tela.fecho)}</p>
        </div>
      )}
    </div>
  )
}

// Etapa 10 · Avaliação de conhecimento
// Uma pergunta por vez. "Confirmar" confere no servidor (conferir_questao, sem
// gravar nada) e mostra o feedback da alternativa escolhida. Errou → explica e
// deixa tentar outra. No fim, o envio segue o fluxo de sempre (responder_prova).
function TelaProva({ tela, i, p, treinoId, prova, concluido, aprovado, onEnviarProva, onAprovado, definirAcao, pontos }) {
  const questoes = Array.isArray(prova?.questoes) ? prova.questoes : []
  const [qi, setQi] = useState(0)
  const [escolha, setEscolha] = useState({}) // qid → opção marcada
  const [erradas, setErradas] = useState({}) // qid → [opções já conferidas erradas]
  const [conf, setConf] = useState({}) // qid → { opcao, correta, feedback }
  const [conferindo, setConferindo] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [aviso, setAviso] = useState('')

  const q = questoes[qi]
  const qid = q?.id
  const marcada = qid ? escolha[qid] : null
  const c = qid ? conf[qid] : null
  const certa = c?.correta && c.opcao === marcada
  const certas = questoes.filter((x) => conf[x.id]?.correta).length
  const ultimaQ = qi >= questoes.length - 1

  async function conferir() {
    if (!qid || !marcada || conferindo) return
    setConferindo(true)
    setAviso('')
    const { data, error } = await supabase.rpc('conferir_questao', {
      p_treino: treinoId,
      p_questao: qid,
      p_opcao: marcada,
    })
    setConferindo(false)
    if (error || !data?.ok) {
      setAviso('Não foi possível conferir agora. Tente de novo.')
      return
    }
    tapHaptic()
    setConf((s) => ({ ...s, [qid]: { opcao: marcada, correta: !!data.correta, feedback: data.feedback || '' } }))
    if (!data.correta) setErradas((s) => ({ ...s, [qid]: [...new Set([...(s[qid] || []), marcada])] }))
  }

  async function enviar() {
    if (enviando) return
    setEnviando(true)
    setAviso('')
    const respostas = Object.fromEntries(questoes.map((x) => [x.id, conf[x.id]?.opcao]))
    const r = await onEnviarProva?.(respostas)
    setEnviando(false)
    if (r?.aprovado) {
      onAprovado(Number(r.pontos) || 0)
      return
    }
    if (r?.limite) {
      setAviso('Você já concluiu 3 desafios hoje. Seu avanço fica salvo neste aparelho: volte amanhã para enviar a avaliação.')
      return
    }
    if (r?.erro === 'sem_atribuicao') {
      setAviso('Modo de revisão: a avaliação só pode ser enviada por quem tem o desafio atribuído.')
      return
    }
    if (Array.isArray(r?.erradas) && r.erradas.length) {
      // não deveria acontecer (cada resposta já foi conferida), mas, se o
      // conteúdo mudar no meio do caminho, volta pra primeira que precisa revisão
      const alvo = questoes.findIndex((x) => r.erradas.includes(x.id))
      setConf((s) => {
        const n = { ...s }
        r.erradas.forEach((id) => delete n[id])
        return n
      })
      if (alvo >= 0) setQi(alvo)
      setAviso('Algumas respostas precisam de revisão.')
      return
    }
    setAviso('Não foi possível enviar agora. Tente de novo.')
  }

  // ação do rodapé (o handler fica num ref pra não recriar a ação a cada render)
  const handlerRef = useRef(() => {})
  let rotulo = 'Confirmar resposta'
  let disabled = !marcada || (erradas[qid] || []).includes(marcada)
  if (certa) {
    rotulo = ultimaQ ? 'Enviar avaliação' : 'Próxima pergunta'
    disabled = ultimaQ && certas < questoes.length
  }
  handlerRef.current = () => {
    if (!certa) return conferir()
    if (!ultimaQ) {
      tapHaptic()
      setQi((x) => x + 1)
      return
    }
    return enviar()
  }
  const carregando = conferindo || enviando
  const dica = !marcada ? 'Escolha uma alternativa' : ''
  // layout effect: o rodapé troca o rótulo no mesmo quadro, sem piscar o anterior
  useLayoutEffect(() => {
    if (concluido || aprovado) return
    definirAcao(i, { rotulo, disabled, carregando, dica, onClick: () => handlerRef.current() })
  }, [rotulo, disabled, carregando, dica, concluido, aprovado, definirAcao, i])

  // já concluído: revisão com as respostas certas marcadas (gabarito do servidor)
  if (concluido || aprovado) {
    return (
      <div>
        <div className="mb-5 hstack gap-2.5 rounded-card border border-accent/30 bg-accent-soft px-4 py-3">
          <Check size={18} className="shrink-0 text-accent" strokeWidth={3} />
          <p className="text-[13px] font-semibold leading-snug">
            Avaliação concluída. {prova?.gabarito ? 'As respostas certas estão marcadas.' : ''}
          </p>
        </div>
        {prova?.gabarito ? (
          <ProvaDesafio prova={prova} respostas={{}} onResponder={() => {}} concluido gabarito={prova.gabarito} />
        ) : null}
      </div>
    )
  }

  if (!q) return <p className="text-sm text-muted">Avaliação em preparação.</p>

  return (
    <div>
      {qi === 0 && !conf[qid] && tela.intro && (
        <div className="mb-5 rounded-card border border-line bg-surface px-4 py-3.5">
          <p className="text-sm leading-relaxed">{p(tela.intro)}</p>
          {pontos > 0 && (
            <p className="mt-1.5 hstack gap-1 text-[12px] font-semibold text-accent">
              <Star size={12} /> Vale {pontos} pts na sua carteira
            </p>
          )}
        </div>
      )}

      <div className="hstack justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-accent">
          Pergunta {qi + 1} de {questoes.length}
        </p>
        <p className="text-[11px] font-semibold text-muted-2">{certas} certas</p>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {questoes.map((x, k) => (
          <button
            key={x.id}
            type="button"
            tabIndex={-1}
            onClick={() => (conf[x.id]?.correta || k <= qi) && setQi(k)}
            className="flex-1 py-1"
          >
            <span
              className={cn(
                'block h-1 rounded-full',
                k === qi ? 'bg-accent' : conf[x.id]?.correta ? 'bg-accent/45' : 'bg-line',
              )}
            />
          </button>
        ))}
      </div>

      <div key={qid} className="animate-page">
        <p className="mt-4 text-[16px] font-bold leading-snug">{p(q.enunciado)}</p>
        <div className="mt-4 flex flex-col gap-2">
          {(q.opcoes || []).map((o, k) => {
            const escolhida = marcada === o.id
            const jaErrou = (erradas[qid] || []).includes(o.id)
            const verde = certa && escolhida
            const laranja = jaErrou
            return (
              <button
                key={o.id}
                type="button"
                disabled={certa || jaErrou}
                onClick={() => {
                  tapHaptic()
                  setEscolha((s) => ({ ...s, [qid]: o.id }))
                  setAviso('')
                }}
                aria-pressed={escolhida}
                className={cn(
                  'hstack w-full items-start gap-3 rounded-card border px-4 py-3 text-left text-sm transition-colors',
                  !certa && !jaErrou && 'tap',
                  verde
                    ? 'border-accent bg-accent-soft'
                    : laranja
                      ? 'border-warn/50 bg-warn/10 opacity-80'
                      : escolhida
                        ? 'border-text/50 bg-surface-2'
                        : 'border-line bg-surface',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold',
                    verde
                      ? 'border-accent bg-accent text-black'
                      : laranja
                        ? 'border-warn bg-warn text-black'
                        : escolhida
                          ? 'border-text bg-text text-bg'
                          : 'border-muted-2 text-muted',
                  )}
                >
                  {verde ? <Check size={12} strokeWidth={3} /> : laranja ? <X size={12} strokeWidth={3} /> : String.fromCharCode(65 + k)}
                </span>
                <span className={cn('flex-1 leading-snug', (verde || escolhida) && 'font-medium')}>{p(o.texto)}</span>
              </button>
            )
          })}
        </div>

        {c && c.opcao === marcada && (
          <Feedback certo={c.correta}>
            {p(c.feedback)}
            {!c.correta && <span className="font-semibold"> Escolha outra alternativa.</span>}
          </Feedback>
        )}
        {c && !c.correta && c.opcao !== marcada && (
          <p className="mt-3 text-[12px] text-muted-2">Agora confirme a nova alternativa.</p>
        )}
      </div>

      {aviso && (
        <p role="alert" className="mt-4 rounded-card border border-warn/40 bg-warn/10 px-4 py-3 text-[13px] font-medium leading-snug">
          {aviso}
        </p>
      )}
      {ultimaQ && certa && certas === questoes.length && (
        <p className="mt-4 text-center text-[12px] font-semibold text-accent">
          Tudo certo! Envie a avaliação para concluir o desafio.
        </p>
      )}
    </div>
  )
}

// Etapa 11 · Encerramento
function TelaFim({ tela, p, aprovado, concluido }) {
  return (
    <div className="pt-2 text-center">
      <div className="animate-pop mx-auto grid h-24 w-24 place-items-center rounded-full bg-accent text-black shadow-glow">
        <Heart size={42} strokeWidth={2.2} />
      </div>
      <h2 className="animate-rise mt-5 text-balance font-display text-[1.7rem] font-bold leading-tight">
        {p(tela.titulo)}
      </h2>
      <div className="animate-rise mx-auto mt-3 max-w-[22rem]">
        {(tela.textos || []).map((t, k) => (
          <p key={k} className={cn('text-[15px] leading-relaxed', k > 0 && 'mt-2 font-semibold text-accent')}>
            {p(t)}
          </p>
        ))}
      </div>
      {aprovado?.pontos > 0 && (
        <p className="animate-rise mt-5 inline-flex items-center gap-1.5 rounded-pill bg-accent-soft px-4 py-2 text-sm font-bold text-accent">
          <Star size={14} /> +{aprovado.pontos} pts na sua carteira
        </p>
      )}
      {concluido && !aprovado && (
        <p className="mt-5 inline-flex items-center gap-1.5 rounded-pill bg-surface-2 px-4 py-2 text-xs font-semibold text-muted">
          <Check size={13} strokeWidth={3} /> Desafio concluído
        </p>
      )}
      {tela.citacao && (
        <figure className="mx-auto mt-7 max-w-[24rem] rounded-card border border-line bg-surface px-5 py-4 text-left">
          <Quote size={18} className="text-accent" />
          <blockquote className="mt-1 text-[15px] font-semibold leading-snug">{p(tela.citacao)}</blockquote>
          {tela.autor && <figcaption className="mt-2 text-[12px] text-muted">{tela.autor}</figcaption>}
        </figure>
      )}
    </div>
  )
}

// ═════════════════════════════ Ilustrações (SVG) ═════════════════════════════
// Cenas minimalistas, nas cores do tema (carbon, citric e neutros), sem
// imagens de cassino, dinheiro voando ou ganhos. Personagens fictícios.

function Pessoa({ x, y, s = 1, r = 0, cls = 'fill-carbon' }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`} className={cls}>
      <circle cx="0" cy="-24" r="16" />
      <path d="M-28 38 C-28 8 -16 -2 0 -2 C16 -2 28 8 28 38 Z" />
    </g>
  )
}
function Chip({ x, y, w, texto }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height="24" rx="12" className="fill-surface stroke-carbon/40" strokeWidth="1.5" />
      <text x={x + w / 2} y={y + 16} textAnchor="middle" fontSize="11" fontWeight="600" className="fill-text">
        {texto}
      </text>
    </g>
  )
}
function Coracao({ x, y, s = 1, cls = 'fill-accent' }) {
  return (
    <path
      transform={`translate(${x} ${y}) scale(${s})`}
      d="M0 18 C-16 6 -28 -8 -18 -18 C-10 -26 -2 -22 0 -16 C2 -22 10 -26 18 -18 C28 -8 16 6 0 18 Z"
      className={cls}
    />
  )
}

const CENAS = {
  // capa: equilíbrio entre emoção e dinheiro
  equilibrio: () => (
    <>
      <circle cx="160" cy="92" r="74" className="fill-accent/5" />
      <rect x="58" y="98" width="204" height="7" rx="3.5" className="fill-carbon" />
      <path d="M160 102 L138 152 L182 152 Z" className="fill-carbon" />
      <rect x="116" y="150" width="88" height="7" rx="3.5" className="fill-carbon" />
      <circle cx="160" cy="101" r="6" className="fill-accent" />
      <Coracao x={98} y={78} s={0.95} />
      <circle cx="222" cy="78" r="19" className="fill-surface stroke-accent" strokeWidth="4" />
      <text x="222" y="83" textAnchor="middle" fontSize="13" fontWeight="800" className="fill-accent">
        R$
      </text>
      <circle cx="62" cy="40" r="3" className="fill-accent/60" />
      <circle cx="270" cy="34" r="2.5" className="fill-accent/60" />
      <circle cx="252" cy="130" r="2" className="fill-accent/40" />
    </>
  ),
  // dia puxado: cansaço
  cansaco: () => (
    <>
      <circle cx="150" cy="120" r="80" className="fill-accent/5" />
      <Pessoa x={150} y={140} s={1.15} r={-12} />
      <g transform="translate(200 34)">
        <rect x="0" y="0" width="48" height="24" rx="6" className="fill-none stroke-carbon" strokeWidth="3" />
        <rect x="49" y="8" width="5" height="8" rx="2" className="fill-carbon" />
        <rect x="5" y="5" width="9" height="14" rx="2" className="fill-danger" />
      </g>
      <path d="M100 74 q-9 7 -4 16" className="fill-none stroke-muted-2" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M88 88 q-8 6 -3 14" className="fill-none stroke-muted-2" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  // o celular vibra
  notificacao: () => (
    <>
      <circle cx="80" cy="120" r="70" className="fill-accent/5" />
      <Pessoa x={66} y={140} s={1.1} />
      <rect x="200" y="20" width="84" height="160" rx="16" className="fill-surface stroke-carbon" strokeWidth="3" />
      <rect x="230" y="28" width="24" height="5" rx="2.5" className="fill-carbon/50" />
      <g>
        <rect x="112" y="50" width="164" height="34" rx="11" className="fill-surface stroke-carbon/30" strokeWidth="1.5" />
        <circle cx="129" cy="67" r="7" className="fill-accent" />
        <text x="143" y="71" fontSize="11" fontWeight="600" className="fill-text">
          Dinheiro rápido hoje!
        </text>
      </g>
      <g>
        <rect x="100" y="94" width="164" height="34" rx="11" className="fill-surface stroke-carbon/30" strokeWidth="1.5" />
        <circle cx="117" cy="111" r="7" className="fill-warn" />
        <text x="131" y="115" fontSize="11" fontWeight="600" className="fill-text">
          Crédito pré-aprovado
        </text>
      </g>
      <path d="M294 62 l8 -5 M294 76 h10 M294 90 l8 5" className="stroke-muted-2" strokeWidth="2.5" strokeLinecap="round" />
    </>
  ),
  // as emoções falam alto
  emocoes: () => (
    <>
      <circle cx="160" cy="110" r="72" className="fill-accent/5" />
      <g className="stroke-accent/50" strokeWidth="1.5" strokeDasharray="3 4">
        <line x1="92" y1="40" x2="144" y2="96" />
        <line x1="228" y1="36" x2="176" y2="96" />
        <line x1="100" y1="98" x2="140" y2="108" />
        <line x1="222" y1="94" x2="180" y2="108" />
      </g>
      <Pessoa x={160} y={144} s={1.15} />
      <Chip x={22} y={26} w={70} texto="cansaço" />
      <Chip x={228} y={22} w={72} texto="estresse" />
      <Chip x={12} y={86} w={88} texto="frustração" />
      <Chip x={222} y={82} w={84} texto="ansiedade" />
    </>
  ),
  // a pausa: perceber o impulso
  pausa: () => (
    <>
      <Pessoa x={112} y={140} s={1.15} />
      <circle cx="220" cy="80" r="52" className="fill-none stroke-accent/20" strokeWidth="2" />
      <circle cx="220" cy="80" r="39" className="fill-none stroke-accent/35" strokeWidth="2" />
      <circle cx="220" cy="80" r="27" className="fill-accent" />
      <rect x="209" y="67" width="8" height="26" rx="2.5" className="fill-black" />
      <rect x="223" y="67" width="8" height="26" rx="2.5" className="fill-black" />
    </>
  ),
  // noite sem sono
  noite: () => (
    <>
      <circle cx="262" cy="42" r="18" className="fill-accent" />
      <circle cx="271" cy="35" r="16" className="fill-surface-2" />
      <circle cx="210" cy="28" r="2.5" className="fill-accent/70" />
      <circle cx="232" cy="64" r="2" className="fill-accent/60" />
      <circle cx="296" cy="80" r="2" className="fill-accent/60" />
      <rect x="38" y="98" width="14" height="66" rx="4" className="fill-carbon" />
      <rect x="44" y="126" width="244" height="24" rx="8" className="fill-surface-3" />
      <rect x="56" y="148" width="8" height="18" className="fill-carbon" />
      <rect x="268" y="148" width="8" height="18" className="fill-carbon" />
      <ellipse cx="86" cy="120" rx="27" ry="10" className="fill-surface" />
      <circle cx="94" cy="106" r="16" className="fill-carbon" />
      <circle cx="89" cy="104" r="2.6" className="fill-accent" />
      <circle cx="99" cy="104" r="2.6" className="fill-accent" />
      <rect x="108" y="104" width="176" height="28" rx="13" className="fill-carbon/70" />
    </>
  ),
  // dificuldade de concentração
  foco: () => (
    <>
      <circle cx="160" cy="70" r="66" className="fill-accent/5" />
      <path
        d="M104 50 c8 -18 24 -18 28 -2 c4 14 -16 18 -11 3 c5 -15 24 -18 30 -3 c6 15 -14 18 -9 3 c5 -15 26 -16 30 1"
        className="fill-none stroke-accent"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Pessoa x={150} y={150} s={1.1} />
      <path d="M200 106 h60 a4 4 0 0 1 4 4 v30 h-68 v-30 a4 4 0 0 1 4 -4 z" className="fill-surface stroke-carbon" strokeWidth="3" />
      <rect x="66" y="122" width="40" height="16" rx="2" className="fill-surface-3" transform="rotate(-8 86 130)" />
      <rect x="36" y="140" width="250" height="10" rx="3" className="fill-carbon" />
    </>
  ),
  // isolamento
  isolamento: () => (
    <>
      <Pessoa x={84} y={146} s={1.1} />
      <line x1="150" y1="36" x2="150" y2="164" className="stroke-carbon/40" strokeWidth="2" strokeDasharray="4 7" />
      <Pessoa x={212} y={152} s={0.95} cls="fill-carbon/40" />
      <Pessoa x={262} y={152} s={0.95} cls="fill-carbon/40" />
      <rect x="214" y="44" width="50" height="26" rx="13" className="fill-surface stroke-carbon/30" strokeWidth="1.5" />
      <circle cx="229" cy="57" r="2.6" className="fill-muted-2" />
      <circle cx="239" cy="57" r="2.6" className="fill-muted-2" />
      <circle cx="249" cy="57" r="2.6" className="fill-muted-2" />
    </>
  ),
  // conversar com alguém de confiança
  conversa: () => (
    <>
      <circle cx="160" cy="96" r="80" className="fill-accent/5" />
      <Pessoa x={100} y={146} s={1.1} />
      <Pessoa x={222} y={146} s={1.1} cls="fill-accent/70" />
      <rect x="62" y="30" width="72" height="30" rx="15" className="fill-surface stroke-carbon/30" strokeWidth="1.5" />
      <circle cx="86" cy="45" r="2.8" className="fill-carbon" />
      <circle cx="98" cy="45" r="2.8" className="fill-carbon" />
      <circle cx="110" cy="45" r="2.8" className="fill-carbon" />
      <rect x="188" y="22" width="72" height="30" rx="15" className="fill-accent/20" />
      <circle cx="212" cy="37" r="2.8" className="fill-accent" />
      <circle cx="224" cy="37" r="2.8" className="fill-accent" />
      <circle cx="236" cy="37" r="2.8" className="fill-accent" />
      <Coracao x={161} y={74} s={0.5} />
    </>
  ),
}

function Cena({ nome, className }) {
  const C = CENAS[nome]
  if (!C) return null
  return (
    <div className={cn('overflow-hidden rounded-2xl border border-line bg-surface-2', className)} aria-hidden>
      <svg viewBox="0 0 320 170" className="block h-auto w-full">
        <C />
      </svg>
    </div>
  )
}

