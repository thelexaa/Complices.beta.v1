#!/usr/bin/env bash
# (Re)writes the beta identity over whatever values are there (production ones after a merge of main).
# Idempotent; touches only the identity lines. Run by beta-sync.sh.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

export ID=io.github.thelexaa.complices.beta NAME='Complices Beta'

perl -pi -e 's/^(\s*appId:\s*)\x27[^\x27]*\x27/$1\x27$ENV{ID}\x27/; s/^(\s*appName:\s*)\x27[^\x27]*\x27/$1\x27$ENV{NAME}\x27/' capacitor.config.ts
perl -pi -e 's/^(\s*applicationId\s+)"[^"]*"/$1"$ENV{ID}"/' android/app/build.gradle
perl -pi -e 's/(<string name="(?:app_name|title_activity_main)">)[^<]*/$1$ENV{NAME}/; s/(<string name="(?:package_name|custom_url_scheme)">)[^<]*/$1$ENV{ID}/' \
  android/app/src/main/res/values/strings.xml
perl -0pi -e 's{(<key>CFBundleDisplayName</key>\s*<string>)[^<]*}{$1$ENV{NAME}}' ios/App/App/Info.plist
# The beta's language list shares this file: taking main's version on a conflict drops it, so put it back.
perl -0pi -e 's{([ \t]*<key>CFBundleDisplayName</key>)}{\t<key>CFBundleLocalizations</key>\n\t<array>\n\t\t<string>fr</string>\n\t\t<string>en</string>\n\t\t<string>pt-PT</string>\n\t</array>\n$1} unless /<key>CFBundleLocalizations</' \
  ios/App/App/Info.plist
perl -pi -e 's/^(\s*PRODUCT_BUNDLE_IDENTIFIER = )[^;]*;/$1$ENV{ID};/' ios/App/App.xcodeproj/project.pbxproj
