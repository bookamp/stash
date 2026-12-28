#!/usr/bin/env bash
set -euo pipefail

STASH_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PS5_REACT_DIR="${PS5_REACT_DIR:-$STASH_DIR/../overdrive-watcher/repo/ps5-react}"
TITLE_ID="PPSA99782"
DIST_DIR="$STASH_DIR/dist"
DOC_STAGE="${DOC_STAGE:-$HOME/Documents/ps5-14.42}"

mkdir -p "$DIST_DIR"

echo "[stash] Building Stash ($TITLE_ID) via overdrive-builder:ubuntu24..."
docker run --rm \
  -v "$PS5_REACT_DIR:/ps5-react" \
  -v "$STASH_DIR/app:/stash-app:ro" \
  overdrive-builder:ubuntu24 \
  bash -lc 'set -euo pipefail; cd /ps5-react; [ -d node_modules ] || npm ci; python3 tools/build_ps5.py --app-dir /stash-app --llvm /usr/lib/llvm-18/bin'

echo "[stash] Staging built app folder ($TITLE_ID)..."
rm -rf "$DIST_DIR/$TITLE_ID" "$DIST_DIR/PPSA99100"
cp -R "$PS5_REACT_DIR/dist/$TITLE_ID" "$DIST_DIR/$TITLE_ID"
cp "$PS5_REACT_DIR/dist/$TITLE_ID.zip" "$DIST_DIR/Stash-$TITLE_ID.zip"

echo "[stash] Pruning unused companion ELFs (keeping lapy.elf & pkg-installer.elf)..."
rm -f \
  "$DIST_DIR/$TITLE_ID/rar-extract.elf" \
  "$DIST_DIR/$TITLE_ID/pkg-helper.elf" \
  "$DIST_DIR/$TITLE_ID/browser-capture.elf" \
  "$DIST_DIR/$TITLE_ID/relauncher.elf"
du -sh "$DIST_DIR/$TITLE_ID"

echo "[stash] Packaging Stash.ffpfsc, Stash.exfat, and Stash.pkg..."
CONTENT_ID="UP9000-${TITLE_ID}_00-STASH00000000000"
rm -f "$DIST_DIR/Stash.ffpfsc" "$DIST_DIR/Stash.exfat" "$DIST_DIR/Stash.pkg" "$DIST_DIR/$CONTENT_ID.pkg"

docker run --rm --entrypoint /ps5upload-engine \
  -v "$DIST_DIR:/work" \
  ghcr.io/phantomptr/ps5upload-engine-webui:latest \
  convert "/work/$TITLE_ID" --to ffpfsc --out /work --name Stash --full-verify

docker run --rm --entrypoint /ps5upload-engine \
  -v "$DIST_DIR:/work" \
  ghcr.io/phantomptr/ps5upload-engine-webui:latest \
  convert "/work/$TITLE_ID" --to exfat --out /work --name Stash --full-verify

docker run --rm --entrypoint /ps5upload-engine \
  -v "$DIST_DIR:/work" \
  ghcr.io/phantomptr/ps5upload-engine-webui:latest \
  convert "/work/$TITLE_ID" --to pkg --out /work --level fast --full-verify

mv "$DIST_DIR/$CONTENT_ID.pkg" "$DIST_DIR/Stash.pkg"

if [ -d "$DOC_STAGE" ]; then
  rm -f "$DOC_STAGE/Stash.exfat"
  cp "$DIST_DIR/Stash.ffpfsc" "$DOC_STAGE/Stash.ffpfsc"
  echo "[stash] Copied to $DOC_STAGE/Stash.ffpfsc (visible in ps5upload /documents-ps5-14.42)"
fi

ls -lh "$DIST_DIR/Stash.ffpfsc" "$DIST_DIR/Stash.exfat" "$DIST_DIR/Stash.pkg" "$DIST_DIR/Stash-$TITLE_ID.zip"
