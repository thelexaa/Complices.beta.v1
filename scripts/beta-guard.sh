#!/usr/bin/env bash
# Checks that this tree is the beta and cannot be mistaken for the store app.
# Run by beta-sync.sh, by the beta CI and by `npm run beta:guard`. Exit 1 on the first problem.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

fail() { echo "beta-guard: $*" >&2; exit 1; }
has() { grep -qF -- "$2" "$1" || fail "$1 ne contient pas : $2"; }

BETA_ID=io.github.thelexaa.complices.beta

has capacitor.config.ts "appId: '$BETA_ID'"
has capacitor.config.ts "appName: 'Complices Beta'"
has android/app/build.gradle "applicationId \"$BETA_ID\""
has android/app/src/main/res/values/strings.xml "<string name=\"app_name\">Complices Beta</string>"
has android/app/src/main/res/values/strings.xml "<string name=\"package_name\">$BETA_ID</string>"
has ios/App/App/Info.plist "<string>Complices Beta</string>"
[ "$(grep -c "PRODUCT_BUNDLE_IDENTIFIER = $BETA_ID;" ios/App/App.xcodeproj/project.pbxproj)" = 2 ] \
  || fail "project.pbxproj : les deux PRODUCT_BUNDLE_IDENTIFIER doivent valoir $BETA_ID"
has vite.config.ts "__BETA__: JSON.stringify(process.env.BETA !== '0')"

# The production workflows must not exist here: they would sign, publish or deploy from beta/**.
for wf in android.yml ios.yml pages.yml; do
  [ ! -e ".github/workflows/$wf" ] || fail ".github/workflows/$wf ne doit pas exister sur la bêta"
done
grep -q "branches: \['beta/\*\*'\]" .github/workflows/beta-android.yml || fail "beta-android.yml doit partir de beta/** seulement"

# Never on a production branch.
branch=$(git rev-parse --abbrev-ref HEAD)
if [ "${GITHUB_REF_NAME:-$branch}" = main ] || [[ "${GITHUB_REF_NAME:-$branch}" == claude/* ]]; then
  fail "branche de production ($branch) : la bêta vit sur beta/**"
fi

echo "beta-guard: OK ($BETA_ID, branche ${GITHUB_REF_NAME:-$branch})"
