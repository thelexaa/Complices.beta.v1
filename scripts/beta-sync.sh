#!/usr/bin/env bash
# Brings the latest production (origin/main) into the beta branch, one way only.
# Nothing goes from the beta back to main without an explicit decision of the owner.
#
#   bash scripts/beta-sync.sh          merge, keep the beta identity, run the quick checks
#   bash scripts/beta-sync.sh --push   same, then push beta/i18n (never main)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

branch=$(git rev-parse --abbrev-ref HEAD)
[[ "$branch" == beta/* ]] || { echo "beta-sync: à lancer depuis une branche beta/* (ici : $branch)" >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "beta-sync: arbre de travail non propre, commite ou range d'abord" >&2; exit 1; }

git fetch origin main
if git merge-base --is-ancestor origin/main HEAD; then
  echo "beta-sync: déjà à jour avec origin/main"
else
  # Files whose beta version always wins: identity, icons, and the removed production workflows.
  keep=(capacitor.config.ts android/app/build.gradle android/app/src/main/res/values/strings.xml
        ios/App/App/Info.plist ios/App/App.xcodeproj/project.pbxproj assets/icon-only.png assets/icon-foreground.png
        public/icon-192.png public/icon-512.png public/apple-touch-icon.png)
  if ! git merge --no-ff --no-commit origin/main -m "Bêta : synchronisation avec main ($(git rev-parse --short origin/main))"; then
    echo "beta-sync: conflits, résolution des fichiers propres à la bêta"
  fi
  for f in .github/workflows/android.yml .github/workflows/ios.yml .github/workflows/pages.yml; do
    git rm -q --cached --ignore-unmatch "$f"; rm -f "$f"
  done
  for f in "${keep[@]}"; do
    if git ls-files -u -- "$f" | grep -q .; then git checkout --ours -- "$f"; git add -- "$f"; fi
  done
  # Generated launcher icons: keep the beta ones on conflict.
  git ls-files -u -- 'android/app/src/main/res/mipmap-*' 'ios/App/App/Assets.xcassets/*' | awk '{print $4}' | sort -u |
    while read -r f; do git checkout --ours -- "$f"; git add -- "$f"; done
  if git ls-files -u | grep -q .; then
    echo "beta-sync: conflits restants, à résoudre à la main :" >&2
    git diff --name-only --diff-filter=U >&2
    exit 1
  fi
  git commit --no-edit -q
  echo "beta-sync: fusion de origin/main faite"
fi

bash scripts/beta-guard.sh
npx tsc && npx vitest run

if [ "${1:-}" = --push ]; then
  git -c push.negotiate=true push origin "HEAD:refs/heads/$branch"
fi
