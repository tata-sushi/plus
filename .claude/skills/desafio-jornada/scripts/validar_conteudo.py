#!/usr/bin/env python3
"""Valida o JSON de um desafio em formato 'jornada' antes de gravar no banco.

Uso: python3 validar_conteudo.py <conteudo.json> [--componente src/components/JornadaDesafio.jsx]

Confere estrutura, tipos de tela, cenas e ícones (lidos do próprio componente,
pra não sair de sincronia), uma única resposta certa por pergunta, feedback em
todas as alternativas, distribuição das respostas certas, travessões e blocos
acima de 125 caracteres. Sai com código 1 se houver ERRO (avisos não bloqueiam).
"""
import json
import re
import sys
from collections import Counter
from pathlib import Path

TIPOS = {
    'capa': ['saudacao', 'paragrafos'],
    'historia': ['quadros'],
    'explorar': ['itens'],
    'cards': ['cards'],
    'mitos': ['itens'],
    'ciclo': ['fases'],
    'comparativo': ['lados'],
    'escolha': ['contexto', 'pergunta', 'opcoes'],
    'reflexao': ['texto'],
    'perguntas': ['itens'],
    'lista': ['grupos'],
    'guia': ['canais'],
    'prova': [],
    'fim': ['titulo', 'textos'],
}
TOKENS_OK = {'user.first_name', 'user.name'}
LIMITE = 125


def achar_componente(arg):
    if arg:
        return Path(arg)
    aqui = Path(__file__).resolve()
    for pai in aqui.parents:
        c = pai / 'src' / 'components' / 'JornadaDesafio.jsx'
        if c.exists():
            return c
    return None


def ler_catalogo(comp):
    """Extrai as cenas (CENAS) e os ícones (ICONES) disponíveis no componente."""
    if not comp or not comp.exists():
        return None, None
    src = comp.read_text(encoding='utf-8')
    m = re.search(r'const ICONES = \{(.*?)\}', src, re.S)
    icones = set(re.findall(r'\b([A-Z][A-Za-z0-9]+)\b', m.group(1))) if m else None
    m = re.search(r'const CENAS = \{(.*?)\n\}\n', src, re.S)
    cenas = set(re.findall(r'^  ([a-z][a-z0-9_]*): \(\) =>', m.group(1), re.M)) if m else None
    return cenas, icones


def main():
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(2)
    caminho = Path(sys.argv[1])
    comp = achar_componente(sys.argv[sys.argv.index('--componente') + 1] if '--componente' in sys.argv else None)
    cenas, icones = ler_catalogo(comp)
    erros, avisos = [], []
    try:
        d = json.loads(caminho.read_text(encoding='utf-8'))
    except Exception as e:  # noqa: BLE001
        print(f'ERRO: JSON inválido: {e}')
        sys.exit(1)

    for k in ('trilha', 'treinamento', 'avaliacao', 'prova'):
        if k not in d:
            erros.append(f'falta a chave raiz "{k}"')
    if erros:
        print('\n'.join('ERRO: ' + e for e in erros))
        sys.exit(1)

    tr, t, av, pv = d['trilha'], d['treinamento'], d['avaliacao'], d['prova']
    if not tr.get('nome'):
        erros.append('trilha.nome vazio')
    if t.get('tipo') != 'conteudo':
        erros.append('treinamento.tipo precisa ser "conteudo" (a conclusão vem pela prova)')
    if not isinstance(t.get('pontos'), int):
        erros.append('treinamento.pontos precisa ser inteiro')
    if not t.get('titulo'):
        erros.append('treinamento.titulo vazio')
    if av.get('formato') != 'jornada':
        erros.append('avaliacao.formato precisa ser "jornada"')

    etapas = av.get('etapas') or []
    if not etapas:
        erros.append('avaliacao.etapas vazio')
    telas = []
    for ei, e in enumerate(etapas, 1):
        if not e.get('titulo') or not e.get('formato'):
            erros.append(f'etapa {ei}: precisa de "titulo" e "formato"')
        if not e.get('telas'):
            erros.append(f'etapa {ei}: sem telas')
        for ti, tela in enumerate(e.get('telas') or [], 1):
            onde = f'etapa {ei} tela {ti} ({tela.get("tipo")})'
            telas.append((onde, tela))
            tipo = tela.get('tipo')
            if tipo not in TIPOS:
                erros.append(f'{onde}: tipo desconhecido. Use: {", ".join(TIPOS)}')
                continue
            for campo in TIPOS[tipo]:
                if not tela.get(campo):
                    erros.append(f'{onde}: falta "{campo}"')
            # cenas e ícones
            for q in (tela.get('quadros') or []) + ([tela] if tela.get('cena') else []):
                c = q.get('cena')
                if c and cenas is not None and c not in cenas:
                    erros.append(f'{onde}: cena "{c}" não existe no componente ({", ".join(sorted(cenas))})')
            for grupo in ('itens', 'cards', 'grupos', 'sinais', 'canais', 'lados'):
                for it in tela.get(grupo) or []:
                    ic = isinstance(it, dict) and it.get('icone')
                    if ic and icones is not None and ic not in icones:
                        erros.append(f'{onde}: ícone "{ic}" não está no mapa ICONES do componente')
            # perguntas formativas: exatamente 1 certa
            perg = tela.get('pergunta') if isinstance(tela.get('pergunta'), dict) else None
            opcoes = (perg or {}).get('opcoes') or (tela.get('opcoes') if tipo == 'escolha' else None)
            if opcoes is not None:
                certas = sum(1 for o in opcoes if o.get('correta'))
                if certas != 1:
                    erros.append(f'{onde}: a pergunta precisa de exatamente 1 alternativa "correta" (tem {certas})')
                for oi, o in enumerate(opcoes, 1):
                    if not o.get('feedback'):
                        erros.append(f'{onde}: alternativa {oi} sem "feedback"')
            if tipo == 'mitos':
                for mi, it in enumerate(tela.get('itens') or [], 1):
                    if not isinstance(it.get('verdade'), bool):
                        erros.append(f'{onde}: item {mi} precisa de "verdade": true/false')
                    if not it.get('explicacao'):
                        erros.append(f'{onde}: item {mi} sem "explicacao"')

    tipos_seq = [tl.get('tipo') for _, tl in telas]
    if tipos_seq.count('prova') != 1:
        erros.append('precisa de exatamente 1 tela "prova"')
    if not tipos_seq or tipos_seq[-1] != 'fim':
        erros.append('a última tela precisa ser "fim"')
    if tipos_seq and tipos_seq[0] != 'capa':
        avisos.append('a primeira tela não é "capa"')
    if 'prova' in tipos_seq and 'fim' in tipos_seq and tipos_seq.index('prova') != len(tipos_seq) - 2:
        erros.append('a tela "prova" precisa vir logo antes da "fim"')

    # prova (avaliação final, corrigida no servidor)
    qs = pv.get('questoes') or []
    if not qs:
        erros.append('prova.questoes vazio')
    if pv.get('aprovacao') not in (None, 100):
        avisos.append(f'prova.aprovacao={pv.get("aprovacao")}: o padrão do app é 100')
    ids = Counter(q.get('id') for q in qs)
    for qid, n in ids.items():
        if not qid or n > 1:
            erros.append(f'id de questão vazio ou repetido: {qid!r}')
    posicoes = Counter()
    for q in qs:
        ops = q.get('opcoes') or []
        oid = Counter(o.get('id') for o in ops)
        if any(n > 1 or not k for k, n in oid.items()):
            erros.append(f'{q.get("id")}: ids de alternativa vazios ou repetidos')
        certas = [i for i, o in enumerate(ops) if o.get('correta')]
        if len(certas) != 1:
            erros.append(f'{q.get("id")}: precisa de exatamente 1 alternativa correta (tem {len(certas)})')
        else:
            posicoes['ABCD'[certas[0]] if certas[0] < 4 else str(certas[0])] += 1
        if len(ops) != 4:
            avisos.append(f'{q.get("id")}: {len(ops)} alternativas (o padrão é 4)')
        for o in ops:
            if not o.get('feedback'):
                erros.append(f'{q.get("id")}/{o.get("id")}: alternativa sem "feedback"')
    if qs and posicoes and max(posicoes.values()) > 0.4 * len(qs):
        avisos.append(f'respostas certas concentradas numa posição: {dict(posicoes)}')

    # textos: travessões, tokens e tamanho
    def varrer(o, caminho=''):
        if isinstance(o, str):
            yield caminho, o
        elif isinstance(o, list):
            for i, v in enumerate(o):
                yield from varrer(v, f'{caminho}[{i}]')
        elif isinstance(o, dict):
            for k, v in o.items():
                if k.startswith('_'):
                    continue
                yield from varrer(v, f'{caminho}.{k}' if caminho else k)

    ignorar = {'tipo', 'cena', 'icone', 'id', 'formato', 'href'}
    for cam, txt in varrer({'avaliacao': av, 'prova': pv, 'treinamento': t}):
        if cam.split('.')[-1].split('[')[0] in ignorar:
            continue
        if re.search('[—–]', txt):
            erros.append(f'travessão em {cam}: "{txt[:50]}…"')
        for tok in re.findall(r'\{\{\s*([^}]+?)\s*\}\}', txt):
            if tok not in TOKENS_OK:
                erros.append(f'token desconhecido {{{{{tok}}}}} em {cam}')
        if len(txt) > LIMITE and not cam.endswith('descricao'):
            avisos.append(f'{len(txt)} caracteres em {cam}: "{txt[:45]}…"')

    print(f'Arquivo: {caminho}')
    print(f'Etapas: {len(etapas)} · telas: {len(telas)} · questões: {len(qs)} · respostas certas por posição: {dict(sorted(posicoes.items()))}')
    if cenas is None:
        avisos.append('componente JornadaDesafio.jsx não encontrado: cenas e ícones não conferidos')
    for a in avisos:
        print('AVISO:', a)
    for e in erros:
        print('ERRO:', e)
    print('OK' if not erros else f'{len(erros)} erro(s)')
    sys.exit(1 if erros else 0)


if __name__ == '__main__':
    main()
