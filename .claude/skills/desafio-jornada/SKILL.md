---
name: desafio-jornada
description: Cria desafios educativos interativos no formato "jornada guiada" do Tatá Plus (trilhas/treinamentos do app), a partir de um material-fonte (PDF, apresentação, roteiro ou briefing). A jornada tem etapas com histórias ilustradas, infográficos, cards, mitos e verdades, ciclo interativo, simulador de decisão, reflexão, guia de apoio, avaliação com feedback por resposta e card de encerramento. Fica em rascunho até a publicação. Use sempre que o usuário pedir um novo desafio, treinamento, trilha ou microaprendizagem com etapas, atividades, quiz ou avaliação no Tatá Plus, mandar um comando de implementação de desafio, um PDF ou apresentação para virar desafio, ou falar "igual ao Quando a Emoção Decide", mesmo sem dizer "jornada". Não use para Tatá News (PDF simples), desafio de envio de foto/arquivo ou avaliação por nota, que usam os formatos simples já existentes.
---

# Desafio em formato jornada (Tatá Plus)

A jornada é o formato mais rico de desafio do app. É uma sequência de **etapas**, cada uma com uma ou mais **telas**, e cada tela é uma atividade. A pessoa avança uma tela por vez. As telas interativas só liberam o "Continuar" quando a atividade é feita. No fim vem uma avaliação corrigida no servidor, que credita os pontos pela regra de sempre (progresso, carteira, limite de 3 por dia).

Todo o conteúdo mora no banco, em JSON (`treinamentos.avaliacao` com `formato: "jornada"` e `treinamentos.prova`). Por isso **um desafio novo não precisa de código nem de deploy**: basta escrever o JSON, validar, testar e gravar. Só mexa no componente se o conteúdo pedir algo que ele ainda não tem, como uma cena nova ou um tipo de tela novo.

**Exemplo completo e testado:** `docs/desafios/quando-a-emocao-decide.json`, com o relatório `.md` ao lado. Comece copiando esse arquivo; é mais rápido e seguro do que partir do zero. O tema dele é só exemplo e não deve ser reaproveitado.

## Quando usar a jornada (e quando não)

| Pedido | Formato |
|---|---|
| Conteúdo educativo com várias atividades, histórias, quiz e feedback | **Jornada** (esta skill) |
| Edição do Tatá News, PDF para ler e concluir | `tipo='conteudo'` + `arquivo_url` (copiar o anterior) |
| Mandar foto ou arquivo para o RH aprovar | `tipo='envio'` |
| Avaliar algo com nota ou NPS | `avaliacao` sem `formato` |

## Antes de escrever: o que precisa estar claro

Tire do pedido e do material o máximo possível e pergunte só o que faltar:
- **Material-fonte**: leia **inteiro**. Em PDF, use o Read com `pages` em blocos de até 20 páginas.
- **Título, subtítulo, descrição e duração**.
- **Trilha**: uma existente (pelo nome exato) ou uma nova (`"nova": true` no JSON). Consulte as trilhas em `tata_plus.trilhas`.
- **Pontos**: os desafios de conteúdo com prova costumam valer 10 ou 20. Na dúvida, proponha um valor e diga qual escolheu.
- **Publicar ou rascunho**: o padrão é **rascunho**. Só publique direto se o usuário disser explicitamente.

## Fluxo

1. **Planejar as etapas.** A sequência que já funciona é: boas-vindas (`capa`) → situação-gatilho (`historia` com pergunta) → explicação (`explorar`) → conceitos (`cards`) → crenças (`mitos`) → processo (`ciclo`) → consequências (`historia` + `comparativo`) → prática (`escolha` ×2, `reflexao`, `perguntas`, `lista`) → apoio (`guia`) → `prova` → `fim`. Adapte ao material: dá para tirar ou repetir etapas, mas a `prova` vem sempre logo antes do `fim`, e o `fim` fecha a jornada. Os campos de cada tipo de tela, as cenas e os ícones disponíveis estão em **`references/formato-json.md`**. Leia antes de escrever.
2. **Escrever o JSON** em `docs/desafios/<slug>.json`, seguindo as regras de escrita abaixo.
3. **Validar:** `python3 .claude/skills/desafio-jornada/scripts/validar_conteudo.py docs/desafios/<slug>.json`. Corrija todo ERRO. Os AVISOs (por exemplo, texto acima de 125 caracteres) se corrigem quando der. Texto citado literalmente do briefing pode passar.
4. **Verificar fatos.** Confira em fonte primária (com busca na web) dados, estatísticas, telefones e serviços. O que não der para confirmar fica de fora e vai para as pendências do relatório. Guarde as fontes.
5. **Teste visual (sem login e sem banco):** `bash .claude/skills/desafio-jornada/scripts/teste_e2e.sh docs/desafios/<slug>.json <scratchpad>/e2e`. O teste percorre todas as telas a partir do próprio JSON, nos temas escuro e claro. Ele confere a trava do "Continuar", o feedback de erro e de acerto, a avaliação, o encerramento, o modo concluído, a retomada e a rolagem lateral, e salva um print por tela. **Olhe os prints** (junte com `montage` do ImageMagick): o script pega erro de funcionamento, não texto cortado ou layout feio.
6. **Gravar no banco:** `python3 .claude/skills/desafio-jornada/scripts/gerar_sql.py docs/desafios/<slug>.json --out <scratchpad>/insert.sql` e rode o conteúdo com o MCP do Supabase (`execute_sql`, project_id `aoqsbusfrffapjglpqjk`). Trilha, desafio e atribuição ao rascunho entram **na mesma instrução**, então o desafio nunca fica visível para todos por acidente. Anote o `treinamento_id` que voltar. Para corrigir o conteúdo de um desafio já gravado, use `--atualizar <treinamento_id>`.
7. **Teste de servidor:** `python3 .claude/skills/desafio-jornada/scripts/gerar_teste_sql.py docs/desafios/<slug>.json <treinamento_id> --out <scratchpad>/teste.sql` e rode. O resultado aparece **como erro** (`RAISE EXCEPTION`, de propósito), o que desfaz tudo e não deixa pontos nem progresso gravados. O esperado é:
   - `abrir ok=true`, `liberado=true` e `vaza_gabarito=false`;
   - conferir a resposta errada retorna `correta=false` e a certa retorna `correta=true`;
   - envio com 1 erro sai reprovado e envio todo certo sai aprovado com os pontos;
   - o colaborador comum fica com `na lista=false`.
8. **Versionar:** faça commit do JSON e do relatório em `docs/desafios/` (são a fonte do que está no banco). Se o componente mudou, siga o fluxo de deploy do app.
9. **Relatório** em `docs/desafios/<slug>.md`, com a mesma estrutura do exemplo: etapas, conteúdos, recursos visuais, interações, questões e gabarito, fontes, alterações em relação ao material, arquivos, banco, testes, limitações e pendências. Envie para o usuário.

## Regras de escrita (padrão de comunicação do Tatá)

Essas regras vieram do RH e valem para todo desafio. Elas existem porque o público é a operação inteira, lendo no celular, muitas vezes no intervalo.
- **Blocos curtos**, de até 125 caracteres quando possível. É microaprendizagem: uma ideia por bloco.
- **Sem travessões** ("—" ou "–") como ênfase. Use ponto, vírgula ou dois-pontos. O validador barra.
- Diga **"desafio"**, não "treinamento", e **"Tatá"** para a empresa.
- Personalize com `{{user.first_name}}`. Também existe `{{user.name}}`, mas nenhum outro token funciona.
- Linguagem simples, humana e acolhedora, sem moralismo, punição ou tecnicismo. Explique os termos técnicos.
- **Personagens e situações fictícios**, sem relação com colaboradores, unidades ou práticas do Tatá. Não atribua ao Tatá causas ou responsabilidades que a fonte não sustenta.
- **Não invente** benefícios, canais internos ou serviços do Tatá.
- **Fonte e autoria:** preserve o conteúdo do autor. Tudo o que você corrigir ou acrescentar vai listado no relatório, com a fonte, sem atribuir ao autor.
- **Avaliação:** 10 questões (ou o que o briefing pedir), 4 alternativas e só 1 certa. As certas ficam espalhadas entre A, B, C e D (o validador avisa se concentrar). Evite distratores óbvios. Cada alternativa tem um `feedback` próprio. Na errada, o feedback explica o porquê **sem entregar qual é a certa**, porque a pessoa vai tentar de novo. Toda questão precisa ter resposta no conteúdo da jornada.
- **Imagens:** só as cenas SVG do componente, nas cores do tema. Nada que glamourize apostas, dinheiro fácil ou drama.

## Privacidade e segurança (já garantidas pelo formato; não quebre)

- **Atividades formativas** (pergunta da história, mitos, simulador, reflexão): o feedback acontece no aparelho e **nada é gravado**. A reflexão não tem campo para digitar. Não acrescente campos que coletem dívidas, renda, apostas, diagnósticos ou relatos pessoais.
- **Avaliação:** o gabarito e os feedbacks **nunca** vão para o aparelho. O `abrir_treinamento` só envia `id`, `enunciado` e `opcoes(id, texto)`. Cada resposta é conferida pelo `conferir_questao`, que só lê e devolve o feedback da alternativa escolhida. O envio final passa pelo `responder_prova`, que grava só as respostas certas da conclusão.
- **Retomada:** só a posição da tela fica no aparelho (`localStorage`, chave `jornada:<id>`).
- **Áudio:** a jornada não oferece o leitor de voz.

## Peças do sistema

- `src/components/JornadaDesafio.jsx`: o componente. Nele ficam `CENAS` (ilustrações), `ICONES` (ícones aceitos no JSON) e os tipos de tela.
- `src/routes/Treinamentos.jsx`: escolhe o componente quando `avaliacao.formato === 'jornada'`. Também tem o `enviarProva(..., { manterAberto: true })`, para mostrar o encerramento antes da celebração, e o `finalizarJornada`.
- Banco (`tata_plus`):
  - `treinamentos` (`tipo='conteudo'`, `avaliacao`, `prova`);
  - `trilhas`;
  - `treinamento_atribuicoes`: com `alvo_tipo='individual'`, quem não está na lista não vê o desafio; sem nenhuma atribuição, todos veem;
  - funções `abrir_treinamento`, `conferir_questao` (só para o formato jornada), `responder_prova` (aprovação de 100%) e `treinamentos_do_usuario`.
- **Publicar:** no app, em **/admin → Desafios → (desafio)**, desmarque a matrícula do rascunho e salve. Por SQL, é só apagar a atribuição individual. **Despublicar ou guardar:** marque de novo só a matrícula 7, ou use `ativo=false` no desafio (e na trilha, se ela só tiver esse desafio).

## Quando o conteúdo pede algo que o componente não tem

- **Cena nova:** acrescente uma função em `CENAS`. Use SVG simples com a figura `Pessoa`, só classes de tema (`fill-carbon`, `fill-accent`, `fill-surface`, `stroke-…`, com `/opacidade` quando precisar) e o viewBox 0 0 320 170.
- **Ícone novo:** importe do `lucide-react` e acrescente em `ICONES`.
- **Tipo de tela novo:** crie o componente da tela, ligue no `Tela` e, se for interativa, coloque em `INTERATIVAS` e chame `onPronto(i)` quando a atividade estiver feita. Atualize também o validador (`TIPOS`), o `teste_jornada.cjs` (o que fazer nessa tela) e `references/formato-json.md`.
- Mudanças no componente afetam **todas** as jornadas. Depois de mexer, rode o teste e2e em `docs/desafios/quando-a-emocao-decide.json` e no desafio novo, faça o build (`npm run build`) e siga o fluxo de deploy.

## Armadilhas conhecidas

- O `execute_sql` mostra o resultado do teste de servidor **como erro**. Isso é esperado: é o `RAISE` que desfaz a transação.
- Enquanto for rascunho, **outros admins** veem o desafio mas não conseguem enviar a avaliação (aparece "Modo de revisão"). Só quem está na atribuição envia.
- Inserir o desafio sem atribuição o deixa **visível para todos na hora**. Por isso use sempre o `gerar_sql.py`.
- O `package.json` é ESM. Scripts Node com `require` precisam da extensão `.cjs`.
- O teste e2e mata o Vite na porta 5199 e apaga o harness da raiz no fim. Não deixe `harness-*` versionado.
- O limite diário (3 desafios por dia) vale também aqui. A matrícula 7 tem uma exceção nas funções para poder testar.
