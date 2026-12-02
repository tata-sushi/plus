import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Loader2,
  Check,
  X,
  Pencil,
  ImagePlus,
  Infinity as InfinityIcon,
  PackageX,
  ShieldAlert,
  Clock,
  RotateCcw,
  FileText,
  MapPin,
  Archive,
  ArchiveRestore,
  ChevronRight,
  Gift,
  ShoppingBag,
  Store,
  FileCheck2,
  Trophy,
  Megaphone,
  ShieldCheck,
  SprayCan,
  Smartphone,
  GraduationCap,
  Mic,
  ClipboardList,
  CalendarClock,
  Ticket,
} from 'lucide-react'
import { Header } from '../components/Header.jsx'
import { GovFrame } from '../components/GovFrame.jsx'
import { Section } from '../components/Section.jsx'
import { Card } from '../components/Card.jsx'
import { Avatar } from '../components/Avatar.jsx'
import { RecompensaFoto } from '../components/RecompensaFoto.jsx'
import { PhotoCropper } from '../components/PhotoCropper.jsx'
import { AdminPublicacoes } from '../components/AdminPublicacoes.jsx'
import { AdminConquistas } from '../components/AdminConquistas.jsx'
import { AdminGovernanca } from '../components/AdminGovernanca.jsx'
import { AdminDesafios } from '../components/AdminDesafios.jsx'
import { AdminBanheiros } from '../components/AdminBanheiros.jsx'
import { AdminPodcast } from '../components/AdminPodcast.jsx'
import { AdminLojinha } from '../components/AdminLojinha.jsx'
import { AdminJornada } from '../components/AdminJornada.jsx'
import { Eventos } from './Eventos.jsx'
import { cn } from '../lib/cn'
import { tapHaptic } from '../lib/haptics.js'
import { useAuth } from '../lib/AuthContext.jsx'
import { supabase } from '../lib/supabase.js'

const fmt = (n) => Number(n || 0).toLocaleString('pt-BR')
const TAM_MAX = 15 * 1024 * 1024 // 15 MB

// Título mostrado na barra de volta ao abrir cada seção do painel.
const TITULOS = {
  catalogo: 'Lojinha',
  lojinha: 'Lojinha',
  jornada: 'Lojinha',
  pedidos: 'Pedidos',
  envios: 'Envios',
  conquistas: 'Conquistas',
  comunicados: 'Anúncios',
  governanca: 'Governança',
  aplicativo: 'Aplicativo',
  desafios: 'Desafios',
  banheiros: 'Checklist de limpeza',
  podcast: 'Podcast',
  eventos: 'Eventos',
}

// Hub do painel: menu de navegação (padrão do "Mais") — lista corrida, sem seções.
function MenuHub({ itens, onAbrir, onSair }) {
  return (
    <>
      <div className="hstack gap-2 px-5 pt-1 text-sm">
        <button onClick={onSair} className="hstack gap-1 text-muted tap">
          <ArrowLeft size={16} /> Mais
        </button>
      </div>
      <div className="px-5 pb-24 pt-3">
        <div className="card overflow-hidden">
          {itens.map((it, idx) => {
            const Icon = it.icon
            return (
              <button
                key={it.id}
                onClick={() => onAbrir(it.id)}
                className={cn(
                  'hstack w-full gap-3 px-4 py-3.5 text-left tap',
                  idx > 0 && 'border-t border-line',
                )}
              >
                <div className="grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-accent">
                  <Icon size={18} />
                </div>
                <span className="flex-1 text-sm font-semibold">{it.label}</span>
                {it.badge > 0 && (
                  <span className="grid h-5 min-w-5 place-items-center rounded-full bg-warn/20 px-1 text-[11px] font-bold text-warn">
                    {it.badge}
                  </span>
                )}
                <ChevronRight size={16} className="text-carbon" />
              </button>
            )
          })}
        </div>
      </div>
    </>
  )
}

// Barra de volta ao topo de cada seção aberta.
function BackBar({ titulo, onVoltar }) {
  return (
    <div className="hstack items-center gap-2 px-5 pt-1 text-sm">
      <button onClick={onVoltar} className="hstack gap-1 text-muted tap">
        <ArrowLeft size={16} /> Painel
      </button>
      <ChevronRight size={14} className="text-muted-2" />
      <span className="font-semibold">{titulo}</span>
    </div>
  )
}

// filtro (lista suspensa) no padrão da aba Avisos
const filtroCls =
  'min-w-0 flex-1 rounded-card border border-line bg-surface px-3 py-2 text-xs text-text outline-none'

const STATUS_PEDIDO = {
  solicitado: { label: 'Solicitado', Icon: Clock, cls: 'bg-warn/15 text-warn' },
  entregue: { label: 'Entregue', Icon: Check, cls: 'bg-accent-soft text-accent' },
  cancelado: { label: 'Cancelado', Icon: X, cls: 'bg-danger/15 text-danger' },
}

const STATUS_ENVIO = {
  pendente: { label: 'Pendente', Icon: Clock, cls: 'bg-warn/15 text-warn' },
  aprovado: { label: 'Aprovado', Icon: Check, cls: 'bg-accent-soft text-accent' },
  reprovado: { label: 'Reprovado', Icon: X, cls: 'bg-danger/15 text-danger' },
}

const vazio = {
  id: null,
  titulo: '',
  descricao: '',
  detalhes: '',
  custo: '',
  estoque: '',
  imagem_url: '',
  ativo: true,
  ordem: '',
  limite: '', // limite de resgates por pessoa (vouchers)
  codigos: '', // novos códigos a adicionar (um por linha)
}

function EstoquePill({ estoque }) {
  if (estoque == null)
    return (
      <span className="pill bg-surface-2 text-[10px] text-muted">
        <InfinityIcon size={11} /> Ilimitado
      </span>
    )
  if (estoque <= 0)
    return (
      <span className="pill bg-danger/15 text-[10px] text-danger">
        <PackageX size={11} /> Esgotado
      </span>
    )
  return (
    <span className="pill bg-accent-soft text-[10px] text-accent">{fmt(estoque)} em estoque</span>
  )
}

export function AdminRecompensas() {
  const navigate = useNavigate()
  const { usuario } = useAuth()
  const admin = usuario?.podePublicar
  const isAdminPerfil = (usuario?.perfil || '').toLowerCase() === 'admin'
  // Eventos no hub só pra quem pode gerir (evento_pode_gerir).
  const [podeEventos, setPodeEventos] = useState(false)
  useEffect(() => {
    supabase.rpc('evento_pode_gerir').then(({ data }) => setPodeEventos(!!data))
  }, [])

  // 'menu' = hub (padrão) · demais = seção aberta
  const [aba, setAba] = useState('menu')
  const [filtroCat, setFiltroCat] = useState('todas') // todas | ativas | inativas
  const [filtroPed, setFiltroPed] = useState('todos') // todos | solicitado | entregue | cancelado
  const [filtroEnv, setFiltroEnv] = useState('todos') // todos | pendente | aprovado | reprovado
  const [verArquivados, setVerArquivados] = useState(false)
  const [itens, setItens] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [editando, setEditando] = useState(null) // objeto do formulário ou null
  const [vInfo, setVInfo] = useState(null) // {por_voucher, limite, total, livres, usados} da recompensa aberta
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  // pedidos (resgates a entregar)
  const [pedidos, setPedidos] = useState([])
  const [carregandoPedidos, setCarregandoPedidos] = useState(true)
  const [acaoId, setAcaoId] = useState(null) // id do pedido em atualização
  const [cancelando, setCancelando] = useState(null) // pedido aguardando confirmação

  // envios (cartões de ponto a moderar)
  const [envios, setEnvios] = useState([])
  const [carregandoEnvios, setCarregandoEnvios] = useState(true)
  const [acaoEnvio, setAcaoEnvio] = useState(null) // id do envio em ação
  const [reprovando, setReprovando] = useState(null) // envio aguardando motivo
  const [motivo, setMotivo] = useState('')
  const [anexoBusy, setAnexoBusy] = useState(null) // id do envio abrindo o anexo

  // foto em edição
  const [arquivo, setArquivo] = useState(null)
  const [previewUrl, setPreviewUrl] = useState('')
  const inputFoto = useRef(null)
  const cropperRef = useRef(null)

  const carregar = useCallback(async () => {
    const { data } = await supabase.rpc('admin_listar_recompensas')
    setItens(data || [])
    setCarregando(false)
  }, [])

  const carregarPedidos = useCallback(async () => {
    const { data } = await supabase.rpc('admin_listar_pedidos')
    setPedidos(data || [])
    setCarregandoPedidos(false)
  }, [])

  const carregarEnvios = useCallback(async () => {
    const { data } = await supabase.rpc('admin_listar_envios')
    setEnvios(data || [])
    setCarregandoEnvios(false)
  }, [])

  useEffect(() => {
    if (admin) {
      carregar()
      carregarPedidos()
      carregarEnvios()
    } else {
      setCarregando(false)
      setCarregandoPedidos(false)
      setCarregandoEnvios(false)
    }
  }, [admin, carregar, carregarPedidos, carregarEnvios])

  async function verAnexo(env) {
    setAnexoBusy(env.id)
    const { data } = await supabase.storage.from('envios').createSignedUrl(env.arquivo_path, 3600)
    setAnexoBusy(null)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener')
  }

  async function moderar(env, status, motivoTxt) {
    tapHaptic()
    setAcaoEnvio(env.id)
    const { data, error } = await supabase.rpc('admin_moderar_envio', {
      p_envio: env.id,
      p_status: status,
      p_motivo: motivoTxt || null,
    })
    setAcaoEnvio(null)
    setReprovando(null)
    setMotivo('')
    if (error || !data?.ok) return
    setEnvios((prev) =>
      prev.map((e) =>
        e.id === env.id ? { ...e, status, motivo: status === 'reprovado' ? motivoTxt : null } : e,
      ),
    )
  }

  const enviosPendentes = envios.filter((e) => e.status === 'pendente').length

  async function atualizarStatus(pedido, status) {
    tapHaptic()
    setAcaoId(pedido.id)
    const { data, error } = await supabase.rpc('admin_atualizar_resgate', {
      p_id: pedido.id,
      p_status: status,
    })
    setAcaoId(null)
    setCancelando(null)
    if (error || !data?.ok) return
    setPedidos((prev) => prev.map((p) => (p.id === pedido.id ? { ...p, status } : p)))
    // cancelar/reativar mexe no estoque — recarrega o catálogo
    carregar()
  }

  const pendentes = pedidos.filter((p) => p.status === 'solicitado').length

  // listas filtradas pela lista suspensa + arquivados de cada aba
  const itensView = itens.filter(
    (i) =>
      (verArquivados ? i.arquivado : !i.arquivado) &&
      (filtroCat === 'todas' || (filtroCat === 'ativas' ? i.ativo : !i.ativo)),
  )
  const pedidosView = pedidos.filter(
    (p) =>
      (verArquivados ? p.arquivado : !p.arquivado) &&
      (filtroPed === 'todos' || p.status === filtroPed),
  )
  const enviosView = envios.filter(
    (e) =>
      (verArquivados ? e.arquivado : !e.arquivado) &&
      (filtroEnv === 'todos' || e.status === filtroEnv),
  )

  async function arquivarRecompensa(item, arquivar) {
    tapHaptic()
    setItens((prev) => prev.map((i) => (i.id === item.id ? { ...i, arquivado: arquivar } : i)))
    const { error } = await supabase.rpc('admin_arquivar_recompensa', {
      p_id: item.id,
      p_arquivado: arquivar,
    })
    if (error)
      setItens((prev) => prev.map((i) => (i.id === item.id ? { ...i, arquivado: !arquivar } : i)))
  }

  async function arquivarPedido(pd, arquivar) {
    tapHaptic()
    setPedidos((prev) => prev.map((p) => (p.id === pd.id ? { ...p, arquivado: arquivar } : p)))
    const { error } = await supabase.rpc('admin_arquivar_pedido', {
      p_id: pd.id,
      p_arquivado: arquivar,
    })
    if (error)
      setPedidos((prev) => prev.map((p) => (p.id === pd.id ? { ...p, arquivado: !arquivar } : p)))
  }

  async function arquivarEnvio(env, arquivar) {
    tapHaptic()
    setEnvios((prev) => prev.map((e) => (e.id === env.id ? { ...e, arquivado: arquivar } : e)))
    const { error } = await supabase.rpc('admin_arquivar_envio', {
      p_id: env.id,
      p_arquivado: arquivar,
    })
    if (error)
      setEnvios((prev) => prev.map((e) => (e.id === env.id ? { ...e, arquivado: !arquivar } : e)))
  }

  function limparFoto() {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setArquivo(null)
    setPreviewUrl('')
  }

  function abrir(item) {
    tapHaptic()
    limparFoto()
    setErro('')
    setVInfo(null)
    setEditando(
      item
        ? {
            id: item.id,
            titulo: item.titulo || '',
            descricao: item.descricao || '',
            detalhes: item.detalhes || '',
            custo: String(item.custo ?? ''),
            estoque: item.estoque == null ? '' : String(item.estoque),
            imagem_url: item.imagem_url || '',
            ativo: item.ativo,
            ordem: item.ordem == null ? '' : String(item.ordem),
            limite: item.limite_por_pessoa == null ? '' : String(item.limite_por_pessoa),
            codigos: '',
          }
        : { ...vazio },
    )
    // carrega info de vouchers (total/livres/usados + limite) da recompensa
    if (item?.id) {
      supabase.rpc('admin_recompensa_vouchers_info', { p_id: item.id }).then(({ data }) => {
        if (!data) return
        setVInfo(data)
        setEditando((s) =>
          s && s.id === item.id && data.limite != null ? { ...s, limite: String(data.limite) } : s,
        )
      })
    }
  }

  function fechar() {
    limparFoto()
    setEditando(null)
    setVInfo(null)
    setErro('')
  }

  function escolherFoto(e) {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (!f.type.startsWith('image/')) {
      setErro('Selecione uma imagem.')
      return
    }
    if (f.size > TAM_MAX) {
      setErro('Imagem muito grande (máx. 15 MB).')
      return
    }
    setErro('')
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setArquivo(f)
    setPreviewUrl(URL.createObjectURL(f))
  }

  const custoNum = Number(editando?.custo)
  const podeSalvar =
    !!editando &&
    editando.titulo.trim() !== '' &&
    Number.isFinite(custoNum) &&
    custoNum > 0 &&
    !salvando

  async function salvar() {
    if (!podeSalvar) return
    tapHaptic()
    setSalvando(true)
    setErro('')

    let imagem_url = editando.imagem_url || null

    // sobe a nova foto (recorte 1:1), se houver
    if (arquivo) {
      const blob = (await cropperRef.current?.getBlob()) || arquivo
      const caminho = `${crypto.randomUUID()}.jpg`
      const { error: upErr } = await supabase.storage
        .from('recompensas')
        .upload(caminho, blob, { cacheControl: '3600', contentType: 'image/jpeg' })
      if (upErr) {
        setSalvando(false)
        setErro('Não foi possível enviar a imagem.')
        return
      }
      imagem_url = supabase.storage.from('recompensas').getPublicUrl(caminho).data.publicUrl
    }

    const estoqueTxt = String(editando.estoque).trim()
    const estoque = estoqueTxt === '' ? null : Math.max(0, parseInt(estoqueTxt, 10) || 0)
    const ordemTxt = String(editando.ordem ?? '').trim()
    const ordem = ordemTxt === '' ? itens.length : Number(ordemTxt)

    const { data: savedId, error } = await supabase.rpc('admin_salvar_recompensa', {
      p_id: editando.id,
      p_titulo: editando.titulo.trim(),
      p_descricao: editando.descricao.trim() || null,
      p_custo: Math.round(custoNum),
      p_estoque: estoque,
      p_imagem_url: imagem_url,
      p_ativo: editando.ativo,
      p_ordem: ordem,
      p_detalhes: editando.detalhes.trim() || null,
    })
    if (error) {
      setSalvando(false)
      setErro('Não foi possível salvar. Tente novamente.')
      return
    }

    // Vouchers: grava limite por pessoa e adiciona novos códigos (quando houver).
    const id = savedId || editando.id
    const codigos = editando.codigos
      .split('\n')
      .map((c) => c.trim())
      .filter(Boolean)
    const limiteTxt = String(editando.limite).trim()
    const limite = limiteTxt === '' ? null : Math.max(1, parseInt(limiteTxt, 10) || 1)
    if (id && (codigos.length > 0 || limite != null || vInfo?.por_voucher)) {
      const { error: vErr } = await supabase.rpc('admin_recompensa_voucher_set', {
        p_id: id,
        p_limite: limite,
        p_codigos: codigos,
      })
      if (vErr) {
        setSalvando(false)
        setErro('Recompensa salva, mas não foi possível gravar os códigos. Tente de novo.')
        return
      }
    }

    setSalvando(false)
    fechar()
    setCarregando(true)
    carregar()
  }

  async function alternarAtivo(item) {
    tapHaptic()
    setItens((prev) => prev.map((i) => (i.id === item.id ? { ...i, ativo: !i.ativo } : i)))
    const { error } = await supabase.rpc('admin_salvar_recompensa', {
      p_id: item.id,
      p_titulo: item.titulo,
      p_descricao: item.descricao,
      p_custo: item.custo,
      p_estoque: item.estoque,
      p_imagem_url: item.imagem_url,
      p_ativo: !item.ativo,
      p_ordem: item.ordem,
      p_detalhes: item.detalhes,
    })
    if (error) {
      setItens((prev) => prev.map((i) => (i.id === item.id ? { ...i, ativo: item.ativo } : i)))
    }
  }

  if (!admin) {
    return (
      <>
        <Header title="Administração" />
        <div className="grid place-items-center px-8 py-20 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-full bg-danger/15 text-danger">
            <ShieldAlert size={26} />
          </span>
          <div className="mt-4 font-display text-base font-bold">Acesso restrito</div>
          <p className="mt-1 text-sm text-muted">
            Só administradores podem cadastrar recompensas.
          </p>
          <button onClick={() => navigate('/mais')} className="btn-primary mt-6 !py-2.5">
            Voltar
          </button>
        </div>
      </>
    )
  }

  // Menu do hub (padrão do "Mais"): lista corrida, um botão abaixo do outro.
  // Banheiros só p/ perfil admin.
  const itensMenu = [
    { id: 'lojinha', label: 'Lojinha', icon: Store },
    { id: 'pedidos', label: 'Pedidos', icon: ShoppingBag, badge: pendentes },
    { id: 'envios', label: 'Envios', icon: FileCheck2, badge: enviosPendentes },
    { id: 'conquistas', label: 'Conquistas', icon: Trophy },
    { id: 'desafios', label: 'Desafios', icon: GraduationCap },
    { id: 'podcast', label: 'Podcast', icon: Mic },
    { id: 'comunicados', label: 'Anúncios', icon: Megaphone },
    ...(podeEventos ? [{ id: 'eventos', label: 'Eventos', icon: CalendarClock }] : []),
    ...(isAdminPerfil ? [{ id: 'banheiros', label: 'Checklist de limpeza', icon: SprayCan }] : []),
    { id: 'governanca', label: 'Governança', icon: ShieldCheck },
    { id: 'aplicativo', label: 'Aplicativo', icon: Smartphone },
  ]

  return (
    <>
      <Header title="Administração" />

      {aba === 'menu' ? (
        <MenuHub
          itens={itensMenu}
          onAbrir={setAba}
          onSair={() => navigate('/mais')}
        />
      ) : (
        <>
          <BackBar titulo={TITULOS[aba]} onVoltar={() => setAba('menu')} />
          {['lojinha', 'jornada', 'catalogo'].includes(aba) && (
            <div className="px-5 pt-3">
              <div className="grid grid-cols-3 gap-1 rounded-full border border-line bg-surface-2 p-1">
                {[
                  ['lojinha', 'Compras'],
                  ['jornada', 'Jornada'],
                  ['catalogo', 'Recompensas'],
                ].map(([id, label]) => (
                  <button
                    key={id}
                    onClick={() => {
                      tapHaptic()
                      setAba(id)
                    }}
                    className={cn(
                      'rounded-full py-2 text-sm font-semibold transition-colors tap',
                      aba === id ? 'bg-accent text-black shadow-sm' : 'text-muted',
                    )}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {aba === 'lojinha' ? (
        <AdminLojinha />
      ) : aba === 'jornada' ? (
        <AdminJornada />
      ) : aba === 'banheiros' ? (
        <AdminBanheiros />
      ) : aba === 'podcast' ? (
        <AdminPodcast />
      ) : aba === 'desafios' ? (
        <AdminDesafios />
      ) : aba === 'aplicativo' ? (
        <AdminGovernanca scope="app" />
      ) : aba === 'governanca' ? (
        <AdminGovernanca scope="governanca" />
      ) : aba === 'conquistas' ? (
        <AdminConquistas />
      ) : aba === 'comunicados' ? (
        <AdminPublicacoes />
      ) : aba === 'eventos' ? (
        <Eventos embutido />
      ) : aba === 'envios' ? (
        <>
          <div className="hstack gap-2 px-5 pt-4">
            <select
              value={filtroEnv}
              onChange={(e) => setFiltroEnv(e.target.value)}
              className={filtroCls}
            >
              <option value="todos">Todos os status</option>
              <option value="pendente">Pendentes</option>
              <option value="aprovado">Aprovados</option>
              <option value="reprovado">Reprovados</option>
            </select>
            <button
              onClick={() => setVerArquivados((v) => !v)}
              aria-label={verArquivados ? 'Ver ativos' : 'Ver arquivados'}
              className={cn(
                'shrink-0 rounded-card border px-2.5 py-2 tap',
                verArquivados
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line text-muted',
              )}
            >
              <Archive size={16} />
            </button>
          </div>
          {carregandoEnvios ? (
          <div className="hstack justify-center py-16 text-muted-2">
            <Loader2 size={22} className="animate-spin" />
          </div>
        ) : (
          <Section
            className="mt-4"
            title={`${verArquivados ? 'Arquivados' : 'Envios'} (${enviosView.length})`}
          >
            {enviosView.length === 0 ? (
              <div className="card p-8 text-center text-sm text-muted">
                Nenhum envio ainda. Quando alguém anexar um arquivo num desafio de envio,
                aparece aqui pra você aprovar ou reprovar.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {enviosView.map((env) => {
                  const st = STATUS_ENVIO[env.status] || STATUS_ENVIO.pendente
                  const StIcon = st.Icon
                  const ocupado = acaoEnvio === env.id
                  return (
                    <Card key={env.id} className="!p-3">
                      <div className="hstack gap-3">
                        <Avatar name={env.nome || '—'} size={40} />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold">
                            {env.nome || 'Colaborador'}
                          </div>
                          <div className="truncate text-xs text-muted">{env.treinamento_titulo}</div>
                          {env.agendado_data && (
                            <div className="truncate text-[11px] font-semibold text-accent">
                              Agendou: {env.agendado_data.split('-').reverse().slice(0, 2).join('/')}
                              {env.agendado_hora ? ` às ${env.agendado_hora}` : ''}
                            </div>
                          )}
                          <div className="text-[11px] text-muted-2">
                            {new Date(env.enviado_em).toLocaleDateString('pt-BR')} · matrícula{' '}
                            {env.matricula}
                          </div>
                        </div>
                        <span className={cn('pill shrink-0 text-[10px]', st.cls)}>
                          <StIcon size={11} /> {st.label}
                        </span>
                      </div>

                      {env.status === 'reprovado' && env.motivo && (
                        <p className="mt-2 rounded-lg bg-danger/10 px-3 py-2 text-[11px] text-muted">
                          Motivo: {env.motivo}
                        </p>
                      )}

                      <div className="mt-3 hstack justify-between gap-2 border-t border-line pt-3">
                        <div className="hstack gap-2">
                          {env.arquivo_tipo === 'checkin' ? (
                            <span className="hstack gap-1.5 px-1 text-xs font-medium text-muted">
                              <MapPin size={14} /> Check de comparecimento
                            </span>
                          ) : (
                            <button
                              onClick={() => verAnexo(env)}
                              disabled={anexoBusy === env.id}
                              className="btn-ghost !py-2 text-xs text-muted"
                            >
                              {anexoBusy === env.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <>
                                  <FileText size={14} /> Ver anexo
                                </>
                              )}
                            </button>
                          )}
                          <button
                            onClick={() => arquivarEnvio(env, !env.arquivado)}
                            aria-label={env.arquivado ? 'Restaurar' : 'Arquivar'}
                            className="grid h-8 w-8 place-items-center rounded-full bg-surface-2 text-muted-2 tap"
                          >
                            {env.arquivado ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                          </button>
                        </div>
                        {ocupado ? (
                          <Loader2 size={16} className="animate-spin text-muted-2" />
                        ) : (
                          <div className="hstack gap-2">
                            {env.status !== 'reprovado' && (
                              <button
                                onClick={() => setReprovando(env)}
                                className="btn-ghost !py-2 text-xs text-danger"
                              >
                                Reprovar
                              </button>
                            )}
                            {env.status !== 'aprovado' && (
                              <button
                                onClick={() => moderar(env, 'aprovado')}
                                className="btn-primary !py-2 text-xs"
                              >
                                <Check size={14} /> Aprovar
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </Section>
          )}
        </>
      ) : aba === 'pedidos' ? (
        <>
          <div className="hstack gap-2 px-5 pt-4">
            <select
              value={filtroPed}
              onChange={(e) => setFiltroPed(e.target.value)}
              className={filtroCls}
            >
              <option value="todos">Todos os status</option>
              <option value="solicitado">Solicitados</option>
              <option value="entregue">Entregues</option>
              <option value="cancelado">Cancelados</option>
            </select>
            <button
              onClick={() => setVerArquivados((v) => !v)}
              aria-label={verArquivados ? 'Ver ativos' : 'Ver arquivados'}
              className={cn(
                'shrink-0 rounded-card border px-2.5 py-2 tap',
                verArquivados
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line text-muted',
              )}
            >
              <Archive size={16} />
            </button>
          </div>
          {carregandoPedidos ? (
          <div className="hstack justify-center py-16 text-muted-2">
            <Loader2 size={22} className="animate-spin" />
          </div>
        ) : (
          <Section
            className="mt-4"
            title={`${verArquivados ? 'Arquivados' : 'Pedidos'} (${pedidosView.length})`}
          >
            {pedidosView.length === 0 ? (
              <div className="card p-8 text-center text-sm text-muted">
                Nenhum pedido ainda. Quando alguém resgatar uma recompensa, aparece aqui pra você
                entregar.
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                {pedidosView.map((pd) => {
                  const st = STATUS_PEDIDO[pd.status] || STATUS_PEDIDO.solicitado
                  const StIcon = st.Icon
                  const ocupado = acaoId === pd.id
                  return (
                    <Card key={pd.id} className="!p-3">
                      <div className="hstack gap-3">
                        <div className="relative shrink-0">
                          <Avatar name={pd.nome || '—'} size={40} />
                          <span className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-surface text-sm ring-2 ring-surface">
                            {pd.emoji || '🎁'}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold">{pd.nome || 'Colaborador'}</div>
                          <div className="truncate text-xs text-muted">{pd.titulo}</div>
                          <div className="text-[11px] text-muted-2">
                            {new Date(pd.created_at).toLocaleDateString('pt-BR')} · {fmt(pd.custo)} pts
                          </div>
                        </div>
                        <span className={cn('pill shrink-0 text-[10px]', st.cls)}>
                          <StIcon size={11} /> {st.label}
                        </span>
                      </div>

                      <div className="mt-3 hstack justify-between gap-2 border-t border-line pt-3">
                        <button
                          onClick={() => arquivarPedido(pd, !pd.arquivado)}
                          aria-label={pd.arquivado ? 'Restaurar' : 'Arquivar'}
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-surface-2 text-muted-2 tap"
                        >
                          {pd.arquivado ? <ArchiveRestore size={14} /> : <Archive size={14} />}
                        </button>
                        <div className="hstack gap-2">
                          {ocupado ? (
                          <Loader2 size={16} className="animate-spin text-muted-2" />
                        ) : pd.status === 'solicitado' ? (
                          <>
                            <button
                              onClick={() => setCancelando(pd)}
                              className="btn-ghost !py-2 text-xs text-danger"
                            >
                              Cancelar
                            </button>
                            <button
                              onClick={() => atualizarStatus(pd, 'entregue')}
                              className="btn-primary !py-2 text-xs"
                            >
                              <Check size={14} /> Marcar entregue
                            </button>
                          </>
                        ) : pd.status === 'entregue' ? (
                          <button
                            onClick={() => setCancelando(pd)}
                            className="btn-ghost !py-2 text-xs text-muted"
                          >
                            <RotateCcw size={13} /> Cancelar e estornar
                          </button>
                        ) : (
                          <button
                            onClick={() => atualizarStatus(pd, 'solicitado')}
                            className="btn-ghost !py-2 text-xs text-muted"
                          >
                            <RotateCcw size={13} /> Reabrir
                          </button>
                        )}
                        </div>
                      </div>
                    </Card>
                  )
                })}
              </div>
            )}
          </Section>
          )}
        </>
      ) : (
        <>
          <div className="hstack gap-2 px-5 pt-4">
            <button
              onClick={() => abrir(null)}
              className="btn-primary shrink-0 !px-3 !py-2 text-xs"
            >
              <Plus size={15} /> Nova
            </button>
            <select
              value={filtroCat}
              onChange={(e) => setFiltroCat(e.target.value)}
              className={filtroCls}
            >
              <option value="todas">Todas</option>
              <option value="ativas">Ativas</option>
              <option value="inativas">Inativas</option>
            </select>
            <button
              onClick={() => setVerArquivados((v) => !v)}
              aria-label={verArquivados ? 'Ver ativos' : 'Ver arquivados'}
              className={cn(
                'shrink-0 rounded-card border px-2.5 py-2 tap',
                verArquivados
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line text-muted',
              )}
            >
              <Archive size={16} />
            </button>
          </div>
          {carregando ? (
        <div className="hstack justify-center py-16 text-muted-2">
          <Loader2 size={22} className="animate-spin" />
        </div>
      ) : (
        <Section
          className="mt-4"
          title={`${verArquivados ? 'Arquivados' : 'Recompensas'} (${itensView.length})`}
        >
          {itensView.length === 0 ? (
            <div className="card p-8 text-center text-sm text-muted">
              Nenhuma recompensa cadastrada. Toque em <span className="font-semibold">Nova</span> pra
              criar a primeira.
            </div>
          ) : (
            <div className="flex flex-col gap-2.5">
              {itensView.map((item) => (
                <Card key={item.id} className={cn('!p-3', !item.ativo && 'opacity-60')}>
                  <div className="hstack gap-3">
                    <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-accent-soft text-2xl">
                      <RecompensaFoto
                        src={item.imagem_url}
                        emoji={item.emoji}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{item.titulo}</div>
                      <div className="mt-0.5 text-xs font-semibold text-accent">
                        {fmt(item.custo)} pts
                      </div>
                      <div className="mt-1.5 hstack gap-2">
                        <EstoquePill estoque={item.estoque} />
                        {!item.ativo && (
                          <span className="pill bg-surface-2 text-[10px] text-muted-2">Inativo</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-2">
                      <div className="hstack gap-2">
                        <button
                          onClick={() => abrir(item)}
                          className="grid h-9 w-9 place-items-center rounded-full bg-surface-2 text-muted tap"
                          aria-label="Editar"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          onClick={() => arquivarRecompensa(item, !item.arquivado)}
                          aria-label={item.arquivado ? 'Restaurar' : 'Arquivar'}
                          className="grid h-9 w-9 place-items-center rounded-full bg-surface-2 text-muted-2 tap"
                        >
                          {item.arquivado ? <ArchiveRestore size={15} /> : <Archive size={15} />}
                        </button>
                      </div>
                      <button
                        onClick={() => alternarAtivo(item)}
                        className={cn(
                          'relative h-6 w-10 rounded-full transition-colors tap',
                          item.ativo ? 'bg-accent' : 'bg-surface-2',
                        )}
                        aria-label={item.ativo ? 'Desativar' : 'Ativar'}
                      >
                        <span
                          className={cn(
                            'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all',
                            item.ativo ? 'left-[18px]' : 'left-0.5',
                          )}
                        />
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </Section>
          )}
        </>
      )}
        </>
      )}

      {/* Editor */}
      {editando && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-card border border-line bg-surface">
            <div className="hstack justify-between border-b border-line px-5 py-3.5">
              <div className="font-display text-base font-bold">
                {editando.id ? 'Editar recompensa' : 'Nova recompensa'}
              </div>
              <button onClick={fechar} className="text-muted tap" aria-label="Fechar">
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {/* Foto */}
              <div className="text-[11px] font-semibold uppercase tracking-widest text-muted">
                Foto
              </div>
              <input
                ref={inputFoto}
                type="file"
                accept="image/*"
                onChange={escolherFoto}
                className="hidden"
              />
              <div className="mt-2">
                {previewUrl ? (
                  <div className="relative">
                    <PhotoCropper ref={cropperRef} src={previewUrl} />
                    <button
                      onClick={limparFoto}
                      className="absolute right-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white backdrop-blur tap"
                      aria-label="Remover foto"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : editando.imagem_url ? (
                  <div className="relative">
                    <img
                      src={editando.imagem_url}
                      alt=""
                      className="aspect-square w-full rounded-2xl object-cover"
                    />
                    <button
                      onClick={() => inputFoto.current?.click()}
                      className="absolute bottom-2 right-2 z-10 hstack gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur tap"
                    >
                      <ImagePlus size={14} /> Trocar
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => inputFoto.current?.click()}
                    className="grid aspect-square w-full place-items-center rounded-2xl border border-dashed border-line bg-surface-2 text-muted tap"
                  >
                    <div className="text-center">
                      <ImagePlus size={26} className="mx-auto" />
                      <div className="mt-1.5 text-xs font-semibold">Adicionar foto (1:1)</div>
                    </div>
                  </button>
                )}
              </div>

              {/* Título */}
              <label className="mt-4 block text-[11px] font-semibold uppercase tracking-widest text-muted">
                Título
              </label>
              <input
                value={editando.titulo}
                onChange={(e) => setEditando((s) => ({ ...s, titulo: e.target.value }))}
                placeholder="Ex.: Caixa de bombom"
                className="mt-1.5 w-full rounded-card border border-line bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted-2"
              />

              {/* Descrição */}
              <label className="mt-4 block text-[11px] font-semibold uppercase tracking-widest text-muted">
                Descrição <span className="normal-case text-muted-2">(opcional)</span>
              </label>
              <textarea
                value={editando.descricao}
                onChange={(e) => setEditando((s) => ({ ...s, descricao: e.target.value }))}
                placeholder="Resumo curto (aparece no card)…"
                rows={2}
                className="mt-1.5 w-full resize-none rounded-card border border-line bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted-2"
              />

              {/* Como usar / regras */}
              <label className="mt-4 block text-[11px] font-semibold uppercase tracking-widest text-muted">
                Como usar / regras <span className="normal-case text-muted-2">(opcional)</span>
              </label>
              <textarea
                value={editando.detalhes}
                onChange={(e) => setEditando((s) => ({ ...s, detalhes: e.target.value }))}
                placeholder={'Regras de uso, retirada, validade…\nUma linha por regra.'}
                rows={5}
                className="mt-1.5 w-full resize-none rounded-card border border-line bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted-2"
              />
              <div className="mt-1.5 text-[11px] text-muted-2">
                Aparece na janelinha de detalhes quando o colaborador toca no item.
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                {/* Custo */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted">
                    Pontos
                  </label>
                  <input
                    value={editando.custo}
                    onChange={(e) =>
                      setEditando((s) => ({ ...s, custo: e.target.value.replace(/\D/g, '') }))
                    }
                    inputMode="numeric"
                    placeholder="0"
                    className="mt-1.5 w-full rounded-card border border-line bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted-2"
                  />
                </div>
                {/* Estoque */}
                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-widest text-muted">
                    Quantidade
                  </label>
                  <input
                    value={editando.estoque}
                    onChange={(e) =>
                      setEditando((s) => ({ ...s, estoque: e.target.value.replace(/\D/g, '') }))
                    }
                    inputMode="numeric"
                    placeholder="Ilimitado"
                    className="mt-1.5 w-full rounded-card border border-line bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted-2"
                  />
                </div>
              </div>
              <div className="mt-1.5 text-[11px] text-muted-2">
                Deixe a quantidade em branco para estoque ilimitado. A cada resgate, ela diminui em 1.
              </div>

              {/* Ordem de exibição */}
              <label className="mt-4 block text-[11px] font-semibold uppercase tracking-widest text-muted">
                Ordem <span className="normal-case text-muted-2">(menor aparece primeiro)</span>
              </label>
              <input
                value={editando.ordem}
                onChange={(e) =>
                  setEditando((s) => ({ ...s, ordem: e.target.value.replace(/\D/g, '') }))
                }
                inputMode="numeric"
                placeholder="0"
                className="mt-1.5 w-full rounded-card border border-line bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted-2"
              />
              <div className="mt-1.5 text-[11px] text-muted-2">
                Define a posição na lojinha. Ex.: 1, 2, 3… — o menor vem primeiro. Em branco, entra no fim.
              </div>

              {/* Ativo */}
              <button
                onClick={() => setEditando((s) => ({ ...s, ativo: !s.ativo }))}
                className="mt-4 hstack w-full justify-between rounded-card border border-line bg-surface px-4 py-3 tap"
              >
                <div className="text-left">
                  <div className="text-sm font-semibold">Disponível no catálogo</div>
                  <div className="text-[11px] text-muted">
                    {editando.ativo ? 'Visível pra todos' : 'Oculto — rascunho'}
                  </div>
                </div>
                <span
                  className={cn(
                    'relative h-6 w-10 shrink-0 rounded-full transition-colors',
                    editando.ativo ? 'bg-accent' : 'bg-surface-2',
                  )}
                >
                  <span
                    className={cn(
                      'absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all',
                      editando.ativo ? 'left-[18px]' : 'left-0.5',
                    )}
                  />
                </span>
              </button>

              {/* Entrega por voucher (códigos) */}
              <div className="mt-4 rounded-card border border-line bg-surface-2/40 p-4">
                <div className="hstack gap-2">
                  <Ticket size={15} className="text-accent" />
                  <div className="text-sm font-semibold">Entrega por voucher</div>
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  Cadastre códigos prontos. No resgate, o colaborador recebe um código único na
                  hora — sem envio manual.
                </p>

                {vInfo?.por_voucher && (
                  <div className="mt-3 hstack flex-wrap gap-1.5">
                    <span className="pill bg-surface-2 text-[10px] text-muted">
                      {fmt(vInfo.total)} códigos
                    </span>
                    <span className="pill bg-accent-soft text-[10px] text-accent">
                      {fmt(vInfo.livres)} disponíveis
                    </span>
                    <span className="pill bg-surface-2 text-[10px] text-muted">
                      {fmt(vInfo.usados)} usados
                    </span>
                  </div>
                )}

                <label className="mt-3 block text-[11px] font-semibold uppercase tracking-widest text-muted">
                  Limite por pessoa <span className="normal-case text-muted-2">(opcional)</span>
                </label>
                <input
                  value={editando.limite}
                  onChange={(e) =>
                    setEditando((s) => ({ ...s, limite: e.target.value.replace(/\D/g, '') }))
                  }
                  inputMode="numeric"
                  placeholder="Sem limite"
                  className="mt-1.5 w-full rounded-card border border-line bg-surface px-4 py-3 text-sm outline-none placeholder:text-muted-2"
                />

                <label className="mt-3 block text-[11px] font-semibold uppercase tracking-widest text-muted">
                  {vInfo?.por_voucher ? 'Adicionar códigos' : 'Códigos'}{' '}
                  <span className="normal-case text-muted-2">(um por linha)</span>
                </label>
                <textarea
                  value={editando.codigos}
                  onChange={(e) => setEditando((s) => ({ ...s, codigos: e.target.value }))}
                  placeholder={'XYZ-001\nXYZ-002\nXYZ-003'}
                  rows={4}
                  className="mt-1.5 w-full resize-none rounded-card border border-line bg-surface px-4 py-3 font-mono text-sm outline-none placeholder:text-muted-2"
                />
                <div className="mt-1.5 text-[11px] text-muted-2">
                  Cada código é entregue uma única vez.{' '}
                  {vInfo?.por_voucher
                    ? 'Os novos somam ao estoque; códigos repetidos são ignorados.'
                    : 'Com códigos cadastrados, a “Quantidade” passa a ser gerida automaticamente.'}
                </div>
              </div>

              {erro && <div className="mt-3 text-xs font-medium text-danger">{erro}</div>}
            </div>

            <div className="hstack gap-2 border-t border-line px-5 py-3.5">
              <button
                onClick={fechar}
                disabled={salvando}
                className="btn-ghost flex-1 !py-3 text-sm text-muted"
              >
                Cancelar
              </button>
              <button
                onClick={salvar}
                disabled={!podeSalvar}
                className={cn('btn-primary flex-1 !py-3 text-sm', !podeSalvar && 'opacity-50')}
              >
                {salvando ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <>
                    <Check size={16} /> Salvar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmação de cancelamento (estorna pontos) */}
      {cancelando && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-card border border-line bg-surface p-5">
            <div className="font-display text-base font-bold leading-tight">Cancelar resgate?</div>
            <p className="mt-2 text-sm text-muted">
              O resgate de <span className="font-semibold text-text">{cancelando.titulo}</span> de{' '}
              <span className="font-semibold text-text">{cancelando.nome || 'colaborador'}</span> será
              cancelado. Os <span className="font-semibold text-accent">{fmt(cancelando.custo)} pts</span>{' '}
              voltam pro saldo e o estoque é reposto.
            </p>
            <div className="mt-4 hstack gap-2">
              <button
                onClick={() => setCancelando(null)}
                disabled={acaoId === cancelando.id}
                className="btn-ghost flex-1 !py-2.5 text-sm text-muted"
              >
                Voltar
              </button>
              <button
                onClick={() => atualizarStatus(cancelando, 'cancelado')}
                disabled={acaoId === cancelando.id}
                className={cn(
                  'flex-1 rounded-card bg-danger !py-2.5 text-sm font-semibold text-white',
                  acaoId === cancelando.id && 'opacity-60',
                )}
              >
                {acaoId === cancelando.id ? (
                  <Loader2 size={16} className="mx-auto animate-spin" />
                ) : (
                  'Cancelar e estornar'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reprovar envio (motivo) */}
      {reprovando && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-card border border-line bg-surface p-5">
            <div className="font-display text-base font-bold leading-tight">Reprovar cartão?</div>
            <p className="mt-1.5 text-sm text-muted">
              De <span className="font-semibold text-text">{reprovando.nome || 'colaborador'}</span>.
              Diga o motivo (opcional) — ele verá pra corrigir e reenviar.
            </p>
            <textarea
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              rows={3}
              placeholder="Ex.: cartão sem assinatura, falta no dia 05…"
              className="mt-3 w-full resize-none rounded-card border border-line bg-surface px-3 py-2.5 text-sm outline-none placeholder:text-muted-2"
            />
            <div className="mt-4 hstack gap-2">
              <button
                onClick={() => {
                  setReprovando(null)
                  setMotivo('')
                }}
                disabled={acaoEnvio === reprovando.id}
                className="btn-ghost flex-1 !py-2.5 text-sm text-muted"
              >
                Voltar
              </button>
              <button
                onClick={() => moderar(reprovando, 'reprovado', motivo.trim())}
                disabled={acaoEnvio === reprovando.id}
                className={cn(
                  'flex-1 rounded-card bg-danger !py-2.5 text-sm font-semibold text-white',
                  acaoEnvio === reprovando.id && 'opacity-60',
                )}
              >
                {acaoEnvio === reprovando.id ? (
                  <Loader2 size={16} className="mx-auto animate-spin" />
                ) : (
                  'Reprovar'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
