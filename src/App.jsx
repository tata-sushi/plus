import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { AppShell } from './components/AppShell.jsx'
import { ErroBoundary } from './components/ErroBoundary.jsx'
import { useAuth } from './lib/AuthContext.jsx'
import { Login } from './routes/Login.jsx'
import { Home } from './routes/Home.jsx'
import { Comunicados } from './routes/Comunicados.jsx'
import { Treinamentos } from './routes/Treinamentos.jsx'
import { Mais } from './routes/Mais.jsx'
import { Jornada } from './routes/Jornada.jsx'
import { Perfil } from './routes/Perfil.jsx'
import { Lojinha } from './routes/Lojinha.jsx'
import { AdminRecompensas } from './routes/AdminRecompensas.jsx'
import { Manutencao } from './routes/Manutencao.jsx'
import { Ranking } from './routes/Ranking.jsx'
import { Cardapio } from './routes/Cardapio.jsx'
import { Avaliar } from './routes/Avaliar.jsx'
import { Confraternizacao } from './routes/Confraternizacao.jsx'
import { Comunidade } from './routes/Comunidade.jsx'
import { Ouvidoria } from './routes/Ouvidoria.jsx'
import { Governanca } from './routes/Governanca.jsx'
import { OrganogramaAneis } from './routes/OrganogramaAneis.jsx'
import { ControleEscala } from './routes/ControleEscala.jsx'
import { GerenciarAtalhos } from './routes/GerenciarAtalhos.jsx'
import { QuestionarioDisc } from './routes/QuestionarioDisc.jsx'
import { PainelExterno } from './routes/PainelExterno.jsx'
import { BuscarPessoas } from './routes/BuscarPessoas.jsx'
import { Carteira } from './routes/Carteira.jsx'
import { Radio } from './routes/Radio.jsx'
import { Compartilhar } from './routes/Compartilhar.jsx'
import { Reconhecimentos } from './routes/Reconhecimentos.jsx'
import { MinhaExperiencia } from './routes/MinhaExperiencia.jsx'
import { AvaliacoesReconhecimentos } from './routes/AvaliacoesReconhecimentos.jsx'
import { Passatempos } from './routes/Passatempos.jsx'

// Painel Kanban (Quadros) — carregado sob demanda (poucos têm acesso), pra não
// pesar o bundle de todo mundo com a lib de drag-and-drop.
const Quadros = lazy(() => import('./routes/Quadros.jsx'))
// Agenda/Escala do colaborador — carregada sob demanda (liberada a todo colaborador ativo).
const Escala = lazy(() => import('./routes/Escala.jsx'))
// Limpeza de banheiros — check via QR, carregada sob demanda.
const Limpeza = lazy(() => import('./routes/Limpeza.jsx'))
// Compartilhar palavra (brainstorm) — liberada por pessoa no painel, sob demanda.
const Brainstorm = lazy(() => import('./routes/Brainstorm.jsx'))
// Desafio do dia (Tatá Tango) — jogo diário, carregado sob demanda.
const Jogo = lazy(() => import('./routes/Jogo.jsx'))
// Rota do Sushi — segundo jogo diário (estilo Zip), carregado sob demanda.
const RotaSushi = lazy(() => import('./routes/RotaSushi.jsx'))
// Termo — terceiro jogo diário (estilo Termo/Wordle), carregado sob demanda.
const Termo = lazy(() => import('./routes/Termo.jsx'))
// Jogo da Memória — quarto jogo diário (jogo da memória), carregado sob demanda.
const Memoria = lazy(() => import('./routes/Memoria.jsx'))
// Forca — quinto jogo diário (adivinha a palavra), carregado sob demanda.
const Forca = lazy(() => import('./routes/Forca.jsx'))
// Anagrama — sexto jogo diário (desembaralha a palavra), carregado sob demanda.
const Anagrama = lazy(() => import('./routes/Anagrama.jsx'))
// Assinaturas — documentos para o colaborador ler e assinar, carregado sob demanda.
const Documentos = lazy(() => import('./routes/Documentos.jsx'))
// Holerites — contracheques do colaborador (só visualização), carregado sob demanda.
const Holerites = lazy(() => import('./routes/Holerites.jsx'))
// Eventos — lista de presença por QR, carregado sob demanda (usa jsQR/qrcode).
const Eventos = lazy(() => import('./routes/Eventos.jsx'))
// Check-in — hub que junta todos os check-ins por QR (banheiros, eventos…).
const CheckIn = lazy(() => import('./routes/CheckIn.jsx'))
// Pendências — painel do líder (só leitura), carregado sob demanda.
const Pendencias = lazy(() => import('./routes/Pendencias.jsx'))
// Comprovante imprimível de uma assinatura, carregado sob demanda.
const Comprovante = lazy(() => import('./routes/Comprovante.jsx'))
// Votação de melhor fantasia de Halloween — sazonal, carregado sob demanda.
const FantasiasHalloween = lazy(() => import('./routes/FantasiasHalloween.jsx'))

// Rota restrita a admin. Enquanto o perfil carrega, não redireciona (evita mandar
// o admin para a Home num link direto antes de saber quem ele é).
function SoAdmin({ children }) {
  const { usuario } = useAuth()
  if (!usuario) return null
  return usuario.podePublicar ? children : <Navigate to="/" replace />
}


function Splash() {
  return (
    <div className="grid min-h-screen place-items-center bg-bg">
      <img src="/icons/icon-192.png" alt="Tatá" className="h-16 w-16 animate-pulse rounded-2xl" />
    </div>
  )
}

function Protegido() {
  const { session, loading } = useAuth()
  if (loading) return <Splash />
  return session ? <AppShell /> : <Navigate to="/login" replace />
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route element={<Protegido />}>
        <Route path="/" element={<Home />} />
        <Route path="/comunicados" element={<Comunicados />} />
        <Route path="/treinamentos" element={<Treinamentos />} />
        <Route path="/mais" element={<Mais />} />
        <Route path="/carteira" element={<Carteira />} />
        <Route path="/jornada" element={<Jornada />} />
        <Route path="/perfil/:id" element={<Perfil />} />
        <Route path="/buscar" element={<BuscarPessoas />} />
        <Route
          path="/recompensas"
          element={
            <ErroBoundary>
              <Lojinha abaInicial="recompensas" />
            </ErroBoundary>
          }
        />
        <Route
          path="/lojinha"
          element={
            <ErroBoundary>
              <Lojinha abaInicial="loja" />
            </ErroBoundary>
          }
        />
        <Route path="/admin" element={<AdminRecompensas />} />
        <Route path="/recompensas/admin" element={<AdminRecompensas />} />
        <Route path="/manutencao" element={<Manutencao />} />
        <Route path="/ranking" element={<Ranking />} />
        <Route path="/ouvidoria" element={<Ouvidoria />} />
        <Route path="/cardapio" element={<Cardapio />} />
        <Route path="/avaliar" element={<Avaliar />} />
        {/* Confraternização 2026 encerrada (26/12): só admin abre, para consultar o sorteio. */}
        <Route path="/confraternizacao" element={<SoAdmin><Confraternizacao /></SoAdmin>} />
        <Route path="/comunidade" element={<Comunidade />} />
        <Route path="/reconhecimentos" element={<Navigate to="/minha-experiencia" replace />} />
        <Route path="/passatempos" element={<Passatempos />} />
        <Route path="/minha-experiencia" element={<AvaliacoesReconhecimentos />} />
        <Route path="/governanca" element={<Governanca />} />
        {/* organograma antigo (iframe) removido — redireciona pro novo nativo */}
        <Route path="/organograma" element={<Navigate to="/organograma-aneis" replace />} />
        <Route path="/organograma-aneis" element={<OrganogramaAneis />} />
        <Route
          path="/eventos"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Eventos />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/check-in"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <CheckIn />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/fantasias"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <FantasiasHalloween />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route path="/controle-escala" element={<ControleEscala />} />
        <Route path="/radio" element={<Radio />} />
        <Route path="/compartilhar" element={<Compartilhar />} />
        <Route path="/atalhos-governanca" element={<GerenciarAtalhos />} />
        <Route path="/perfil-disc" element={<QuestionarioDisc />} />
        <Route path="/painel/:id" element={<PainelExterno />} />
        <Route
          path="/quadros"
          element={
            <Suspense fallback={<Splash />}>
              <Quadros />
            </Suspense>
          }
        />
        <Route
          path="/escala"
          element={
            <Suspense fallback={<Splash />}>
              <Escala />
            </Suspense>
          }
        />
        <Route
          path="/limpeza"
          element={
            <Suspense fallback={<Splash />}>
              <Limpeza />
            </Suspense>
          }
        />
        <Route
          path="/brainstorm"
          element={
            <Suspense fallback={<Splash />}>
              <Brainstorm />
            </Suspense>
          }
        />
        <Route
          path="/jogo"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Jogo />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/rota-sushi"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <RotaSushi />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/termo"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Termo />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/memoria"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Memoria />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/forca"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Forca />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/anagrama"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Anagrama />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/documentos"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Documentos />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/holerites"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Holerites />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/pendencias"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Pendencias />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route
          path="/comprovante/:atribuicaoId"
          element={
            <ErroBoundary>
              <Suspense fallback={<Splash />}>
                <Comprovante />
              </Suspense>
            </ErroBoundary>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
