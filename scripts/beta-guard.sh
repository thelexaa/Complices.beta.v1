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
  only $strings "name=\"$n\"" "^[[:space:]]*<string name=\"$n\">Complices Beta</string>$END"
done
for n in package_name custom_url_scheme; do
  only $strings "name=\"$n\"" "^[[:space:]]*<string name=\"$n\">$ID_RE</string>$END"
done

code ios/App/App/Info.plist | perl -0ne '
  my @k = /<key>CFBundleDisplayName<\/key>/g;
  exit !(@k == 1 && /<key>CFBundleDisplayName<\/key>\s*<string>Complices Beta<\/string>/)' \
  || fail "Info.plist : CFBundleDisplayName doit valoir Complices Beta"

pbx=ios/App/App.xcodeproj/project.pbxproj
ids=$(code $pbx | grep -E '\bPRODUCT_BUNDLE_IDENTIFIER[^=]*=' || true)
[ "$(grep -c . <<<"$ids")" = 2 ] && [ "$(grep -cE "PRODUCT_BUNDLE_IDENTIFIER = $ID_RE;" <<<"$ids")" = 2 ] \
  || fail "project.pbxproj : les deux PRODUCT_BUNDLE_IDENTIFIER doivent valoir $BETA_ID"
! grep -qF 'io.github.thelexaa.complices;' $pbx || fail "project.pbxproj contient l'identifiant de production"

only src/native/index.ts '\bSTORE[[:space:]]*=' "^export const STORE = __NET__ === 'native' && !__BETA__;$END"
code src/main.tsx | grep -E "^[[:space:]]*if \(__NET__ !== 'native' \|\| __BETA__\) return;" >/dev/null \
  || fail "src/main.tsx : la garde « __NET__ !== 'native' || __BETA__ » a disparu"
only vite.config.ts '\b__BETA__:' "^[[:space:]]*__BETA__: JSON\.stringify\(process\.env\.BETA !== '0'\),?$END"

# Whitelist: any other workflow could sign, publish or deploy from beta/**.
other=$(find .github/workflows -mindepth 1 ! -name 'beta-*.yml')
[ -z "$other" ] || fail "workflow interdit sur la bêta : $other"
[ -f .github/workflows/beta-android.yml ] || fail "beta-android.yml manque"
for wf in .github/workflows/beta-*.yml; do
  yml=$(perl -pe 's/(^|\s)#.*$/$1/' "$wf")
  [ "$(grep -E '\bbranches' <<<"$yml" | sed 's/^ *//; s/ *$//')" = "branches: ['beta/**']" ] || fail "$wf doit partir de beta/** seulement"
  ! grep -qE '\btags(-ignore)?[[:space:]]*:' <<<"$yml" || fail "$wf : pas de déclencheur tags"
  ! grep -qE '\bsecrets[[:space:]]*[.:[]' <<<"$yml" || fail "$wf : aucun secret autorisé"
  perl -0e '$_ = <STDIN>; my @p = /\bpermissions\s*:/g;
    exit !(@p == 1 && /^permissions:[ \t]*\n[ \t]+contents: read[ \t]*\n(?![ \t]+\S)/m)' <<<"$yml" \
    || fail "$wf : permissions doit être seulement contents: read"
done

[ "${BETA-}" != 0 ] || [ "${BETA_GUARD_ALLOW_PROD_BUILD-}" = 1 ] || fail "BETA=0 dans l'environnement : build de production"

# GITHUB_REF_NAME in CI; a detached HEAD reads "HEAD" and fails.
branch=${GITHUB_REF_NAME:-$(git rev-parse --abbrev-ref HEAD)}
[[ "$branch" == beta/* ]] || fail "branche $branch : la bêta vit sur beta/**"

echo "beta-guard: OK ($BETA_ID, branche $branch)"
