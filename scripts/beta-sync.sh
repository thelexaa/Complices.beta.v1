#!/usr/bin/env bash
# Brings the latest production (origin/main) into the beta branch, one way only.
# Nothing goes from the beta back to main without an explicit decision of the owner.
#
#   bash scripts/beta-sync.sh          merge, re-apply the beta identity, run the checks, commit
#   bash scripts/beta-sync.sh --push   same, then push the current beta/* branch (never main)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

branch=$(git rev-parse --abbrev-ref HEAD)
[[ "$branch" == beta/* ]] || { echo "beta-sync: à lancer depuis une branche beta/* (ici : $branch)" >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "beta-sync: arbre de travail non propre, commite ou range d'abord" >&2; exit 1; }

checks() { bash scripts/beta-guard.sh && npx tsc && npx vitest run; }

IDENTITY=(capacitor.config.ts android/app/build.gradle android/app/src/main/res/values/strings.xml
  ios/App/App/Info.plist ios/App/App.xcodeproj/project.pbxproj)

git fetch origin main
if git merge-base --is-ancestor origin/main HEAD; then
  echo "beta-sync: déjà à jour avec origin/main"
  checks
else
  git merge --no-ff --no-commit origin/main || git rev-parse -q --verify MERGE_HEAD >/dev/null

  # Workflows: only the beta-*.yml this branch already had, in the beta version. Whatever main brings is
  # removed (also settles "deleted here, modified on main").
  git ls-files -z -- .github/workflows | sort -zu | while IFS= read -r -d '' f; do
    if [[ "$f" =~ ^\.github/workflows/beta-[^/]*\.yml$ ]]; then
      if git cat-file -e "HEAD:$f" 2>/dev/null; then
        git diff --quiet HEAD -- "$f" || echo "beta-sync: changement de main ignoré : $f"
        git checkout -q HEAD -- "$f"
        continue
      fi
      echo "beta-sync: workflow venu de main retiré : $f"
    fi
    git rm -q -f -- "$f"
  done

  # Identity text files: real 3-way merge, after applying the beta identity to the base and to main's side,
  # so identity lines never conflict and beta-only lines survive. A real conflict stays for a human.
  # The few small copies stay in the system's temporary directory.
  tmp=$(mktemp -d)
  base=$(git merge-base HEAD origin/main)
  for side in base:"$base" ours:HEAD theirs:origin/main; do
    for f in "${IDENTITY[@]}"; do
      mkdir -p "$(dirname "$tmp/${side%%:*}/$f")"
      if git cat-file -e "${side#*:}:$f" 2>/dev/null; then git show "${side#*:}:$f" >"$tmp/${side%%:*}/$f"; fi
    done
  done
  bash scripts/beta-identity.sh "$tmp/base" 2>/dev/null
  bash scripts/beta-identity.sh "$tmp/theirs" 2>/dev/null
  for f in "${IDENTITY[@]}"; do
    # Deleted on a side: git's own result stands.
    [ -f "$tmp/base/$f" ] && [ -f "$tmp/ours/$f" ] && [ -f "$tmp/theirs/$f" ] || continue
    if git merge-file -p -L beta -L base -L main "$tmp/ours/$f" "$tmp/base/$f" "$tmp/theirs/$f" >"$tmp/merged"; then
      cat "$tmp/merged" >"$f"
      git add -- "$f"
    else
      cat "$tmp/merged" >"$f"
      # Mark it unmerged, so that a plain `git commit` refuses it even if git had merged it alone.
      {
        printf '0 %040d\t%s\n' 0 "$f"
        n=1
        for rev in "$base" HEAD origin/main; do
          printf '%s %d\t%s\n' "$(git ls-tree "$rev" -- "$f" | awk '{print $1, $3}')" $((n++)) "$f"
        done
      } | git update-index --index-info
    fi
  done

  # Icons keep the beta version. Anything else in conflict is left to a human.
  git diff -z --name-only --diff-filter=U | while IFS= read -r -d '' f; do
    case "$f" in
      assets/icon-*.png|public/icon-*.png|public/apple-touch-icon.png|android/app/src/main/res/mipmap-*.png|ios/App/App/Assets.xcassets/AppIcon.appiconset/*.png)
        # A side that deleted the file cannot be checked out: it stays in conflict.
        if git checkout -q --ours -- "$f"; then git add -- "$f"; fi ;;
    esac
  done

  left=$(git -c core.quotePath=false diff --name-only --diff-filter=U)
  if [ -n "$left" ]; then
    echo "beta-sync: ARRÊT, conflits à résoudre à la main (fusion non commitée) :" >&2
    echo "$left" >&2
    echo "Après résolution : bash scripts/beta-identity.sh && bash scripts/beta-guard.sh && npx tsc && npx vitest run, puis git commit. Pour abandonner : git merge --abort" >&2
    exit 1
  fi
  bash scripts/beta-identity.sh
  git add -- "${IDENTITY[@]}"

  if ! checks; then
    echo "beta-sync: ARRÊT, les contrôles échouent : fusion NON commitée. Corrige puis git commit, ou git merge --abort." >&2
    exit 1
  fi
  git commit -q -m "Bêta : synchronisation avec main ($(git rev-parse --short origin/main))"
  echo "beta-sync: fusion de origin/main faite"
fi

if [ "${1:-}" = --push ]; then
  git -c push.negotiate=true push origin "HEAD:refs/heads/$branch"
fi
