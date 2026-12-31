#!/bin/sh
# Builds the Android app. PERSONAL_QUESTIONS may name a question file to put into this copy
# of the app; such a copy is for its owner only and must not be published.
set -e
cd "$(dirname "$0")"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
ASSETS=app/src/main/assets
rm -rf "$ASSETS"
mkdir -p "$ASSETS"
(cd .. && VITE_ENABLE_TSC_REVIEW_VISUAL_ASSETS=true npx vite build --outDir "android/$ASSETS/web" --emptyOutDir)
rm -f "$ASSETS/web/sw.js"
if [ -n "$PERSONAL_QUESTIONS" ]; then cp "$PERSONAL_QUESTIONS" "$ASSETS/personal.json"; fi
./gradlew --quiet testDebugUnitTest assembleRelease
ls -lh app/build/outputs/apk/release/app-release.apk
