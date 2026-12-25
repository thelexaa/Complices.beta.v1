#!/usr/bin/env bash
# beta-guard.sh must pass on a clean copy and fail on every known bypass.
set -euo pipefail
. "$(dirname "$0")/test-lib.sh"

copy_tree "$TMP/r"
cd "$TMP/r"
git init -q -b beta/test
git add -A && git commit -qm base

guard() { bash scripts/beta-guard.sh >"$TMP/out" 2>&1; }
reset() { git checkout -qf beta/test; git reset -q --hard; git clean -qfd; }
# refused NAME COMMAND...: apply the bypass, the guard must fail, then restore.
refused() {
  local name=$1; shift
  "$@"
  ! guard || die "le garde-fou accepte : $name"
  reset
}
edit() { perl -0pi -e "$1" "$2"; }

guard || { cat "$TMP/out"; die "le garde-fou refuse la copie propre"; }
BETA=0 BETA_GUARD_ALLOW_PROD_BUILD=1 bash scripts/beta-guard.sh >/dev/null || die "BETA=0 autorisé explicitement"

PROD=io.github.thelexaa.complices
refused "appId en commentaire" edit "s/^(\\s*)(appId: .*)\$/\$1\\/\\/ \$2\\n\$1appId: '$PROD',/m" capacitor.config.ts
refused "appId dans un bloc commenté" edit "s/^(\\s*)(appId: .*)\$/\\/*\\n\$1\$2\\n*\\/\\n\$1appId: '$PROD',/m" capacitor.config.ts
refused "second applicationId" edit "s/^(\\s*)(applicationId .*)\$/\$1\$2\\n\$1applicationId \"$PROD\"/m" android/app/build.gradle
refused "nom Android de production" edit 's/(name="app_name">)[^<]*/$1Complices/' android/app/src/main/res/values/strings.xml
refused "nom iOS de production" edit 's{(CFBundleDisplayName</key>\s*<string>)[^<]*}{$1Complices}' ios/App/App/Info.plist
refused "bundle iOS de production" edit "s/complices\\.beta;/complices;/" ios/App/App.xcodeproj/project.pbxproj
refused "workflow en plus" touch .github/workflows/release.yml
refused "tags dans le workflow bêta" edit "s/^(\\s*)(branches: .*)\$/\$1\$2\\n\$1tags: ['v*']/m" .github/workflows/beta-android.yml
refused "secret dans le workflow bêta" edit 's/(VERSION_CODE: ).*/$1\${{ secrets.X }}/' .github/workflows/beta-android.yml
refused "permission en écriture" edit 's/contents: read/contents: write/' .github/workflows/beta-android.yml
refused "achats réels (STORE)" edit 's/ && !__BETA__;/;/' src/native/index.ts
refused "achats réels (main.tsx)" edit 's/ \|\| __BETA__\) return;/) return;/' src/main.tsx
refused "branche feature/x" git checkout -qb feature/x
refused "HEAD détachée" git checkout -q --detach
refused "BETA=0" export BETA=0
unset BETA
guard || die "la copie restaurée devrait repasser"
echo "test-beta-guard: OK"
