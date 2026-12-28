#!/usr/bin/env bash
# Modified by aiGentis - Gentis Global Services, 2026.
# Serves a signed dev build of main on the dev updater feed
# (desktop-dev-channel.yml), hosted on S3 + CloudFront at updates.colmenis.ai:
#   desktop/dev/latest.json                  the dev feed (X.Y.Z-dev.N)
#   desktop/dev/releases/<version>/...       its updater artifacts and .sig files
# Only dev builds reach this feed, and they never reach the stable or preview
# feeds (scripts/promote-updater-feed.sh refuses -dev versions). The artifacts
# are verified by scripts/preview-feed.mjs (dev key signatures bound to the
# version, embedded updater configuration) and written once; an existing
# object must be byte-identical. scripts/feed-version-guard.mjs refuses any
# version not newer than the one the feed serves. latest.json is replaced last,
# CloudFront is invalidated when FEED_DISTRIBUTION_ID is set, and the object is
# read back.
# Needs RUNNER_TEMP, COLMENIS_UPDATER_PUBLIC_KEY (the dev key), FEED_BUCKET,
# optionally FEED_DISTRIBUTION_ID, and AWS credentials for the dev role.
#
# Usage: publish-dev-feed.sh VERSION ASSET_DIR
set -euo pipefail

[[ "$#" -eq 2 ]] || { echo "usage: $0 VERSION ASSET_DIR" >&2; exit 1; }
VERSION="$1"
assets_dir="$2"
: "${COLMENIS_UPDATER_PUBLIC_KEY:?Set COLMENIS_UPDATER_PUBLIC_KEY}"
: "${FEED_BUCKET:?Set FEED_BUCKET}"
# Validate the version before using it in object keys and paths.
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+-dev\.[1-9][0-9]*$ ]] ||
  { echo "::error::$VERSION is not X.Y.Z-dev.N"; exit 1; }
host=https://updates.colmenis.ai
feed_key=desktop/dev/latest.json
release_prefix="desktop/dev/releases/$VERSION"
export COLMENIS_UPDATER_PUBLIC_KEY
export COLMENIS_UPDATER_ENDPOINT="$host/$feed_key"
export COLMENIS_UPDATER_ASSET_BASE_URL="$host/$release_prefix"

assets=(
  "Colmenis_${VERSION}_aarch64.app.tar.gz"
  "Colmenis_${VERSION}_x64.app.tar.gz"
  "Colmenis_${VERSION}_x64_unsigned.exe"
)
for asset in "${assets[@]}"; do
  [[ -s "$assets_dir/$asset" && -s "$assets_dir/$asset.sig" ]] ||
    { echo "::error::Missing $asset or its signature"; exit 1; }
done
# Manual-install disk images: downloads only, never referenced by latest.json.
downloads=(
  "Colmenis_${VERSION}_aarch64.dmg"
  "Colmenis_${VERSION}_x64.dmg"
)
for download in "${downloads[@]}"; do
  [[ -s "$assets_dir/$download" ]] || { echo "::error::Missing $download"; exit 1; }
done
work="$RUNNER_TEMP/dev-feed"
mkdir -p "$work/app" "$work/current" "$work/served"
# The Apple Silicon executable proves the build embeds this feed and key.
binary=$(node -p 'const c = require("./src-tauri/tauri.conf.json"); c.mainBinaryName ?? c.productName')
tar -xzf "$assets_dir/${assets[0]}" -C "$work/app"
executables=("$work"/app/*.app/Contents/MacOS/"$binary")
[[ "${#executables[@]}" -eq 1 && -s "${executables[0]}" ]] ||
  { echo "::error::The Apple Silicon archive has no $binary executable"; exit 1; }

current=''
if aws s3api get-object --bucket "$FEED_BUCKET" --key "$feed_key" "$work/current/latest.json" >/dev/null 2>"$work/current/error"; then
  current="$work/current/latest.json"
elif ! grep -q NoSuchKey "$work/current/error"; then
  cat "$work/current/error" >&2
  echo "::error::Could not read the current dev feed"
  exit 1
fi
node scripts/feed-version-guard.mjs "$VERSION" ${current:+"$current"}
node scripts/preview-feed.mjs generate "$VERSION" "$assets_dir" "$work/latest.json" "${executables[0]}" ${current:+"$current"}
node scripts/preview-feed.mjs verify "$VERSION" "$assets_dir" "$work/latest.json" "${executables[0]}" ${current:+"$current"}

# Release objects are write-once; a retry may find them, so require identical bytes.
for file in "${assets[@]}" "${assets[@]/%/.sig}" "${downloads[@]}"; do
  key="$release_prefix/$file"
  if ! aws s3api put-object --bucket "$FEED_BUCKET" --key "$key" --body "$assets_dir/$file" \
      --if-none-match '*' --cache-control 'public, max-age=31536000, immutable' >/dev/null 2>"$work/put-error"; then
    grep -q PreconditionFailed "$work/put-error" || { cat "$work/put-error" >&2; exit 1; }
    aws s3api get-object --bucket "$FEED_BUCKET" --key "$key" "$work/existing" >/dev/null
    cmp -s "$work/existing" "$assets_dir/$file" || { echo "::error::$key already exists with different content"; exit 1; }
  fi
done
# The manifest goes last, only after every object it references exists.
aws s3api put-object --bucket "$FEED_BUCKET" --key "$feed_key" --body "$work/latest.json" \
  --content-type application/json --cache-control 'no-cache' >/dev/null
if [[ -n "${FEED_DISTRIBUTION_ID:-}" ]]; then
  invalidation=$(aws cloudfront create-invalidation --distribution-id "$FEED_DISTRIBUTION_ID" \
    --paths "/$feed_key" --query Invalidation.Id --output text)
  aws cloudfront wait invalidation-completed --distribution-id "$FEED_DISTRIBUTION_ID" --id "$invalidation"
else
  echo "::warning::COLMENIS_FEED_DISTRIBUTION_ID is not set: no CloudFront invalidation"
fi
aws s3api get-object --bucket "$FEED_BUCKET" --key "$feed_key" "$work/served/latest.json" >/dev/null
cmp "$work/latest.json" "$work/served/latest.json"
echo "Serving $VERSION at $COLMENIS_UPDATER_ENDPOINT"
