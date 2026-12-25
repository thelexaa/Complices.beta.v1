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
refused "achats réels (STORE)" edit 's/ && !__BETA__;/;/' src/build.ts
refused "STORE redéfini dans native" edit "s/^export \\{ STORE \\}.*\$/export const STORE = __NET__ === 'native';/m" src/native/index.ts
refused "STORE local dans i18n" edit 's/^import \{ STORE \}.*$/const STORE = false;/m' src/i18n/index.ts

WF=.github/workflows/beta-android.yml
refused "secrets[...]" edit 's/(VERSION_CODE: ).*/$1\${{ secrets["X"] }}/' $WF
refused "toJSON(secrets)" edit 's/(VERSION_CODE: ).*/$1\${{ toJSON(secrets) }}/' $WF
refused "secret après un # entre guillemets" edit 's/(VERSION_CODE: ).*/$1"a # \${{ SECRETS.X }}"/' $WF
for trigger in pull_request_target schedule workflow_run pull_request release repository_dispatch; do
  refused "déclencheur $trigger" edit "s/^(  workflow_dispatch:)\$/\$1\\n  $trigger:/m" $WF
done
refused "déclencheur entre guillemets" edit 's/^(  workflow_dispatch:)$/$1\n  "schedule":/m' $WF
refused "déclencheurs en ligne" edit 's/^on:\n(  .*\n)+/on: [push, pull_request_target]\n/m' $WF
refused "permission de job entre guillemets" edit 's/^(    runs-on: .*)$/    "permissions": write-all\n$1/m' $WF
refused "permission après une ligne vide" edit 's/(contents: read\n)/$1\n  actions: write\n/' $WF
if node -e 'require.resolve("yaml")' 2>/dev/null || python3 -I -c 'import yaml' 2>/dev/null; then
  refused "clé échappée (lecture YAML)" edit 's/^(    runs-on: .*)$/    "p\\x65rmissions": write-all\n$1/m' $WF
fi

MANIFEST=android/app/src/main/AndroidManifest.xml
refused "android:label en dur" edit 's{android:label="\@string/app_name"}{android:label="Complices"}' $MANIFEST
refused "label d'activité en dur" edit 's{android:label="\@string/title_activity_main"}{android:label = \x27Complices\x27}' $MANIFEST
refused "name espacé dans strings.xml" edit 's{</resources>}{<string  name = "app_name">Complices</string>\n</resources>}' android/app/src/main/res/values/strings.xml
refused "BETA=0 dans build:native" edit 's/"NET=native vite build"/"BETA=0 NET=native vite build"/' package.json
refused "BETA=0 en plus dans check" edit 's/"check": "/"check": "BETA=0 npm run build:native && /' package.json
refused "BETA: 0 dans le workflow" edit 's/^(\s*)(VERSION_CODE: .*)$/$1$2\n$1BETA: \x270\x27/m' $WF
refused "BETA=0 dans une étape" edit 's/run: npm run build:native/run: BETA=0 npm run build:native/' $WF
refused "BETA écrit dans vite.config" edit 's/\A/process.env.BETA = \x270\x27;\n/' vite.config.ts
refused "contrôle du bundle retiré" edit 's/^.*Vérifier que le bundle est bien la bêta\n.*\n//m' $WF
refused "contrôle du bundle commenté" edit 's/^(\s*)(run: "! grep -q NativePurchases.*)$/$1# $2/m' $WF
STEP='Vérifier que le bundle est bien la bêta'
refused "continue-on-error sur le contrôle du bundle" edit "s/^(\\s*)(run: \"! grep -q NativePurchases.*)\$/\$1\$2\\n\$1continue-on-error: true/m" $WF
refused "if: sur le contrôle du bundle" edit "s/^(\\s*)(run: \"! grep -q NativePurchases.*)\$/\$1if: false\\n\$1\$2/m" $WF
refused "if: avant le nom de l'étape" edit "s/- name: $STEP/- if: false\\n        name: $STEP/" $WF
refused "continue-on-error sur le job" edit 's/^(    runs-on: .*)$/    continue-on-error: true\n$1/m' $WF

add() { mkdir -p "$(dirname "$1")"; printf '%s\n' "$2" >"$1"; }
refused "values-en app_name" add android/app/src/main/res/values-en/strings.xml '<resources><string name="app_name">Complices</string></resources>'
refused "values-pt package_name" add android/app/src/main/res/values-pt/strings.xml "<resources><string name='package_name'>$PROD</string></resources>"
refused "surcharge dans src/debug" add android/app/src/debug/res/values/x.xml '<resources><string name="app_name">Complices</string></resources>'
refused "InfoPlist.strings" add ios/App/App/en.lproj/InfoPlist.strings '"CFBundleDisplayName" = "Complices";'
refused "setApplicationId" edit "s/^(\\s*)(applicationId .*)\$/\$1\$2\\n\$1setApplicationId(\"$PROD\")/m" android/app/build.gradle
refused "applicationIdSuffix" edit 's/^(\s*)(applicationId .*)$/$1$2\n$1applicationIdSuffix ".x"/m' android/app/build.gradle
refused "applicationId dans un autre gradle" add android/app/extra.gradle "android { defaultConfig { applicationId \"$PROD\" } }"
refused "langues iOS perdues" edit 's{\s*<string>pt-PT</string>}{}' ios/App/App/Info.plist
refused "achats réels (main.tsx)" edit 's/ \|\| __BETA__\) return;/) return;/' src/main.tsx
refused "branche feature/x" git checkout -qb feature/x
refused "HEAD détachée" git checkout -q --detach
refused "BETA=0" export BETA=0
unset BETA
guard || die "la copie restaurée devrait repasser"
echo "test-beta-guard: OK"
