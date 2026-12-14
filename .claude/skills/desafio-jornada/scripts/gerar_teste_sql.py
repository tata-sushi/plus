#!/usr/bin/env python3
"""Gera o teste de servidor de um desafio 'jornada' já gravado (nada fica salvo).

Uso: python3 gerar_teste_sql.py <conteudo.json> <treinamento_id> --out <arquivo.sql> [--matricula 7]

O SQL simula a sessão da matrícula (rascunho) e de um colaborador comum, roda
abrir_treinamento, conferir_questao, responder_prova (com 1 erro e todo certo)
e termina com RAISE EXCEPTION: o resultado aparece na mensagem de erro e a
transação é desfeita (progresso, pontos e respostas NÃO ficam gravados).
Resultado esperado: abrir ok/liberado, sem gabarito nem feedback no payload,
conferir certo/errado coerente, envio com erro reprovado, envio certo aprovado
com os pontos, e o colaborador comum sem acesso (enquanto for rascunho).
"""
import argparse
import json


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('conteudo')
    ap.add_argument('treinamento_id')
    ap.add_argument('--out', required=True)
    ap.add_argument('--matricula', default='7')
    a = ap.parse_args()
    d = json.load(open(a.conteudo, encoding='utf-8'))
    qs = d['prova']['questoes']
    certo = {q['id']: next(o['id'] for o in q['opcoes'] if o.get('correta')) for q in qs}
    ultima = qs[-1]
    errada_ult = next(o['id'] for o in ultima['opcoes'] if not o.get('correta'))
    com_erro = dict(certo, **{ultima['id']: errada_ult})
    q1 = qs[0]
    q1_certa = certo[q1['id']]
    q1_errada = next(o['id'] for o in q1['opcoes'] if not o.get('correta'))
    tid = a.treinamento_id
    sql = f"""do $$
declare v jsonb; r text := ''; v_id uuid := '{tid}'; v_mat text;
begin
  perform set_config('request.jwt.claims', json_build_object('email',(select email from tata_plus.profiles where matricula='{a.matricula}'))::text, true);
  v := tata_plus.abrir_treinamento(v_id)::jsonb;
  r := r || 'abrir ok=' || (v->>'ok') || ' liberado=' || (v->>'liberado') || ' formato=' || coalesce(v->'avaliacao'->>'formato','?')
         || ' etapas=' || coalesce(jsonb_array_length(v->'avaliacao'->'etapas'),0) || ' questoes=' || coalesce(jsonb_array_length(v->'prova'->'questoes'),0)
         || ' vaza_gabarito=' || (position('"correta":' in coalesce((v->'prova')::text,'')) > 0 or position('"feedback":' in coalesce((v->'prova')::text,'')) > 0)::text || E'\\n';
  r := r || 'conferir errada -> ' || tata_plus.conferir_questao(v_id, '{q1['id']}', '{q1_errada}')::text || E'\\n';
  r := r || 'conferir certa  -> ' || tata_plus.conferir_questao(v_id, '{q1['id']}', '{q1_certa}')::text || E'\\n';
  r := r || 'envio c/ 1 erro -> ' || tata_plus.responder_prova(v_id, '{json.dumps(com_erro)}'::jsonb)::text || E'\\n';
  r := r || 'envio certo     -> ' || tata_plus.responder_prova(v_id, '{json.dumps(certo)}'::jsonb)::text || E'\\n';
  r := r || 'progresso=' || (select count(*) from tata_plus.treinamento_progresso where matricula='{a.matricula}' and treinamento_id=v_id)
         || ' carteira=' || coalesce((select sum(pontos) from tata_plus.carteira_lancamentos where matricula='{a.matricula}' and origem='treinamento' and referencia_id=v_id),0) || E'\\n';
  -- colaborador comum (ativo, não admin)
  select matricula into v_mat from tata_plus.profiles
    where status='Ativo' and coalesce(perfil,'') <> 'admin' and email is not null and matricula <> '{a.matricula}' order by matricula limit 1;
  perform set_config('request.jwt.claims', json_build_object('email',(select email from tata_plus.profiles where matricula=v_mat))::text, true);
  r := r || 'colaborador ' || v_mat || ': na lista=' || exists(select 1 from tata_plus.treinamentos_do_usuario() x where x.id=v_id)::text
         || ' abrir=' || (tata_plus.abrir_treinamento(v_id)::jsonb->>'erro') || E'\\n';
  raise exception 'RESULTADO (desfeito):%', E'\\n' || r;
end $$;"""
    open(a.out, 'w', encoding='utf-8').write(sql)
    print(f'SQL de teste gravado em {a.out}')


if __name__ == '__main__':
    main()
