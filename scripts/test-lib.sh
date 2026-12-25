# Shared by test-beta-*.sh: a throwaway git repo holding a copy of this tree, on branch beta/test.
unset GITHUB_REF_NAME BETA BETA_GUARD_ALLOW_PROD_BUILD
export GIT_CONFIG_GLOBAL=/dev/null GIT_CONFIG_SYSTEM=/dev/null
export GIT_AUTHOR_NAME=test GIT_AUTHOR_EMAIL=test@example.invalid GIT_COMMITTER_NAME=test GIT_COMMITTER_EMAIL=test@example.invalid
SRC=$(git rev-parse --show-toplevel)
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

die() { echo "ÉCHEC : $*" >&2; exit 1; }

# Only the files the beta scripts read or rewrite.
copy_tree() {
  mkdir -p "$1"
  (cd "$SRC" && tar -cf - scripts .github capacitor.config.ts vite.config.ts README.md src/main.tsx src/build.ts src/native/index.ts src/i18n/index.ts package.json \
    android/app/build.gradle android/app/src/main/AndroidManifest.xml android/app/src/main/res/values/strings.xml \
    ios/App/App/Info.plist ios/App/App.xcodeproj/project.pbxproj) | tar -xf - -C "$1"
}
