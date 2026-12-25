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
# A line that only the beta has, in an identity file (audit sec D1).
perl -pi -e "s/^(\\s*webDir:.*)/\$1\\n  includePlugins: [], \\/\\/ BETA-ONLY/" capacitor.config.ts
git add -A && git commit -qm beta
cp $PLIST "$TMP/plist.beta"
bash scripts/beta-identity.sh && git diff --quiet || die "beta-identity.sh n'est pas idempotent"

# D1: main changes a line next to applicationId (conflict) and another one far from it.
git checkout -q main
perl -pi -e 's/^(\s*minSdkVersion).*/$1 26/; s/^(\s*)(implementation fileTree.*)/$1$2\n$1implementation "second-fix:1.0"/' $GRADLE
perl -0pi -e 's{(CFBundleDisplayName</key>\s*<string>Complices</string>\s*<key>)CFBundleExecutable}{$1NewKeyFromMain</key>\n\t<true/>\n\t<key>CFBundleExecutable}' $PLIST
echo 'name: prod v2' >.github/workflows/android.yml
echo 'on: push' >.github/workflows/release.yml
echo 'on: push' >.github/workflows/déploiement.yml
printf 'on: schedule\n' >.github/workflows/beta-release.yml
perl -pi -e 's{^(\s*)(appName:.*)}{$1// comment from main\n$1$2}' capacitor.config.ts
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
grep -q BETA-ONLY capacitor.config.ts || die "ligne propre à la bêta perdue (capacitor.config.ts)"
grep -q 'comment from main' capacitor.config.ts || die "changement de main perdu (capacitor.config.ts)"
grep -q 'beta-release.yml' "$TMP/out" || die "beta-*.yml venu de main non signalé"
[ "$(ls .github/workflows)" = beta-android.yml ] || die "workflows : $(ls .github/workflows)"
bash scripts/beta-guard.sh >/dev/null || die "identité bêta perdue"

# restart MAIN BETA: put both branches back for another scenario.
restart() { git merge --abort 2>/dev/null || true; git checkout -qf main && git reset -q --hard "$1" && git checkout -q beta/test && git reset -q --hard "$2"; }
# sync_main PERL FILE: commits an edit of FILE on main, then comes back to the beta.
sync_main() { git checkout -q main && perl -0pi -e "$1" "$2" && git commit -qam scenario && git checkout -q beta/test; }
langs() { perl -0ne 'print join(",", /<key>CFBundleLocalizations<\/key>\s*<array>(.*?)<\/array>/s ? $1 =~ /<string>([^<]*)/g : ())' $PLIST; }
good_main=$(git rev-parse main) good_beta=$(git rev-parse HEAD)

# Main adds its own language list, at the same place as the beta's or elsewhere. The beta starts again
# from its first commit, so that the merge base has no list.
for where in CFBundleDisplayName CFBundleExecutable; do
  restart "$good_main" "$start"
  sync_main "s{([ \\t]*<key>$where</key>)}{\\t<key>CFBundleLocalizations</key>\\n\\t<array>\\n\\t\\t<string>fr</string>\\n\\t</array>\\n\$1}" $PLIST
  if bash scripts/beta-sync.sh >"$TMP/out" 2>&1; then
    [ "$(langs)" = fr,en,pt-PT ] && [ "$(grep -c '<key>CFBundleLocalizations' $PLIST)" = 1 ] || die "liste de main ($where) : langues $(langs)"
  else
    [ "$(git rev-parse HEAD)" = "$start" ] && grep -q 'ARRÊT' "$TMP/out" || { cat "$TMP/out"; die "liste de main ($where) : arrêt incorrect"; }
  fi
done

# A real conflict in an identity file stops, unmerged, without losing either side.
restart "$good_main" "$good_beta"
sync_main "s/webDir:.*/webDir: 'main-dist',/" capacitor.config.ts
perl -pi -e "s/webDir:.*/webDir: 'beta-dist',/" capacitor.config.ts && git commit -qam beta-webdir
start=$(git rev-parse HEAD)
! bash scripts/beta-sync.sh >"$TMP/out" 2>&1 || die "conflit d'identité résolu tout seul"
[ "$(git rev-parse HEAD)" = "$start" ] && [ "$(git diff --name-only --diff-filter=U)" = capacitor.config.ts ] || { cat "$TMP/out"; die "conflit capacitor.config.ts mal laissé"; }
grep -q main-dist capacitor.config.ts && grep -q beta-dist capacitor.config.ts || die "un côté du conflit a disparu"
restart "$good_main" "$good_beta"

# Any other conflict stops, without commit or auto-resolution.
git checkout -q main && echo main >README.md && git commit -qam readme-main
git checkout -q beta/test && echo beta >README.md && git commit -qam readme-beta
start=$(git rev-parse HEAD)
! bash scripts/beta-sync.sh >"$TMP/out" 2>&1 || die "conflit inconnu résolu tout seul"
[ "$(git rev-parse HEAD)" = "$start" ] && [ "$(git diff --name-only --diff-filter=U)" = README.md ] || die "conflit README mal laissé"
grep -q 'ARRÊT' "$TMP/out" || die "message d'arrêt absent"
echo "test-beta-sync: OK"
