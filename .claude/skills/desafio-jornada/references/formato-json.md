# Formato do JSON da jornada

Um arquivo por desafio, em `docs/desafios/<slug>.json`. O exemplo completo está em `docs/desafios/quando-a-emocao-decide.json`.

Sumário: [Raiz](#raiz) · [Campos comuns](#campos-comuns-a-qualquer-tela) · [Tipos de tela](#tipos-de-tela) · [Prova](#prova-avaliação-final) · [Cenas](#cenas-disponíveis) · [Ícones](#ícones-disponíveis)

## Raiz

```json
{
  "_sobre": "nota livre (ignorada)",
  "trilha": { "nome": "Saúde e Bem-Estar", "nova": false, "descricao": "…", "icone": "HeartPulse", "ordem": 10, "sequencial": false },
  "treinamento": { "titulo": "…", "descricao": "…", "tipo": "conteudo", "pontos": 20, "ordem": 1 },
  "avaliacao": {
    "formato": "jornada", "versao": 1,
    "titulo": "…", "subtitulo": "…", "categoria": "…", "publico": "…", "duracao": "20 a 30 min",
    "etapas": [ { "titulo": "Boas-vindas", "formato": "Card introdutório", "telas": [ { "tipo": "capa", … } ] } ]
  },
  "prova": { "aprovacao": 100, "questoes": [ … ] }
}
```

- **`trilha`**: com `"nova": true`, o `gerar_sql.py` cria a trilha. Sem isso, usa a trilha existente com o `nome` exato. O `icone` da trilha vem do mapa do app (`src/lib/icons.js`), que é **diferente** do mapa da jornada. Para trilha nova, use `sequencial: false`, para a ordem das outras trilhas não travar o desafio.
- **`etapas[].titulo` e `etapas[].formato`** aparecem na barra do topo ("Etapa 03 de 11 · Infográfico educativo").
- Em **todos** os textos, `{{user.first_name}}` e `{{user.name}}` são trocados pelo nome da pessoa.

## Campos comuns a qualquer tela

| Campo | Uso |
|---|---|
| `tipo` | obrigatório (ver abaixo) |
| `dica` | texto que aparece sob o "Continuar" travado ("Toque nas 4 partes para continuar") |
| `botao` | troca o rótulo do "Continuar" (ex.: `"Ir para a avaliação"` na tela anterior à prova) |

Quando uma etapa tem mais de uma tela, aparece "Parte 1 de N" no topo da tela.
**Trava**: as telas interativas só liberam o "Continuar" quando a atividade é feita. As demais liberam na hora.

## Tipos de tela

### `capa` · livre
Mostra `avaliacao.titulo`, `subtitulo`, a categoria, a duração, o nº de etapas e os pontos, mais o card abaixo.
`cena` (padrão `equilibrio`), `saudacao`, `paragrafos[]`, `nota` (com cadeado, use para privacidade), `credito` (autoria do material).

### `historia` · trava até ver todos os quadros (e acertar a pergunta, se houver)
`titulo?`, `quadros[{ cena, texto }]` (de 3 a 5 funciona bem), `fecho?` (destaque depois do último quadro), `chips?[]` (etiquetas curtas no fecho, ex.: impactos), `pergunta?{ enunciado, opcoes[{ texto, correta?, feedback }] }`.
A pergunta é formativa. Se a pessoa erra, vê o feedback e tenta outra alternativa. Quando acerta, aparece o porquê de todas as alternativas. Só 1 alternativa `correta: true`.

### `explorar` · trava até abrir todas as partes
Infográfico 2×2 com um cérebro no centro. É pensado para **exatamente 4** itens.
`titulo?`, `intro?`, `itens[{ icone, titulo, resumo (curto, vai no card), texto, extra? }]`, `nota?`.

### `cards` · trava até abrir todos
`titulo?`, `intro?`, `cards[{ icone, titulo, gancho (frase curta entre aspas), conceito, exemplo, reflexao }]`, `nota?`.
Quando aberto, o card mostra "O que é", "No dia a dia" e "Para refletir".

### `mitos` · trava até responder todas (qualquer resposta)
`titulo?`, `intro?`, `itens[{ afirmacao, verdade: true|false, explicacao }]`, `destaque?{ titulo, itens[{ nome, texto }] (2), pergunta }`.

### `ciclo` · trava até visitar todas as fases
Círculo com setas, com navegação por toque nos números ou pelos botões.
`titulo?`, `intro?`, `fases[{ nome, texto, pausa? }]`, `nota?`.
Funciona bem com 5 a 8 fases. Nomes curtos, de até 2 palavras, porque viram rótulos em volta do círculo. As fases com `pausa` ganham um círculo tracejado e o bloco "Ponto de pausa".

### `comparativo` · trava até ver os 2 lados
`titulo?`, `intro?`, `lados[{ nome, icone, itens[] }]` (exatamente 2), `nota?`.

### `escolha` · trava até acertar (simulador de decisão)
`rotulo?` ("Situação 1 de 2"), `titulo?`, `contexto`, `notificacao?{ titulo, texto }` (mostra uma notificação neutra de celular), `pergunta` (texto), `opcoes[{ texto, correta?, feedback }]`.
Funciona igual à pergunta da história: tem feedback em todas as alternativas.

### `reflexao` · livre
Momento privado. **Não** tem campo de texto e nada é gravado.
`titulo?`, `texto`, `pergunta?`, `emocoes?[]` (etiquetas só ilustrativas, não clicáveis), `fecho?`, `nota?` (com cadeado).

### `perguntas` · trava até abrir todas
Três cards com estilos diferentes (verde, cinza e invertido), pensados para **3** itens.
`titulo?`, `intro?`, `itens[{ icone, pergunta, texto }]`.

### `lista` · livre
`titulo?`, `intro?`, `grupos[{ icone, titulo, itens[] }]`, `citacao?`.

### `guia` · livre
`titulo?`, `intro?`, `sinais?[{ icone, texto }]` (grade 2×2 com ícones de alerta), `canais[{ icone, nome, descricao?, texto, selo?, acao?{ rotulo, href } }]`, `nota?`, `fecho?`.
O `acao.href` aceita `tel:` ou `https:`. O botão sempre aparece com ícone de telefone, então use para ligação.

### `prova` · avaliação (o "Continuar" é substituído por Confirmar / Próxima / Enviar)
`intro?` (aparece antes da 1ª pergunta, junto com o "Vale N pts"). As questões vêm de `prova` na raiz.
Precisa ser a **penúltima** tela, logo antes do `fim`. Depois de concluído, mostra a revisão com o gabarito do servidor.

### `fim` · encerramento
`titulo` ("Parabéns, {{user.first_name}}!"), `textos[]` (do 2º em diante saem em destaque), `citacao?`, `autor?`.
Logo depois da aprovação, mostra "+N pts" e o botão "Concluir desafio", que dispara a celebração do app. Se a pessoa reabre um desafio já concluído, aparece o selo "Desafio concluído" e o botão "Fechar".

## Prova (avaliação final)

```json
{ "aprovacao": 100, "questoes": [
  { "id": "q1", "tema": "Influência das emoções", "enunciado": "…",
    "opcoes": [
      { "id": "a", "texto": "…", "feedback": "por que não (sem revelar a certa)" },
      { "id": "b", "texto": "…", "correta": true, "feedback": "por que sim" },
      { "id": "c", "texto": "…", "feedback": "…" },
      { "id": "d", "texto": "…", "feedback": "…" } ] } ] }
```

- `id` único por questão (`q1`…) e por alternativa (`a`…`d`). A ordem do JSON é a ordem que aparece na tela, então espalhe as certas entre A, B, C e D.
- `tema` é só para organização e para o relatório. Não aparece na tela.
- `aprovacao: 100` é a regra dos outros desafios: a pessoa conclui quando acerta tudo. Na jornada, ela só passa de uma pergunta quando acerta, então chega ao envio com 100%.
- `correta` e `feedback` **não vão para o aparelho**. O `abrir_treinamento` remove esses campos, e o `conferir_questao` devolve só o feedback da alternativa escolhida.

## Cenas disponíveis

Ilustrações SVG em `CENAS` (viewBox 320×170), nas cores do tema:

| Cena | Mostra | Bom para |
|---|---|---|
| `equilibrio` | balança equilibrada entre coração e moeda | capa, equilíbrio emoção × razão |
| `cansaco` | pessoa cabisbaixa e bateria fraca | dia difícil, esgotamento |
| `notificacao` | pessoa e celular com 2 notificações ("Dinheiro rápido hoje!", "Crédito pré-aprovado") | gatilho externo, oferta tentadora |
| `emocoes` | pessoa com 4 etiquetas (cansaço, estresse, frustração, ansiedade) | emoções no comando |
| `pausa` | pessoa e botão de pausa com ondas | perceber o impulso, parar e respirar |
| `noite` | pessoa acordada na cama, lua | sono, preocupação à noite |
| `foco` | pessoa à mesa com notebook e pensamentos embaralhados | concentração, trabalho afetado |
| `isolamento` | pessoa separada de um grupo | vergonha, afastamento |
| `conversa` | duas pessoas conversando, coração | pedir apoio, vínculo |

Os textos das cenas `notificacao` e `emocoes` são fixos no SVG. Se o tema do desafio for outro, crie uma cena nova (ver SKILL.md).

## Ícones disponíveis

Usados em `icone` (itens, cards, grupos, sinais, canais, lados). O mapa `ICONES` do componente tem:

`Brain, Clock, CloudRain, Crosshair, Hand, Heart, HeartHandshake, Hourglass, Leaf, Phone, Repeat, RotateCcw, Scale, Sparkles, Sprout, Stethoscope, Target, TrendingDown, Users, Wallet, Zap`

Ícone fora da lista vira `Sparkles` na tela, e o validador acusa. Para usar outro, importe do `lucide-react` e acrescente em `ICONES`.
