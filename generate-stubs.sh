#!/usr/bin/env bash
set -euo pipefail

STASH_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PS5_REACT_DIR="${PS5_REACT_DIR:-$STASH_DIR/../overdrive-watcher/repo/ps5-react}"
STUB_APP="$STASH_DIR/stub-template"
WORK_DIR="$STASH_DIR/.stub-work"
OUT_DIR="${OUT_DIR:-$HOME/Downloads/ps5-stubs}"

cleanup() {
  rm -rf "$WORK_DIR"
}
trap cleanup EXIT

rm -rf "$WORK_DIR"
mkdir -p "$WORK_DIR/base" "$WORK_DIR/stages" "$OUT_DIR"

echo "[stubs] 1/3 Building minimal base PS5 stub ELF via overdrive-builder:ubuntu24..."
docker run --rm \
  -v "$PS5_REACT_DIR:/ps5-react" \
  -v "$STUB_APP:/stub-app:ro" \
  overdrive-builder:ubuntu24 \
  bash -lc 'set -euo pipefail; cd /ps5-react; [ -d node_modules ] || npm ci; python3 tools/build_ps5.py --app-dir /stub-app --llvm /usr/lib/llvm-18/bin'

cp -R "$PS5_REACT_DIR/dist/PPSA99801/"* "$WORK_DIR/base/"
rm -rf \
  "$WORK_DIR/base/rar-extract.elf" \
  "$WORK_DIR/base/pkg-helper.elf" \
  "$WORK_DIR/base/browser-capture.elf" \
  "$WORK_DIR/base/relauncher.elf" \
  "$WORK_DIR/base/pkg-installer.elf" \
  "$WORK_DIR/base/lapy.elf" \
  "$WORK_DIR/base/lapy-manifest.json" \
  "$WORK_DIR/base/certs"

echo "[stubs] 2/3 Staging 20 custom param.json + colorful icon0.png folders..."
docker run --rm \
  -v "$WORK_DIR:/work" \
  overdrive-builder:ubuntu24 \
  python3 -c '
import json, math, os, shutil
from PIL import Image, ImageDraw, ImageFont

PALETTES = [
    ((14, 116, 144), (2, 28, 46), (56, 189, 248)),    # Cyan Glacier
    ((37, 99, 235), (15, 23, 66), (96, 165, 250)),    # Cobalt
    ((16, 185, 129), (6, 46, 34), (110, 231, 183)),   # Emerald
    ((139, 92, 246), (34, 16, 68), (196, 181, 253)),  # Violet
    ((244, 63, 94), (62, 12, 28), (253, 164, 175)),   # Rose Crimson
    ((245, 158, 11), (62, 34, 6), (252, 211, 77)),    # Amber Gold
    ((20, 184, 166), (8, 48, 46), (94, 234, 212)),    # Teal
    ((217, 70, 239), (58, 14, 68), (240, 171, 252)),  # Magenta
    ((234, 88, 12), (64, 20, 8), (253, 186, 116)),    # Tangerine
    ((99, 102, 241), (22, 24, 70), (165, 180, 252)),  # Indigo
    ((132, 204, 22), (28, 52, 8), (190, 242, 100)),   # Lime
    ((6, 182, 212), (8, 42, 58), (103, 232, 249)),    # Aqua
    ((236, 72, 153), (62, 14, 42), (249, 168, 212)),  # Pink
    ((59, 130, 246), (12, 34, 72), (147, 197, 253)),  # Azure
    ((168, 85, 247), (44, 16, 72), (216, 180, 254)),  # Purple
    ((34, 197, 94), (10, 48, 24), (134, 239, 172)),   # Mint Green
    ((239, 68, 68), (64, 12, 16), (252, 165, 165)),   # Ruby Red
    ((14, 165, 233), (7, 36, 62), (125, 211, 252)),   # Sky Blue
    ((234, 179, 8), (56, 40, 6), (253, 224, 71)),     # Sun Gold
    ((100, 116, 139), (15, 23, 42), (203, 213, 225)), # Slate Steel
]

FORMATS = (
    [("ffpfsc", "FFPFSC")] * 4
    + [("ffpkg", "FFPKG")] * 4
    + [("ffpfs", "FFPFS")] * 4
    + [("exfat", "EXFAT")] * 4
    + [("pkg", "PKG")] * 4
)

base_dir = "/work/base"
base_param = json.load(open(f"{base_dir}/sce_sys/param.json"))
font_path = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
if not os.path.exists(font_path):
    font_path = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
f_big = ImageFont.truetype(font_path, 128) if os.path.exists(font_path) else ImageFont.load_default()
f_sub = ImageFont.truetype(font_path, 42) if os.path.exists(font_path) else ImageFont.load_default()
f_tag = ImageFont.truetype(font_path, 26) if os.path.exists(font_path) else ImageFont.load_default()

for idx in range(1, 21):
    tid = f"PPSA998{idx:02d}"
    cid = f"UP9000-{tid}_00-STASHSTUB00000{idx:02d}"
    title = f"Game {idx}"
    fmt, fmt_label = FORMATS[idx - 1]
    stage = f"/work/stages/{tid}"
    shutil.copytree(base_dir, stage)

    p = json.loads(json.dumps(base_param))
    p["titleId"] = tid
    p["conceptId"] = f"998{idx:02d}"
    p["contentId"] = cid
    p["localizedParameters"]["en-US"]["titleName"] = title
    with open(f"{stage}/sce_sys/param.json", "w") as f:
        json.dump(p, f, indent=2)
        f.write("\n")

    c_hi, c_lo, c_accent = PALETTES[idx - 1]
    img = Image.new("RGB", (512, 512), c_lo)
    px = img.load()
    for y in range(512):
        yn = y / 511.0
        for x in range(512):
            xn = x / 511.0
            d = math.hypot(xn - 0.5, yn - 0.42)
            glow = max(0.0, 1.0 - d * 1.45) ** 1.6
            diag = (1.0 - xn * 0.45 - yn * 0.35) * 0.35
            t = min(1.0, max(0.0, glow * 0.85 + diag))
            px[x, y] = (
                int(c_lo[0] + (c_hi[0] - c_lo[0]) * t),
                int(c_lo[1] + (c_hi[1] - c_lo[1]) * t),
                int(c_lo[2] + (c_hi[2] - c_lo[2]) * t),
            )
    draw = ImageDraw.Draw(img)
    draw.ellipse((46, 46, 466, 466), outline=c_accent, width=6)
    draw.ellipse((74, 74, 438, 438), outline=(255, 255, 255), width=2)

    badge = f"G{idx}"
    bbox = draw.textbbox((0, 0), badge, font=f_big)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    draw.text(((512 - tw) / 2 - bbox[0], 150 - bbox[1]), badge, font=f_big, fill=(248, 250, 252))

    tb = draw.textbbox((0, 0), title.upper(), font=f_sub)
    draw.text(((512 - (tb[2] - tb[0])) / 2 - tb[0], 312 - tb[1]), title.upper(), font=f_sub, fill=c_accent)

    fb = draw.textbbox((0, 0), fmt_label, font=f_tag)
    draw.text(((512 - (fb[2] - fb[0])) / 2 - fb[0], 372 - fb[1]), fmt_label, font=f_tag, fill=(226, 232, 240))

    img.save(f"{stage}/sce_sys/icon0.png", "PNG")
print("Staged 20 custom stub directories.")
'

rm -f "$OUT_DIR"/PPSA998* "$OUT_DIR"/UP9000-PPSA998*

echo "[stubs] 3/3 Packaging 20 mixed-format packages via ps5upload-engine..."
for idx in $(seq 1 20); do
  tid=$(printf "PPSA998%02d" "$idx")
  if [ "$idx" -le 4 ]; then
    fmt="ffpfsc"
    extra=()
  elif [ "$idx" -le 8 ]; then
    fmt="ffpkg"
    extra=()
  elif [ "$idx" -le 12 ]; then
    fmt="ffpfs"
    extra=()
  elif [ "$idx" -le 16 ]; then
    fmt="exfat"
    extra=()
  else
    fmt="pkg"
    extra=(--level fast)
  fi
  echo "  -> Game $idx ($tid, .$fmt)"
  docker run --rm --entrypoint /ps5upload-engine \
    -v "$WORK_DIR:/work" \
    -v "$OUT_DIR:/out" \
    ghcr.io/phantomptr/ps5upload-engine-webui:latest \
    convert "/work/stages/$tid" --to "$fmt" --out /out --name "${tid}-app0" "${extra[@]}" >/dev/null
done

ls -lh "$OUT_DIR"
