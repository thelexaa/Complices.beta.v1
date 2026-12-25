#!/usr/bin/env bash
# Checks that this tree is the beta and cannot be mistaken for the store app.
# Run by beta-sync.sh, by the beta CI and by `npm run beta:guard`. Exit 1 on the first problem.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

fail() { echo "beta-guard: $*" >&2; exit 1; }

export BETA_ID=io.github.thelexaa.complices.beta

# File content without its comments.
code() { perl -0pe 's{(?<!\S)/\*.*?\*/}{}gs; s{<!--.*?-->}{}gs; s{^[ \t]*//.*$}{}mg' "$1"; }

# only FILE KEY_REGEX VALUE_REGEX: KEY appears exactly once outside comments, and that line matches VALUE.
only() {
  local found
  found=$(code "$1" | grep -E -- "$2" || true)
  [ "$(grep -c . <<<"$found")" = 1 ] || fail "$1 : attendu exactement une ligne « $2 »"
  grep -qE -- "$3" <<<"$found" || fail "$1 : valeur inattendue : $found"
}
ID_RE=${BETA_ID//./\\.}
END='[[:space:]]*(//.*)?$'

only capacitor.config.ts '\bappId\b' "^[[:space:]]*appId:[[:space:]]*'$ID_RE',?$END"
only capacitor.config.ts '\bappName\b' "^[[:space:]]*appName:[[:space:]]*'Complices Beta',?$END"
only android/app/build.gradle '\bapplicationId\b' "^[[:space:]]*applicationId[[:space:]]+\"$ID_RE\"$END"
strings=android/app/src/main/res/values/strings.xml
for n in app_name title_activity_main; do
  only $strings "name[[:space:]]*=[[:space:]]*[\"']$n[\"']" "^[[:space:]]*<string name=\"$n\">Complices Beta</string>$END"
done
for n in package_name custom_url_scheme; do
  only $strings "name[[:space:]]*=[[:space:]]*[\"']$n[\"']" "^[[:space:]]*<string name=\"$n\">$ID_RE</string>$END"
done

# Every label of every manifest comes from the guarded strings.
while IFS= read -r -d '' f; do
  bad=$(code "$f" | grep -oE 'android:label[[:space:]]*=[[:space:]]*("[^"]*"|'\''[^'\'']*'\'')' \
    | grep -vE '^android:label="@string/(app_name|title_activity_main)"$' || true)
  [ -z "$bad" ] || fail "$f : nom écrit hors de strings.xml : $bad"
done < <(find android \( -name build -o -name node_modules -o -name .gradle \) -prune -o -name AndroidManifest.xml -type f -print0)
code android/app/src/main/AndroidManifest.xml | grep -qF 'android:label="@string/app_name"' \
  || fail "AndroidManifest.xml : android:label=\"@string/app_name\" manque"

code ios/App/App/Info.plist | perl -0ne '
  my @k = /<key>CFBundleDisplayName<\/key>/g;
  exit !(@k == 1 && /<key>CFBundleDisplayName<\/key>\s*<string>Complices Beta<\/string>/)' \
  || fail "Info.plist : CFBundleDisplayName doit valoir Complices Beta"

# No other place may rename the app or change its id.
! code android/app/build.gradle | grep -qE 'setApplicationId|applicationIdSuffix' \
  || fail "build.gradle : setApplicationId et applicationIdSuffix interdits"
while IFS= read -r -d '' f; do
  case "$f" in
    android/app/build.gradle|"$strings") ;;
    *.gradle|*.gradle.kts)
      ! code "$f" | grep -qE 'applicationId|ApplicationId' || fail "$f : l'identifiant ne se règle que dans android/app/build.gradle" ;;
    *) ! code "$f" | tr '\n' ' ' | grep -qE "name[[:space:]]*=[[:space:]]*[\"'](app_name|title_activity_main|package_name|custom_url_scheme)[\"']" \
         || fail "$f : surcharge du nom ou de l'identifiant" ;;
  esac
done < <(find android \( -name build -o -name node_modules -o -name .gradle \) -prune -o \
  \( -name '*.gradle' -o -name '*.gradle.kts' -o -path '*/res/values*/*.xml' \) -type f -print0)
while IFS= read -r -d '' f; do
  # tr: these files may be UTF-16.
  ! tr -d '\0' <"$f" | grep -qE 'CFBundle(Display)?Name' || fail "$f : surcharge du nom de l'app"
done < <(find ios \( -name 'InfoPlist.strings' -o -name 'InfoPlist.xcstrings' \) -print0)
code ios/App/App/Info.plist | perl -0ne '
  my @k = /<key>CFBundleLocalizations<\/key>/g;
  my ($l) = /<key>CFBundleLocalizations<\/key>\s*<array>(.*?)<\/array>/s;
  exit !(@k == 1 && !grep { $l !~ /<string>$_<\/string>/ } qw(fr en pt-PT))' \
  || fail "Info.plist : une seule CFBundleLocalizations, avec fr, en et pt-PT"

pbx=ios/App/App.xcodeproj/project.pbxproj
ids=$(code $pbx | grep -E '\bPRODUCT_BUNDLE_IDENTIFIER[^=]*=' || true)
[ "$(grep -c . <<<"$ids")" = 2 ] && [ "$(grep -cE "PRODUCT_BUNDLE_IDENTIFIER = $ID_RE;" <<<"$ids")" = 2 ] \
  || fail "project.pbxproj : les deux PRODUCT_BUNDLE_IDENTIFIER doivent valoir $BETA_ID"
! grep -qF 'io.github.thelexaa.complices;' $pbx || fail "project.pbxproj contient l'identifiant de production"

only src/build.ts '\bSTORE\b' "^export const STORE = __NET__ === 'native' && !__BETA__;$END"
only src/native/index.ts '\bSTORE\b' "^export \{ STORE \} from '\.\./build';$END"
code src/i18n/index.ts | grep -qE "^import \{ STORE \} from '\.\./build';" || fail "src/i18n/index.ts : STORE doit venir de ../build"
code src/main.tsx | grep -E "^[[:space:]]*if \(__NET__ !== 'native' \|\| __BETA__\) return;" >/dev/null \
  || fail "src/main.tsx : la garde « __NET__ !== 'native' || __BETA__ » a disparu"
only vite.config.ts '\b__BETA__:' "^[[:space:]]*__BETA__: JSON\.stringify\(process\.env\.BETA !== '0'\),?$END"

# BETA=0 is only written in `npm run check`, to test the production native behaviour before rebuilding the beta.
node -e '
  const { scripts } = require("./package.json");
  const prod = "BETA=0 BETA_GUARD_ALLOW_PROD_BUILD=1 npm run build:native && node e2e/native.mjs";
  const bad = Object.entries(scripts).filter(([k, v]) => /\bBETA["\x27]?\s*=/.test(k === "check" ? v.replace(prod, "") : v));
  process.exit(bad.length ? 1 : 0)' || fail "package.json : BETA ne se règle pas dans les scripts"
! code vite.config.ts | grep -qE '(^|[^_A-Za-z])BETA["'\'']?\]?[[:space:]]*(=[^=]|\|\|=|\?\?=|:)' \
  || fail "vite.config.ts : BETA ne doit pas être écrit"

# Whitelist: any other workflow could sign, publish or deploy from beta/**.
other=$(find .github/workflows -mindepth 1 ! -name 'beta-*.yml')
[ -z "$other" ] || fail "workflow interdit sur la bêta : $other"
[ -f .github/workflows/beta-android.yml ] || fail "beta-android.yml manque"
grep -qF "run: \"! grep -q NativePurchases dist-native/index.html && ! grep -qE 'id=io[.]github[.]thelexaa[.]complices([^.]|\$)' dist-native/index.html && grep -q 'beta FR·EN·PT by TheLeXaa' dist-native/index.html\"" \
  <(code_yml=$(grep -vE '^[[:space:]]*#' .github/workflows/beta-android.yml); printf '%s\n' "$code_yml") \
  || fail "beta-android.yml : le contrôle du bundle bêta a disparu ou a changé"
# Nor may it be switched off: no continue-on-error anywhere, no `if:` on the step that holds it.
perl -0e '$_ = <STDIN>; s/^[ \t]*#.*$//mg;
  exit 1 if /continue-on-error/;
  exit((grep { /NativePurchases/ && /^[ \t]*(?:-[ \t]+)?["\x27]?if["\x27]?[ \t]*:/m } split /^(?=[ \t]*-[ \t])/m) ? 1 : 0)' \
  <.github/workflows/beta-android.yml || fail "beta-android.yml : ni continue-on-error, ni if: sur le contrôle du bundle"
# YAML parser for a second, structural check of the workflows: node's `yaml`, else PyYAML, else text checks only.
if node -e 'require.resolve("yaml")' 2>/dev/null; then
  to_json() { node -e 'const fs=require("fs");process.stdout.write(JSON.stringify(require("yaml").parse(fs.readFileSync(process.argv[1],"utf8"),{merge:true})))' "$1"; }
elif python3 -I -c 'import yaml' 2>/dev/null; then
  to_json() { python3 -I -c 'import sys,json,yaml;json.dump(yaml.safe_load(open(sys.argv[1],encoding="utf-8")),sys.stdout,default=str)' "$1"; }
else
  to_json() { return 3; }
fi
# PyYAML (YAML 1.1) reads the key `on` as true.
CHECK_WF='
const d = JSON.parse(require("fs").readFileSync(0, "utf8"));
const on = d.on ?? d.true;
const ok = !!on && typeof on === "object" && !Array.isArray(on)
  && Object.keys(on).every((k) => k === "push" || k === "workflow_dispatch")
  && JSON.stringify(Object.keys(on.push ?? {})) === "[\"branches\"]" && JSON.stringify(on.push.branches) === "[\"beta/**\"]"
  && JSON.stringify(d.permissions) === "{\"contents\":\"read\"}"
  && Object.values(d.jobs ?? {}).every((j) => !("permissions" in j) && !("continue-on-error" in j)
    && (j.steps ?? []).every((s) => !("continue-on-error" in s) && !("if" in s && String(s.run).includes("NativePurchases"))))
  && !/secrets/i.test(JSON.stringify(d));
process.exit(ok ? 0 : 1);'

for wf in .github/workflows/beta-*.yml; do
  ! grep -qE '(^|[^_A-Za-z])BETA["'\'']?[[:space:]]*[=:]' "$wf" || fail "$wf : BETA ne se règle pas dans la CI"
  # Raw file, comments included: a `#` line inside a `run:` block is still expanded by Actions.
  ! grep -qiw secrets "$wf" || fail "$wf : aucun secret autorisé"
  yml=$(perl -pe 's/(^|\s)#.*$/$1/' "$wf")
  [ "$(grep -E '\bbranches' <<<"$yml" | sed 's/^ *//; s/ *$//')" = "branches: ['beta/**']" ] || fail "$wf doit partir de beta/** seulement"
  ! grep -qE '\btags(-ignore)?["'\'']?[[:space:]]*:' <<<"$yml" || fail "$wf : pas de déclencheur tags"
  perl -0e '$_ = <STDIN>;
    my @on = /^["\x27]?on["\x27]?[ \t]*:/mg;
    my ($block) = /^on:[ \t]*\n((?:(?:[ \t].*)?\n)+)/m;
    exit 1 unless @on == 1 && defined $block;
    my ($i) = $block =~ /^([ \t]+)\S/m or exit 1;
    exit((grep { !/^$i(?:push|workflow_dispatch):/ } $block =~ /^$i\S.*$/mg) ? 1 : 0)' <<<"$yml" \
    || fail "$wf : seuls les déclencheurs push et workflow_dispatch sont permis"
  perl -0e '$_ = <STDIN>; my @p = /\bpermissions["\x27]?\s*:/g;
    exit !(@p == 1 && /^permissions:[ \t]*\n[ \t]+contents: read[ \t]*\n(?!(?:[ \t]*\n)*[ \t]+\S)/m)' <<<"$yml" \
    || fail "$wf : permissions doit être seulement contents: read"
  status=0; json=$(to_json "$wf" 2>/dev/null) || status=$?
  case $status in
    0) node -e "$CHECK_WF" <<<"$json" || fail "$wf : déclencheurs, permissions ou secrets refusés (lecture YAML)" ;;
    3) ;;
    *) fail "$wf : YAML illisible" ;;
  esac
done

[ "${BETA-}" != 0 ] || [ "${BETA_GUARD_ALLOW_PROD_BUILD-}" = 1 ] || fail "BETA=0 dans l'environnement : build de production"

# GITHUB_REF_NAME in CI; a detached HEAD reads "HEAD" and fails.
branch=${GITHUB_REF_NAME:-$(git rev-parse --abbrev-ref HEAD)}
[[ "$branch" == beta/* ]] || fail "branche $branch : la bêta vit sur beta/**"

echo "beta-guard: OK ($BETA_ID, branche $branch)"
