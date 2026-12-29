#!/usr/bin/env python3
"""
Reproducible SIL OFL 1.1 font subsetter for One Calendar.

Downloads static NotoSansDevanagari-Regular.ttf and NotoSansSC-Regular.ttf
from official Google Noto / Google Fonts repositories into a temporary directory,
extracts all Devanagari and Simplified Hanzi codepoints referenced by
src/data/labels.ts and (if present) src/engine/festivals.ts, adds baseline
calendar/numeral blocks, and writes compact TTF subsets to assets/fonts/.

Requires: pip install fonttools brotli
"""

from __future__ import annotations

import pathlib
import re
import sys
import tempfile
import urllib.request

from fontTools.subset import Options, Subsetter, load_font, save_font
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
LABELS_TS = REPO_ROOT / "src" / "data" / "labels.ts"
FESTIVALS_TS = REPO_ROOT / "src" / "engine" / "festivals.ts"
OUT_DIR = REPO_ROOT / "assets" / "fonts"

DEVANAGARI_URLS = [
    "https://github.com/googlefonts/noto-fonts/raw/main/hinted/ttf/NotoSansDevanagari/NotoSansDevanagari-Regular.ttf",
]

SC_URLS = [
    "https://github.com/google/fonts/raw/main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf",
    "https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosanssc/NotoSansSC%5Bwght%5D.ttf",
    "https://github.com/notofonts/noto-cjk/raw/main/Sans/SubsetOTF/SC/NotoSansSC-Regular.otf",
]

# Core Chinese calendar numerals, festival Hanzi, and UI terms so festivals.ts
# and calendar headers never produce missing glyphs even across milestones.
CORE_SC_CHARS = (
    "一二三四五六七八九十百千万"
    "正二三四五六七八九十冬腊闰月初廿卅年大小"
    "春节除夕元宵清明端午七夕中元中秋重阳腊八冬至"
    "农历公历新历节气生肖干支"
    "甲乙丙丁戊己庚辛壬癸"
    "子丑寅卯辰巳午未申酉戌亥"
    "鼠牛虎兔龙蛇马羊猴鸡狗猪"
    "立春雨水惊蛰春分清明谷雨立夏小满芒种夏至小暑大暑"
    "立秋处暑白露秋分寒露霜降立冬小雪大雪冬至小寒大寒"
    "夕阳节庆诞辰日"
    "：，。、（）「」"
)


def download_first(urls: list[str], dest: pathlib.Path) -> pathlib.Path:
    last_err: Exception | None = None
    for url in urls:
        try:
            print(f"Downloading {url} ...")
            req = urllib.request.Request(
                url, headers={"User-Agent": "one-calendar-font-subsetter/1.0"}
            )
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = resp.read()
            if len(data) < 10_000:
                raise RuntimeError(f"Downloaded file unexpectedly small ({len(data)} B)")
            dest.write_bytes(data)
            print(f"  -> saved {len(data):,} bytes to {dest.name}")
            return dest
        except Exception as exc:  # noqa: BLE001
            print(f"  -> failed ({exc})")
            last_err = exc
    raise RuntimeError(f"All download URLs failed: {last_err}")


def extract_codepoints_from_sources() -> tuple[set[int], set[int]]:
    devanagari_cps: set[int] = set(range(0x0900, 0x0980))
    # Common punctuation & ZWJ/ZWNJ used in Devanagari rendering
    devanagari_cps.update([0x0020, 0x002D, 0x002F, 0x003A, 0x200C, 0x200D, 0x2013, 0x2014])

    hanzi_cps: set[int] = {ord(ch) for ch in CORE_SC_CHARS}
    hanzi_cps.update([0x0020, 0x002D, 0x002F, 0x003A])

    for path in (LABELS_TS, FESTIVALS_TS):
        if not path.exists():
            continue
        text = path.read_text(encoding="utf-8")
        for ch in text:
            cp = ord(ch)
            if 0x0900 <= cp <= 0x097F:
                devanagari_cps.add(cp)
            elif (
                0x4E00 <= cp <= 0x9FFF
                or 0x3400 <= cp <= 0x4DBF
                or 0x3000 <= cp <= 0x303F
                or 0xFF00 <= cp <= 0xFFEF
            ):
                hanzi_cps.add(cp)

    # Include ASCII digits and basic separators for mixed calendar strings
    for cp in list(range(0x0030, 0x003A)) + [0x0020, 0x002D, 0x002F, 0x003A]:
        devanagari_cps.add(cp)
        hanzi_cps.add(cp)

    return devanagari_cps, hanzi_cps


def subset_ttf(
    src_font: pathlib.Path,
    out_font: pathlib.Path,
    unicodes: set[int],
    layout_features: list[str],
) -> int:
    options = Options()
    options.layout_features = layout_features
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.hinting = False
    options.desubroutinize = True

    raw_tt = TTFont(str(src_font))
    src_to_load = src_font
    if "fvar" in raw_tt:
        print(f"Instantiating variable font {src_font.name} at wght=400 ...")
        static_tt = instantiateVariableFont(raw_tt, {"wght": 400})
        static_path = src_font.with_name(f"static_{src_font.name}")
        static_tt.save(str(static_path))
        static_tt.close()
        src_to_load = static_path
    raw_tt.close()

    font = load_font(str(src_to_load), options)
    try:
        subsetter = Subsetter(options=options)
        subsetter.populate(unicodes=sorted(unicodes))
        subsetter.subset(font)
        out_font.parent.mkdir(parents=True, exist_ok=True)
        save_font(font, str(out_font), options)
    finally:
        font.close()
    size = out_font.stat().st_size
    print(f"Wrote {out_font.relative_to(REPO_ROOT)} ({size:,} bytes, {len(unicodes)} requested codepoints)")
    return size


def main() -> int:
    dev_cps, sc_cps = extract_codepoints_from_sources()
    print(f"Codepoints: Devanagari={len(dev_cps)}, Simplified Chinese={len(sc_cps)}")

    with tempfile.TemporaryDirectory(
        prefix="one_calendar_fonts_", ignore_cleanup_errors=True
    ) as tmp_dir:
        tmp = pathlib.Path(tmp_dir)
        dev_src = download_first(DEVANAGARI_URLS, tmp / "NotoSansDevanagari-Regular.ttf")
        sc_src = download_first(SC_URLS, tmp / "NotoSansSC-Regular.ttf")

        dev_size = subset_ttf(
            dev_src,
            OUT_DIR / "NotoSansDevanagari-Subset.ttf",
            dev_cps,
            ["*"],
        )
        sc_size = subset_ttf(
            sc_src,
            OUT_DIR / "NotoSansSC-Subset.ttf",
            sc_cps,
            ["ccmp", "locl"],
        )

    total = dev_size + sc_size
    print(f"Total subset font footprint: {total:,} bytes ({total / 1024:.1f} KB)")
    if total >= 220 * 1024:
        print("WARNING: Combined font size exceeds 220 KB target!", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
