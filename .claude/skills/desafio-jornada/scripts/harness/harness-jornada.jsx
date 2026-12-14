// Harness de teste (temporário): renderiza o JornadaDesafio REAL com o conteúdo
// REAL (harness-conteudo.json) e simula só o servidor. O teste_e2e.sh copia
// este arquivo para a raiz do repo, roda e apaga. Não versionar na raiz.
import './src/index.css'
import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { supabase } from './src/lib/supabase.js'
import { JornadaDesafio } from './src/components/JornadaDesafio.jsx'
import dados from './harness-conteudo.json'

const prova = dados.prova
// simula conferir_questao com a mesma regra do SQL
supabase.rpc = async (fn, args) => {
  if (fn === 'conferir_questao') {
    const q = prova.questoes.find((x) => x.id === args.p_questao)
    const o = q?.opcoes.find((x) => x.id === args.p_opcao)
    if (!o) return { data: { ok: false, erro: 'opcao' }, error: null }
    return { data: { ok: true, correta: !!o.correta, feedback: o.feedback }, error: null }
  }
  return { data: null, error: { message: 'mock' } }
}
const params = new URLSearchParams(location.search)
const concluido = params.has('concluido')
// o que o abrir_treinamento devolve: sem "correta" e sem "feedback"
const provaPublica = {
  aprovacao: prova.aprovacao ?? 100,
  questoes: prova.questoes.map((q) => ({
    id: q.id,
    enunciado: q.enunciado,
    opcoes: q.opcoes.map((o) => ({ id: o.id, texto: o.texto })),
  })),
  ...(concluido
    ? { gabarito: Object.fromEntries(prova.questoes.map((q) => [q.id, q.opcoes.find((o) => o.correta).id])) }
    : {}),
}
document.documentElement.setAttribute('data-theme', params.get('tema') || 'dark')
if (!params.has('manter')) {
  try {
    localStorage.clear()
  } catch {
    /* ignora */
  }
}
const pontos = dados.treinamento?.pontos ?? 0

function App() {
  const [fim, setFim] = useState(null)
  return (
    <div className="fixed inset-0 flex flex-col bg-bg text-text">
      <div className="hstack gap-3 border-b border-line px-4 py-2.5">
        <span className="rounded-full bg-surface px-3.5 py-2 text-xs font-semibold">Voltar</span>
        <div className="min-w-0 flex-1 truncate text-center text-xs font-medium text-muted">
          ({dados.treinamento?.titulo})
        </div>
        {pontos > 0 && <span className="pill shrink-0 bg-accent-soft text-accent">{pontos} pts</span>}
      </div>
      <JornadaDesafio
        treinoId="teste"
        pontos={pontos}
        config={dados.avaliacao}
        prova={provaPublica}
        concluido={concluido}
        personalizar={(s) =>
          s
            .replace(/\{\{\s*user\.first_name\s*\}\}/g, 'Victor')
            .replace(/\{\{\s*user\.name\s*\}\}/g, 'Victor Teste')
        }
        onEnviarProva={async (resp) => {
          window.__enviado = resp
          const ok = prova.questoes.every((q) => q.opcoes.find((o) => o.correta).id === resp[q.id])
          return ok ? { aprovado: true, pontos } : { aprovado: false, erradas: [] }
        }}
        onFinalizar={(p) => {
          window.__finalizado = p
          setFim(p)
        }}
        onFechar={() => {
          window.__fechado = true
        }}
      />
      {fim != null && <div id="finalizado" className="hidden">{fim}</div>}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
