#!/usr/bin/env python3
"""Gera o SQL que grava (ou atualiza) um desafio 'jornada' a partir do JSON.

Criar (rascunho, numa única instrução atômica):
  python3 gerar_sql.py <conteudo.json> --out <arquivo.sql> [--rascunho 7]
    - trilha.nova = true  → cria a trilha; senão usa a trilha existente pelo nome
      (se o nome não existir, o insert falha por trilha_id nulo: nada é gravado)
    - cria o desafio já com atribuição individual para a matrícula do rascunho,
      no MESMO comando: não existe instante em que ele fique visível para todos.
    - --sem-rascunho cria já publicado (só se o usuário pedir explicitamente).

Atualizar só o conteúdo de um desafio existente (textos, etapas, prova):
  python3 gerar_sql.py <conteudo.json> --out <arquivo.sql> --atualizar <treinamento_id>

Depois rode o SQL com o MCP do Supabase (execute_sql, project_id aoqsbusfrffapjglpqjk).
"""
import argparse
import json
import sys


def q(s):
    return "'" + str(s).replace("'", "''") + "'"


def dollar(tag, txt):
    if f'${tag}$' in txt:
        sys.exit(f'o texto contém ${tag}$; troque a tag')
    return f'${tag}${txt}${tag}$'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('conteudo')
    ap.add_argument('--out', required=True)
    ap.add_argument('--rascunho', default='7', help='matrícula que enxerga o rascunho (padrão 7)')
    ap.add_argument('--sem-rascunho', action='store_true')
    ap.add_argument('--atualizar', metavar='TREINAMENTO_ID')
    a = ap.parse_args()

    d = json.load(open(a.conteudo, encoding='utf-8'))
    av = json.dumps(d['avaliacao'], ensure_ascii=False, separators=(',', ':'))
    pv = json.dumps(d['prova'], ensure_ascii=False, separators=(',', ':'))
    tr, t = d['trilha'], d['treinamento']

    if a.atualizar:
        sql = f"""update tata_plus.treinamentos set
  titulo = {q(t['titulo'])}, descricao = {q(t.get('descricao', ''))}, pontos = {int(t['pontos'])},
  avaliacao = {dollar('av', av)}::jsonb,
  prova = {dollar('pv', pv)}::jsonb
where id = {q(a.atualizar)} and avaliacao->>'formato' = 'jornada'
returning id, titulo, pontos, jsonb_array_length(avaliacao->'etapas') as etapas, jsonb_array_length(prova->'questoes') as questoes;"""
    else:
        if tr.get('nova'):
            cte_tr = f"""tr as (
  insert into tata_plus.trilhas (nome, descricao, icone, ordem, ativo, sequencial)
  values ({q(tr['nome'])}, {q(tr.get('descricao', ''))}, {q(tr.get('icone', 'Sparkles'))}, {int(tr.get('ordem', 99))}, true, {str(bool(tr.get('sequencial', False))).lower()})
  returning id
)"""
        else:
            cte_tr = f"""tr as (
  select id from tata_plus.trilhas where nome = {q(tr['nome'])} limit 1
)"""
        cte_t = f"""t as (
  insert into tata_plus.treinamentos (trilha_id, titulo, descricao, tipo, pontos, ordem, ativo, avaliacao, prova)
  select (select id from tr), {q(t['titulo'])}, {q(t.get('descricao', ''))}, 'conteudo', {int(t['pontos'])}, {int(t.get('ordem', 1))}, true,
    {dollar('av', av)}::jsonb,
    {dollar('pv', pv)}::jsonb
  returning id, trilha_id
)"""
        if a.sem_rascunho:
            sql = f'with {cte_tr}, {cte_t}\nselect t.id as treinamento_id, t.trilha_id from t;'
        else:
            sql = f"""with {cte_tr}, {cte_t}, at as (
  insert into tata_plus.treinamento_atribuicoes (treinamento_id, alvo_tipo, alvo_valor)
  select t.id, 'individual', {q(a.rascunho)} from t
  returning treinamento_id
)
select t.id as treinamento_id, t.trilha_id from t join at on at.treinamento_id = t.id;"""

    open(a.out, 'w', encoding='utf-8').write(sql)
    print(f'SQL gravado em {a.out} ({len(sql)} caracteres)')


if __name__ == '__main__':
    main()
