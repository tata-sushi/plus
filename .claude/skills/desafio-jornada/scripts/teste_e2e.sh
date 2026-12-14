#!/usr/bin/env bash
# Teste visual de ponta a ponta de uma jornada, sem login e sem tocar no banco.
# Uso: bash teste_e2e.sh <conteudo.json> <pasta_de_saida_dos_prints>
# Copia o harness e o conteúdo para a raiz do repo, sobe o Vite na porta 5199,
# roda o teste nos temas escuro e claro e limpa tudo no final (mesmo se falhar).
set -euo pipefail
SKILL_DIR="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(git -C "$SKILL_DIR" rev-parse --show-toplevel)"
CONT="$(realpath "$1")"
OUT="${2:?informe a pasta de saída dos prints (use o scratchpad)}"
mkdir -p "$OUT"

[ -d "$REPO/node_modules" ] || (cd "$REPO" && npm install --no-audit --no-fund >/dev/null)
cp "$SKILL_DIR/scripts/harness/harness-jornada.html" "$REPO/"
cp "$SKILL_DIR/scripts/harness/harness-jornada.jsx" "$REPO/"
cp "$CONT" "$REPO/harness-conteudo.json"
limpar() {
  pkill -f "vite --port 5199" 2>/dev/null || true
  rm -f "$REPO/harness-jornada.html" "$REPO/harness-jornada.jsx" "$REPO/harness-conteudo.json"
}
trap limpar EXIT

(cd "$REPO" && npx vite --port 5199 --strictPort >"$OUT/vite.log" 2>&1 &)
for _ in $(seq 1 40); do
  curl -sf -o /dev/null http://localhost:5199/harness-jornada.html && break
  sleep 1
done

status=0
for tema in dark light; do
  node "$SKILL_DIR/scripts/teste_jornada.cjs" "$CONT" "$tema" "$OUT" || status=1
done
exit $status
