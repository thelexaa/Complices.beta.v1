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

git fetch origin main
if git merge-base --is-ancestor origin/main HEAD; then
  echo "beta-sync: déjà à jour avec origin/main"
  checks
else
  git merge --no-ff --no-commit origin/main || git rev-parse -q --verify MERGE_HEAD >/dev/null

  # Only the beta workflows may exist here (also settles "deleted here, modified on main").
  drop_workflows() {
    git ls-files -- .github/workflows | sort -u | { grep -vE '^\.github/workflows/beta-[^/]*\.yml$' || true; } |
      while read -r f; do git rm -q -f --cached -- "$f"; rm -f -- "$f"; done
  }
  drop_workflows

  # Conflicts: identity text files take main's full version (the identity is re-applied just after),
  # icons keep the beta one. Anything else is left to a human.
  git diff --name-only --diff-filter=U | while read -r f; do
    case "$f" in
      capacitor.config.ts|android/app/build.gradle|android/app/src/main/res/values/strings.xml|ios/App/App/Info.plist|ios/App/App.xcodeproj/project.pbxproj)
        side=--theirs ;;
      assets/icon-*.png|public/icon-*.png|public/apple-touch-icon.png|android/app/src/main/res/mipmap-*.png|ios/App/App/Assets.xcassets/AppIcon.appiconset/*.png)
        side=--ours ;;
      *) continue ;;
    esac
    # A side that deleted the file cannot be checked out: it stays in conflict.
    if git checkout -q "$side" -- "$f"; then git add -- "$f"; fi
  done
  bash scripts/beta-identity.sh

  left=$(git diff --name-only --diff-filter=U)
  if [ -n "$left" ]; then
    echo "beta-sync: ARRÊT, conflits à résoudre à la main (fusion non commitée) :" >&2
    echo "$left" >&2
    echo "Après résolution : bash scripts/beta-identity.sh && bash scripts/beta-guard.sh && npx tsc && npx vitest run, puis git commit. Pour abandonner : git merge --abort" >&2
    exit 1
  fi
  git add -- capacitor.config.ts android/app/build.gradle android/app/src/main/res/values/strings.xml \
    ios/App/App/Info.plist ios/App/App.xcodeproj/project.pbxproj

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
