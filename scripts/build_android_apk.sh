#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
APP_DIR="$ROOT/android-app/app/src/main"
OUT_APK="$ROOT/docs/packages/trex3-digivice-android-v3.apk"
BUILD_TMP="$(mktemp -d /tmp/dmc-android-XXXXXX)"
trap 'rm -rf "$BUILD_TMP"' EXIT

SDK="${ANDROID_HOME:-/opt/android-sdk}"
BT="$SDK/build-tools/35.0.0"
PLATFORM="$SDK/platforms/android-35/android.jar"

node "$ROOT/scripts/sync_android.mjs"
node -c "$APP_DIR/assets/web/shared_bundle.js"
node -c "$APP_DIR/assets/web/qr_lib.js"
node -c "$APP_DIR/assets/web/app.js"

mkdir -p "$BUILD_TMP/gen" "$BUILD_TMP/classes" "$BUILD_TMP/dex" "$ROOT/docs/packages"

echo "[1/6] aapt2 compile resources..."
"$BT/aapt2" compile --dir "$APP_DIR/res" -o "$BUILD_TMP/res.zip"

echo "[2/6] aapt2 link resources + assets + manifest..."
"$BT/aapt2" link \
  -I "$PLATFORM" \
  --manifest "$APP_DIR/AndroidManifest.xml" \
  -A "$APP_DIR/assets" \
  --java "$BUILD_TMP/gen" \
  --min-sdk-version 26 \
  --target-sdk-version 35 \
  --version-code 3 \
  --version-name "2.2.0" \
  -o "$BUILD_TMP/unaligned.apk" \
  "$BUILD_TMP/res.zip"

echo "[3/6] javac compile Java sources..."
javac \
  --release 11 \
  -encoding UTF-8 \
  -cp "$PLATFORM" \
  -d "$BUILD_TMP/classes" \
  $(find "$BUILD_TMP/gen" "$APP_DIR/java" -name "*.java")

echo "[4/6] d8 dex bytecode..."
"$BT/d8" \
  --lib "$PLATFORM" \
  --min-api 26 \
  --output "$BUILD_TMP/dex" \
  $(find "$BUILD_TMP/classes" -name "*.class")

echo "[5/6] package classes.dex + zipalign..."
cp "$BUILD_TMP/unaligned.apk" "$BUILD_TMP/with_dex.apk"
(cd "$BUILD_TMP/dex" && zip -q "$BUILD_TMP/with_dex.apk" classes.dex)
"$BT/zipalign" -f 4 "$BUILD_TMP/with_dex.apk" "$BUILD_TMP/aligned.apk"

echo "[6/6] sign debug APK with stable keystore..."
KS="$ROOT/android-app/debug.keystore"
if [ ! -f "$KS" ]; then
  keytool -genkeypair -v \
    -keystore "$KS" \
    -alias androiddebugkey \
    -keyalg RSA -keysize 2048 -validity 10000 \
    -storepass android -keypass android \
    -dname "CN=TRexDigivice,OU=DMC,O=Digivice,C=HK" >/dev/null 2>&1
fi
"$BT/apksigner" sign \
  --ks "$KS" \
  --ks-key-alias androiddebugkey \
  --ks-pass pass:android \
  --key-pass pass:android \
  --v1-signing-enabled true \
  --v2-signing-enabled true \
  --out "$OUT_APK" \
  "$BUILD_TMP/aligned.apk"

"$BT/apksigner" verify --print-certs "$OUT_APK" | head -n 5
ls -lh "$OUT_APK"
echo "APK_BUILD_OK: $OUT_APK"
