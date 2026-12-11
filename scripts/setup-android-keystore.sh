#!/usr/bin/env bash
set -euo pipefail

KEYSTORE_PATH="${1:-$HOME/.android/kadi-release.keystore}"
KEY_ALIAS="${KEY_ALIAS:-kadi-pos}"
VALIDITY_DAYS=10000

mkdir -p "$(dirname "$KEYSTORE_PATH")"

if [ -f "$KEYSTORE_PATH" ]; then
  echo "Keystore already exists at: $KEYSTORE_PATH"
else
  echo "Generating permanent Kadi POS Android signing keystore at: $KEYSTORE_PATH"
  read -rsp "Enter keystore password (min 6 chars): " STORE_PASS
  echo ""
  read -rsp "Enter key password (press Enter to reuse keystore password): " KEY_PASS
  echo ""
  if [ -z "$KEY_PASS" ]; then
    KEY_PASS="$STORE_PASS"
  fi

  keytool -genkeypair -v \
    -keystore "$KEYSTORE_PATH" \
    -alias "$KEY_ALIAS" \
    -keyalg RSA \
    -keysize 2048 \
    -validity "$VALIDITY_DAYS" \
    -storepass "$STORE_PASS" \
    -keypass "$KEY_PASS" \
    -dname "CN=Kadi POS, O=Kadi POS, C=MA"

  chmod 600 "$KEYSTORE_PATH"
  echo ""
  echo "=== IMPORTANT ==="
  echo "Keep this keystore file backed up securely! Every future update requires this exact file."
  echo "Base64 for GitHub Secret ANDROID_KEYSTORE_BASE64:"
  base64 -w 0 "$KEYSTORE_PATH" 2>/dev/null || base64 "$KEYSTORE_PATH"
  echo ""
fi

echo ""
echo "Certificate SHA-256 fingerprint (check with keytool -list -v -keystore \"$KEYSTORE_PATH\"):"
keytool -list -v -keystore "$KEYSTORE_PATH" -alias "$KEY_ALIAS" | grep -E "Alias name:|SHA256:" || true
