# Desafio “Quando a Emoção Decide”: relatório de implementação

**Status:** rascunho (em revisão). Visível só para administradores e atribuído só à matrícula 7. Colaboradores não veem a trilha nem o desafio.
**Onde fica:** Treinamentos → trilha **Saúde e Bem-Estar** (nova) → **Quando a Emoção Decide** · 20 pts.
**IDs:** desafio `b3d0239a-34d0-4c57-83ce-c97a8470541c` · trilha `eef8f27b-d93e-4e42-8213-9c826e1e04fe`.
**Conteúdo-fonte:** `docs/desafios/quando-a-emocao-decide.json` (é o que está gravado no banco).

---

## 1. Como foi construído (arquitetura)

Os desafios do Tatá Plus moram em `tata_plus.treinamentos`. Os formatos que já existiam são texto com widgets, PDF com prova, vídeos, quadrinho, avaliação por nota, código de ética em blocos e envio de arquivo. Nenhum deles faz uma jornada em etapas com atividades interativas e feedback por resposta. Por isso:

- **Formato novo, ativado só por este desafio:** `avaliacao.formato = 'jornada'`. Esse campo já é usado para escolher o formato (ex.: `quadrinho`). Os outros desafios não passam por esse caminho.
- **Componente novo:** `JornadaDesafio`, que lê as etapas do banco e mostra uma tela por vez.
- **Reaproveitado sem alteração:** a prova (`treinamentos.prova`), a correção no servidor (`responder_prova`), o registro de progresso, os pontos na carteira, o limite de 3 desafios por dia, a celebração de conclusão, o cabeçalho do desafio e a revisão da prova já concluída (`ProvaDesafio`).
- **Função nova no banco:** `conferir_questao`, para dar o feedback de cada pergunta na hora sem mandar o gabarito para o aparelho.

## 2. Etapas implementadas

| # | Etapa | Formato | Interação | Libera o “Continuar” quando… |
|---|---|---|---|---|
| 01 | Boas-vindas | Card introdutório | Saudação com `{{user.first_name}}`, duração, nº de etapas e pontos | Sempre (botão “Começar”) |
| 02 | Quando a emoção decide | História ilustrada (Ana, 4 quadros) | Quadros com toque/deslize + pergunta de compreensão com feedback por alternativa | A pessoa vê todos os quadros e acerta a pergunta |
| 03 | O cérebro e a recompensa | Infográfico educativo | 4 partes tocáveis (estresse, dopamina, alívio imediato, consequências) | Explora as 4 partes |
| 04 | As armadilhas da mente | Cards interativos | 3 cards (conceito, exemplo do dia a dia, reflexão) | Abre os 3 cards |
| 05 | A armadilha do dinheiro fácil | Mitos e verdades | 6 afirmações com explicação após cada resposta + quadro “dinheiro disponível x livre” | Responde as 6 |
| 06 | O ciclo da decisão impulsiva | Infográfico circular interativo | 7 fases tocáveis, com os pontos de pausa destacados | Percorre as 7 fases |
| 07 | O preço invisível | História ilustrada (Marcos) + comparativo | 4 quadros + impactos + “impulso pontual x padrão repetitivo” | Vê a história e as duas opções do comparativo |
| 08 | Antes de decidir | Simulador de decisão | 2 situações (Rafael e Bia) com feedback para todas as alternativas, pausa de reflexão privada, 3 perguntas da pausa em cards distintos e estratégias | Acerta as situações e abre as 3 perguntas |
| 09 | Quando buscar ajuda | Guia visual | Sinais de atenção + canais de apoio (botão “Ligar para o 188”) | Sempre |
| 10 | Avaliação de conhecimento | Questionário | 10 perguntas, uma por vez, conferidas no servidor com feedback imediato | Todas certas e avaliação enviada (aprovação de 100%, mesma regra dos outros desafios) |
| 11 | Encerramento | Card de conclusão | Parabéns personalizado + pontos ganhos + frase da autora | “Concluir desafio” → celebração padrão do app |

Outros comportamentos:
- **Barra de etapas** no topo (“Etapa 03 de 11”). Dá para voltar a qualquer etapa já vista.
- **Retomada:** se a pessoa fechar no meio, volta de onde parou. Só o número da tela fica salvo no aparelho, nunca as respostas.
- **Desafio já concluído:** tudo fica liberado para rever, e a prova aparece com as respostas certas marcadas.

## 3. Recursos visuais

- **9 ilustrações próprias (SVG)**, minimalistas e nas cores do tema: equilíbrio (capa), cansaço, notificação no celular, emoções, pausa, noite sem sono, dificuldade de concentração, isolamento e conversa com alguém de confiança.
- **Infográfico circular do ciclo**, desenhado no próprio app, com setas e os pontos de pausa em tracejado.
- Ícones da biblioteca do app (lucide) e cards com cantos arredondados.
- Usa os tokens de cor do app (Citric, Carbon, preto e branco), então funciona nos temas escuro, claro e natalino.
- **Sem** imagens de cassino, dinheiro voando, ganhos ou cenas dramáticas. As notificações do simulador são textos neutros.
- Sem áudio: o leitor de voz (“ouvir”) não é oferecido neste desafio, como pedido no briefing.

## 4. Interações implementadas

Histórias quadro a quadro · pergunta de compreensão · infográfico exploratório · cards com abertura · mitos e verdades · ciclo navegável · comparativo em abas · simulador com 2 situações · reflexão privada (sem campo para digitar) · 3 perguntas da pausa · guia com ligação direta para o 188 · avaliação com feedback por resposta · encerramento.

Nas atividades formativas (etapas 2 a 8), o feedback aparece na hora e **nada é gravado**. Na avaliação, cada resposta é conferida no servidor e só as respostas certas da conclusão ficam registradas, como já acontece nos outros desafios.

## 5. Questões e gabarito

| Nº | Tema | Pergunta (resumo) | Correta |
|---|---|---|---|
| 1 | Influência das emoções | Em que momentos as decisões financeiras ruins costumam acontecer? | **B** Cansada, frustrada ou em silêncio |
| 2 | Decisão sob estresse | O que acontece com a decisão sob estresse intenso? | **A** Avaliar riscos e o longo prazo fica mais difícil |
| 3 | Sistema de recompensa | Qual afirmação sobre a dopamina está correta? | **C** Participa da motivação e da expectativa de recompensa |
| 4 | Vieses cognitivos | O que o viés do quase ganho explica? | **D** O cérebro reage ao “quase” e estimula a repetição |
| 5 | Vieses cognitivos | O que é a ilusão de controle? | **B** Achar que controla resultados que dependem do acaso |
| 6 | Riscos das apostas | Depois de perder em apostas, qual atitude é mais consciente? | **C** Parar, aceitar a perda e buscar apoio |
| 7 | Impulsividade financeira | Diferença entre dinheiro disponível e livre? | **D** Disponível = conta/limite; livre = o que sobra após o essencial |
| 8 | Consequências emocionais | Que impactos além do dinheiro? | **A** Ansiedade, sono, culpa, isolamento, concentração |
| 9 | Autorregulação | Quais são as 3 perguntas da pausa? | **C** Que emoção? Resolve ou alivia? Decidiria assim calmo? |
| 10 | Busca por apoio | Qual afirmação sobre buscar ajuda está correta? | **D** UBS, CAPS, Psicologia e Jogadores Anônimos |

As respostas certas estão distribuídas assim: A ×2, B ×2, C ×3, D ×3. Cada alternativa tem um feedback próprio, e todos os textos estão no JSON.

## 6. Fontes consultadas

- **Material base:** “Quando a Emoção Decide: escolhas financeiras, apostas e o impacto invisível no dia a dia”, de Cristiane Riccitella (PDF de 34 slides). Lido por completo.
- **Canais de apoio (verificados nesta implementação):**
  - CVV: relatório trimestral de 2026 (cvv.org.br). O 188 é nacional, 24 horas e sem custo de ligação; também há atendimento pelo site.
  - Ministério da Saúde: *Linha de cuidado para pessoas com problemas relacionados a jogos de apostas* (gov.br/saude). O SUS acolhe na UBS e oferece atendimento especializado no CAPS.
  - Jogadores Anônimos: reportagens recentes confirmam grupos presenciais e on-line. Não encontrei um site oficial confirmado, por isso o desafio não traz link.
- **Base científica dos ajustes** (referências clássicas da área, citadas de memória e não reconsultadas nesta sessão): Langer (1975), ilusão de controle; Clark et al. (2009), efeito do quase ganho; Schultz, dopamina e expectativa de recompensa; Arnsten (2009), estresse e controle pré-frontal; Festinger (1954), comparação social.

## 7. Alterações em relação ao material original

O conteúdo da autora foi preservado. Ajustes e acréscimos, para não atribuir à autora o que não é dela:

1. **Dopamina:** o slide diz “neurotransmissor da expectativa de recompensa”. Reescrevi como “participa da motivação, do aprendizado e da expectativa de recompensa; não é ‘o químico do prazer’”, para evitar uma explicação determinista (briefing). Base: Schultz.
2. **“Modo sobrevivência”** virou “o corpo entra em alerta; pensar com calma fica mais difícil”, e entrou a nota “o cérebro não decide sozinho por nós”.
3. **Estatísticas do slide “Por que este tema importa?”** (734,6%, 86%, 64%, 63%, atribuídas à Pesquisa Game Brasil e ao site da Unifor) **não foram usadas**, porque não deu para confirmá-las em fonte primária. Podem entrar depois de verificadas.
4. **“Buscar apoio psicológico ou corporativo”:** tirei “corporativo”, porque o briefing proíbe inventar canais internos do Tatá.
5. **CVV:** deixei claro que é apoio emocional, não serviço especializado em jogos (briefing). Acrescentei o atendimento pelo site (fonte: CVV).
6. **Psicologia:** “especialmente TCC” virou “a TCC é uma das abordagens mais estudadas”.
7. **Acréscimo:** a nota “em uma emergência, procure o pronto atendimento ou ligue 192 (SAMU)” não está no material. É um serviço público oficial.
8. **Conteúdo novo criado a partir dos tópicos do material:** histórias de Ana e Marcos, situação da Bia, exemplos dos vieses, mitos e verdades e as 10 questões. Personagens e situações são fictícios, sem relação com colaboradores ou unidades.

## 8. Arquivos modificados

- `src/components/JornadaDesafio.jsx` (**novo**): jornada guiada, telas interativas, avaliação e ilustrações.
- `src/routes/Treinamentos.jsx`: reconhece o formato `jornada`; `enviarProva` ganhou a opção `manterAberto`, que não muda o comportamento dos outros desafios; adicionado `finalizarJornada`.
- `docs/desafios/quando-a-emocao-decide.json` (**novo**): fonte do conteúdo.
- `docs/desafios/quando-a-emocao-decide.md` (**novo**): este relatório.

## 9. Alterações no banco de dados

- **Função nova** `tata_plus.conferir_questao(p_treino, p_questao, p_opcao)`: só leitura e não grava nada. Responde se a alternativa está certa e devolve o feedback **dela**, nunca o gabarito. Só funciona em desafios com formato `jornada` e para quem tem acesso. Permissões iguais às do `responder_prova` (só usuários autenticados).
- **Trilha nova** “Saúde e Bem-Estar” (ordem 10, não sequencial, ícone de coração).
- **Desafio novo** (tipo conteúdo, 20 pts, jornada em `avaliacao` e 10 questões em `prova`, aprovação de 100%).
- **1 atribuição individual** (matrícula 7), que mantém o desafio em rascunho.
- **Nenhuma** função, tabela ou coluna existente foi alterada.

## 10. Testes executados

**No servidor**, com sessões simuladas e tudo desfeito ao final (nada ficou gravado):
- Matrícula 7: o desafio abre liberado, sem gabarito e sem feedback no que vai para o aparelho.
- `conferir_questao`: resposta errada retorna `correta=false` com o feedback dela; resposta certa retorna `correta=true`; questão inexistente é recusada.
- Envio com 1 erro: reprovado, `erradas=["q10"]`. Envio todo certo: aprovado com +20 pts, 1 registro de progresso, 20 pts na carteira e 10 respostas registradas. Ao reabrir, o gabarito é liberado.
- `conferir_questao` em um desafio de outro formato (Saúde Preventiva): recusado.
- Colaborador comum: não vê a trilha nem o desafio, e não consegue abrir, conferir ou enviar. O total de desafios dele no progresso geral não mudou.

**No navegador** (Playwright, tela de celular 390×844, temas escuro e claro), com o componente real e o conteúdo real e respostas do servidor simuladas:
- Jornada completa da etapa 1 à 11. Em cada etapa interativa, o “Continuar” fica travado até a atividade ser feita.
- Feedback de erro e de acerto nas perguntas, nos mitos, no simulador e na avaliação.
- Envio da avaliação com as 10 respostas certas, card de encerramento e “Concluir desafio” com 20 pts.
- Modo concluído: todas as etapas liberadas, gabarito marcado, botão “Fechar”.
- Retomada depois de reabrir. Link `tel:188` presente. Sem rolagem lateral e sem erros no console.

**Build** de produção sem erros.

## 11. Limitações técnicas identificadas

- **Teste com login real:** o ambiente de desenvolvimento não tem acesso ao login do app. O fluxo dentro do app logado (abrir pela lista de Treinamentos e concluir) foi testado por partes (componente no navegador + funções no servidor), mas ainda precisa de uma passada sua no app.
- **Outros admins** veem o desafio enquanto ele está em rascunho, mas só quem tem a atribuição (matrícula 7) consegue enviar a avaliação. Os demais veem o aviso “Modo de revisão”.
- **Limite diário:** vale a regra existente de 3 desafios por dia. Se a pessoa chegar no limite, o avanço fica salvo e ela envia no dia seguinte.
- **Edição do conteúdo:** ainda não há editor no painel para o formato jornada. Ajustes de texto são feitos no JSON e regravados no banco.
- **Retomada por aparelho:** a posição salva fica no celular em que a pessoa começou.

## 12. Pendências para publicação

1. **Revisar no app** (matrícula 7): Treinamentos → Saúde e Bem-Estar → Quando a Emoção Decide.
2. **Validar o conteúdo** com o RH e, se possível, com a autora, principalmente os ajustes da seção 7.
3. **Confirmar a pontuação** (20 pts, igual ao “Saúde Preventiva”).
4. **Publicar:** em **/admin → Desafios → Quando a Emoção Decide**, desmarcar a matrícula 7 e salvar. Sem ninguém marcado, o desafio fica visível para todos os colaboradores.
5. *(Opcional)* Anunciar o desafio no carrossel ou em um comunicado.
