#!/usr/bin/env bash
# beta-sync.sh must keep every change of main, keep the beta identity, and commit nothing when in doubt.
set -euo pipefail
. "$(dirname "$0")/test-lib.sh"

# tsc and vitest are replaced by a stub: only the git behaviour is under test.
mkdir "$TMP/bin"
printf '#!/bin/sh\nexit ${NPX_STATUS:-0}\n' >"$TMP/bin/npx"
chmod +x "$TMP/bin/npx"
export PATH="$TMP/bin:$PATH"

GRADLE=android/app/build.gradle PLIST=ios/App/App/Info.plist ID=io.github.thelexaa.complices
copy_tree "$TMP/r"
cd "$TMP/r"
git init -q -b main
# main = this tree with the production identity, no language list, a production workflow.
perl -pi -e "s/\\Q$ID.beta\\E/$ID/g; s/Complices Beta/Complices/g" \
  capacitor.config.ts $GRADLE android/app/src/main/res/values/strings.xml $PLIST ios/App/App.xcodeproj/project.pbxproj
perl -0pi -e 's{\s*<key>CFBundleLocalizations</key>\s*<array>.*?</array>}{}s' $PLIST
mv .github/workflows/beta-android.yml "$TMP/beta-android.yml"
mkdir -p .github/workflows && echo 'name: prod' >.github/workflows/android.yml
git add -A && git commit -qm main
git checkout -qb beta/test
bash scripts/beta-identity.sh
git rm -q .github/workflows/android.yml
mkdir -p .github/workflows && cp "$TMP/beta-android.yml" .github/workflows/
git add -A && git commit -qm beta
cp $PLIST "$TMP/plist.beta"
bash scripts/beta-identity.sh && git diff --quiet || die "beta-identity.sh n'est pas idempotent"

# D1: main changes a line next to applicationId (conflict) and another one far from it.
git checkout -q main
perl -pi -e 's/^(\s*minSdkVersion).*/$1 26/; s/^(\s*)(implementation fileTree.*)/$1$2\n$1implementation "second-fix:1.0"/' $GRADLE
perl -0pi -e 's{(CFBundleDisplayName</key>\s*<string>Complices</string>\s*<key>)CFBundleExecutable}{$1NewKeyFromMain</key>\n\t<true/>\n\t<key>CFBundleExecutable}' $PLIST
echo 'name: prod v2' >.github/workflows/android.yml
echo 'on: push' >.github/workflows/release.yml
git add -A && git commit -qm "main: fixes"
git remote add origin .
git checkout -q beta/test
start=$(git rev-parse HEAD)

# Failing checks: merge left uncommitted.
! NPX_STATUS=1 bash scripts/beta-sync.sh >"$TMP/out" 2>&1 || die "contrôles en échec acceptés"
[ "$(git rev-parse HEAD)" = "$start" ] && git rev-parse -q --verify MERGE_HEAD >/dev/null || die "la fusion ne devait pas être commitée"
git merge --abort

bash scripts/beta-sync.sh >"$TMP/out" 2>&1 || { cat "$TMP/out"; die "synchro refusée"; }
[ "$(git rev-parse HEAD^2)" = "$(git rev-parse main)" ] || die "pas de commit de fusion"
grep -q 'minSdkVersion 26' $GRADLE && grep -q 'second-fix' $GRADLE || die "changement de main perdu (build.gradle)"
grep -q NewKeyFromMain $PLIST || die "changement de main perdu (Info.plist)"
grep -q CFBundleLocalizations $PLIST || die "langues iOS de la bêta perdues"
[ "$(ls .github/workflows)" = beta-android.yml ] || die "workflows : $(ls .github/workflows)"
bash scripts/beta-guard.sh >/dev/null || die "identité bêta perdue"

# Any other conflict stops, without commit or auto-resolution.
git checkout -q main && echo main >README.md && git commit -qam readme-main
git checkout -q beta/test && echo beta >README.md && git commit -qam readme-beta
start=$(git rev-parse HEAD)
! bash scripts/beta-sync.sh >"$TMP/out" 2>&1 || die "conflit inconnu résolu tout seul"
[ "$(git rev-parse HEAD)" = "$start" ] && [ "$(git diff --name-only --diff-filter=U)" = README.md ] || die "conflit README mal laissé"
grep -q 'ARRÊT' "$TMP/out" || die "message d'arrêt absent"
echo "test-beta-sync: OK"
