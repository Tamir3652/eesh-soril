#!/usr/bin/env bash
# Claude файл засах бүрд ажиллана (PostToolUse: Edit|Write).
# - .js/.jsx → oxlint; алдаа гарвал Claude-д буцааж харуулна
# - оноо тооцох файл → бусад хувилбарыг шинэчлэхийг сануулна
# - sample-tests/*.json → сорилын файлыг шалгана
f=$(jq -r '.tool_input.file_path // empty')
[ -z "$f" ] && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
rel=${f#"$PWD/"}
status=0

case "$rel" in
  src/scoring.js|supabase/functions/*/scoring.ts|supabase/*.sql)
    if [[ "$rel" != *.sql ]] || grep -q "score_question\|norm_answer" "$rel" 2>/dev/null; then
      cat >&2 <<MSG
Оноо тооцох дүрэм 4 газар байгаа: src/scoring.js, supabase/functions/grok-check/scoring.ts,
supabase/functions/bot-api/scoring.ts (энэ хоёр яг ижил байна), SQL public.score_question (шинэ migration-аар).
Та $rel-ийг засав — бусдыг нь ижил болгоод "npm test" ажиллуулна уу.
MSG
      status=2
    fi ;;
esac

case "$rel" in
  *.js|*.jsx|*.mjs)
    [ -x node_modules/.bin/oxlint ] || exit $status
    out=$(node_modules/.bin/oxlint "$rel" 2>&1) || { echo "$out" >&2; status=2; } ;;
  sample-tests/*.json)
    out=$(node scripts/check-tests.mjs "$rel" 2>&1) || { echo "$out" >&2; status=2; } ;;
esac
exit $status
