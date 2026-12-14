// Teste de ponta a ponta GENÉRICO de uma jornada: percorre todas as telas
// lendo o próprio JSON (não depende do texto de um desafio específico).
// Uso (o teste_e2e.sh já chama): node teste_jornada.cjs <conteudo.json> <tema dark|light> <pasta_saida> [url]
// Confere: trava do "Continuar" em cada tela interativa, feedback de erro e de
// acerto, avaliação inteira, encerramento, pontos, modo concluído, retomada,
// rolagem lateral e erros de console. Salva um print por tela.
const { chromium } = require('playwright')
const fs = require('fs')

const [arq, tema = 'dark', OUT = '/tmp/jornada-shots', URL = 'http://localhost:5199/harness-jornada.html'] =
  process.argv.slice(2)
const dados = JSON.parse(fs.readFileSync(arq, 'utf8'))
const INTERATIVAS = new Set(['historia', 'explorar', 'cards', 'mitos', 'ciclo', 'comparativo', 'escolha', 'perguntas'])
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const trecho = (s) => new RegExp(esc(s.slice(0, 28)))

;(async () => {
  fs.mkdirSync(OUT, { recursive: true })
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  const erros = []
  page.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
  page.on('pageerror', (e) => erros.push('pageerror: ' + e.message))
  const vis = (loc) => loc.locator('visible=true')
  const btn = (name, exact = false) => vis(page.getByRole('button', { name, exact }))
  let n = 0
  const shot = async (nome) => {
    n++
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${OUT}/${tema}-${String(n).padStart(2, '0')}-${nome}.png` })
  }
  const avancar = vis(page.getByRole('button', { name: /^(Começar|Continuar|Ir para)/ }))
  const continuar = async (onde) => {
    const b = avancar.last()
    if (await b.isDisabled()) throw new Error(`"Continuar" travado depois de fazer a atividade em: ${onde}`)
    await b.click()
    await page.waitForTimeout(250)
  }
  const esperaVisivel = (txt) => vis(page.locator(`text=${txt}`)).first().waitFor()
  const quadro = () => vis(page.locator('[role=button][aria-label^="Quadro"]'))
  // escolhe uma errada (testa o feedback de erro) e depois a certa
  const responderFormativa = async (opcoes) => {
    const errada = opcoes.find((o) => !o.correta)
    const certa = opcoes.find((o) => o.correta)
    if (errada) {
      await btn(trecho(errada.texto)).first().click()
      await esperaVisivel('Vamos rever')
    }
    await btn(trecho(certa.texto)).first().click()
    await esperaVisivel('Resposta certa')
  }

  await page.goto(`${URL}?tema=${tema}`)
  await page.waitForTimeout(400)
  let telaN = 0
  for (const [ei, etapa] of dados.avaliacao.etapas.entries()) {
    for (const tela of etapa.telas) {
      telaN++
      const onde = `etapa ${ei + 1} (${etapa.titulo}) · ${tela.tipo}`
      if (INTERATIVAS.has(tela.tipo) && !(await avancar.last().isDisabled()))
        throw new Error(`"Continuar" deveria começar travado em: ${onde}`)
      switch (tela.tipo) {
        case 'historia':
          for (let i = 1; i < tela.quadros.length; i++) {
            await quadro().click()
            await page.waitForTimeout(120)
          }
          if (tela.pergunta) await responderFormativa(tela.pergunta.opcoes)
          break
        case 'escolha':
          await responderFormativa(tela.opcoes)
          break
        case 'explorar':
          for (let i = 0; i < tela.itens.length; i++) await vis(page.locator('button[aria-pressed]')).nth(i).click()
          break
        case 'cards':
          for (let i = 0; i < tela.cards.length; i++) await vis(page.locator('button[aria-expanded]')).nth(i).click()
          break
        case 'perguntas':
          for (let i = 0; i < tela.itens.length; i++) await vis(page.locator('button[aria-expanded]')).nth(i).click()
          break
        case 'mitos':
          for (let i = 0; i < tela.itens.length; i++) await btn('Mito', true).nth(i).click()
          break
        case 'ciclo':
          for (let i = 1; i < tela.fases.length; i++) await btn(/Próxima fase/).click()
          break
        case 'comparativo':
          for (let i = 0; i < tela.lados.length; i++) await vis(page.getByRole('tab')).nth(i).click()
          break
        case 'guia':
          for (const c of tela.canais || [])
            if (c.acao?.href && !(await vis(page.locator(`a[href="${c.acao.href}"]`)).count()))
              throw new Error(`link ${c.acao.href} ausente no guia`)
          break
        case 'prova': {
          await shot(`t${telaN}-prova`)
          for (const [qi, q] of dados.prova.questoes.entries()) {
            const certa = q.opcoes.find((o) => o.correta)
            if (qi === 0) {
              const errada = q.opcoes.find((o) => !o.correta)
              await btn(trecho(errada.texto)).click()
              await btn('Confirmar resposta').click()
              await esperaVisivel('Vamos rever')
            }
            await btn(trecho(certa.texto)).click()
            await btn('Confirmar resposta').click()
            await esperaVisivel('Resposta certa')
            if (qi < dados.prova.questoes.length - 1) await btn('Próxima pergunta').click()
          }
          await btn('Enviar avaliação').click()
          await page.waitForTimeout(500)
          continue // a jornada já foi para o encerramento
        }
        case 'fim':
          await shot(`t${telaN}-fim`)
          await btn('Concluir desafio').click()
          continue
      }
      await shot(`t${telaN}-${tela.tipo}`)
      await continuar(onde)
    }
  }

  const fin = await page.evaluate(() => window.__finalizado)
  const env = await page.evaluate(() => window.__enviado)
  const gab = Object.fromEntries(dados.prova.questoes.map((q) => [q.id, q.opcoes.find((o) => o.correta).id]))
  const larg = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
  const problemas = []
  if (fin !== dados.treinamento.pontos) problemas.push(`pontos no encerramento = ${fin} (esperado ${dados.treinamento.pontos})`)
  if (JSON.stringify(env) !== JSON.stringify(gab)) problemas.push(`respostas enviadas ${JSON.stringify(env)} ≠ gabarito`)
  if (larg[0] > larg[1]) problemas.push(`rolagem lateral: ${larg[0]}px > ${larg[1]}px`)

  // modo concluído: tudo liberado e "Fechar" no fim
  await page.goto(`${URL}?tema=${tema}&concluido=1`)
  await page.waitForTimeout(400)
  const segs = page.locator('button[aria-label^="Etapa "]')
  const total = await segs.count()
  const lib = await segs.evaluateAll((els) => els.filter((e) => !e.disabled).length)
  if (lib !== total) problemas.push(`modo concluído: ${lib}/${total} etapas liberadas`)
  await segs.nth(total - 1).click()
  await page.waitForTimeout(400)
  await btn('Fechar').click()
  if (!(await page.evaluate(() => window.__fechado))) problemas.push('modo concluído: "Fechar" não respondeu')

  // retomada: avança uma tela, reabre e confere que voltou ao mesmo ponto
  await page.goto(`${URL}?tema=${tema}`)
  await page.waitForTimeout(300)
  await btn(/^Começar/).click()
  await page.waitForTimeout(200)
  const antes = await page.locator('text=/Etapa \\d+ de \\d+/').first().textContent()
  const guardado = await page.evaluate(() => localStorage.getItem('jornada:teste'))
  await page.goto(`${URL}?tema=${tema}&manter=1`)
  await page.waitForTimeout(400)
  const depois = await page.locator('text=/Etapa \\d+ de \\d+/').first().textContent()
  if (antes !== depois) problemas.push(`retomada: antes "${antes}", depois "${depois}"`)
  if (guardado && /resposta|opcao/i.test(guardado)) problemas.push(`localStorage guarda mais que a posição: ${guardado}`)

  await browser.close()
  console.log(`[${tema}] ${telaN} telas percorridas · ${n} prints em ${OUT}`)
  console.log(`[${tema}] encerramento: ${fin} pts · retomada: ${depois} (guardado ${guardado})`)
  if (erros.length) problemas.push('erros de console: ' + erros.join(' | '))
  if (problemas.length) {
    console.log(`[${tema}] FALHOU:\n - ` + problemas.join('\n - '))
    process.exit(1)
  }
  console.log(`[${tema}] OK`)
})().catch((e) => {
  console.error(`[${tema}] FALHOU:`, e.message)
  process.exit(1)
})
