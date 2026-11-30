#!/usr/bin/python3
"""Rebuild local WebP images and Vietnamese WOFF2 fonts, without network access.

Requires Pillow, fontTools and Brotli, as provided by the build workstation.
Original PNGs are preserved under design/originals/products, outside the web root.
Run from any directory: /usr/bin/python3 scripts/optimize-assets.py
"""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
PUBLIC_PRODUCTS = ROOT / "public/assets/products"
ORIGINAL_PRODUCTS = ROOT / "design/originals/products"
FONTS = ROOT / "public/assets/fonts"
SYSTEM_FONTS = Path("/usr/share/fonts/truetype/noto")
LICENSE = Path("/usr/share/doc/fonts-noto-core/copyright")
MODELS = ("ap2", "ap3", "ap4", "pro2")
STEMS = ("product", "motion", "lifestyle")
VIETNAMESE_SAMPLE = (
    "HOÀNG TRƯỜNG AUDIO Đđ ₫ ăĂ âÂ êÊ ôÔ ơƠ ưƯ "
    "àáảãạ ằắẳẵặ ầấẩẫậ èéẻẽẹ ềếểễệ ìíỉĩị "
    "òóỏõọ ồốổỗộ ờớởỡợ ùúủũụ ừứửữự ỳýỷỹỵ "
    "–—…“”‘’·×"
)


def checksum(path: Path) -> str:
    return hashlib.sha256(path.read_bytes()).hexdigest()


def source_for(model: str, stem: str) -> Path:
    archived = ORIGINAL_PRODUCTS / model / f"{stem}.png"
    public = PUBLIC_PRODUCTS / model / f"{stem}.png"
    if archived.exists():
        if public.exists() and checksum(archived) != checksum(public):
            raise ValueError(f"Conflicting archived and public originals: {model}/{stem}")
        return archived
    if public.exists():
        return public
    raise FileNotFoundError(f"No PNG original available: {model}/{stem}")


def encode_images() -> list[dict]:
    metrics = []
    originals = []
    for model in MODELS:
        destination = PUBLIC_PRODUCTS / model
        destination.mkdir(parents=True, exist_ok=True)
        for stem in STEMS:
            source = source_for(model, stem)
            originals.append((source, ORIGINAL_PRODUCTS / model / source.name))
            with Image.open(source) as image:
                image.load()
                if stem in ("product", "motion"):
                    if image.size != (1254, 1254) or image.mode != "RGBA":
                        raise ValueError(f"Unexpected transparent atlas geometry: {source}")
                    target = destination / f"{stem}.webp"
                    temporary = target.with_suffix(".webp.tmp")
                    # Lossless exact encoding also preserves RGB beneath alpha=0.
                    image.save(temporary, "WEBP", lossless=True, quality=100, method=6, exact=True)
                    with Image.open(temporary) as encoded:
                        encoded.load()
                        if encoded.mode != image.mode or encoded.size != image.size:
                            raise AssertionError(f"Atlas dimensions/mode changed: {target}")
                        if encoded.tobytes() != image.tobytes():
                            raise AssertionError(f"Atlas pixel data changed: {target}")
                    temporary.replace(target)
                    metrics.append({
                        "path": str(target.relative_to(ROOT)),
                        "original_bytes": source.stat().st_size,
                        "bytes": target.stat().st_size,
                        "size": image.size,
                        "mode": image.mode,
                        "rgba_pixels_identical": True,
                    })
                else:
                    if image.size != (1536, 1024) or image.mode != "RGB":
                        raise ValueError(f"Unexpected lifestyle source geometry: {source}")
                    for width in (640, 1024, 1536):
                        size = (width, round(image.height * width / image.width))
                        resized = image if size == image.size else image.resize(size, Image.Resampling.LANCZOS)
                        target = destination / f"lifestyle-{width}.webp"
                        temporary = target.with_suffix(".webp.tmp")
                        resized.save(temporary, "WEBP", quality=88, method=6)
                        with Image.open(temporary) as encoded:
                            if encoded.size != size or encoded.mode != "RGB":
                                raise AssertionError(f"Lifestyle dimensions/mode changed: {target}")
                        temporary.replace(target)
                        metrics.append({
                            "path": str(target.relative_to(ROOT)),
                            "original_bytes": source.stat().st_size,
                            "bytes": target.stat().st_size,
                            "size": size,
                            "mode": "RGB",
                        })
    # Archive only after every image has encoded and validated successfully.
    for source, target in originals:
        target.parent.mkdir(parents=True, exist_ok=True)
        if source != target:
            shutil.move(source, target)
        redundant_public = PUBLIC_PRODUCTS / target.parent.name / target.name
        if redundant_public.exists():
            if checksum(redundant_public) != checksum(target):
                raise ValueError(f"Refusing to remove mismatched original: {redundant_public}")
            redundant_public.unlink()
    return metrics


def encode_font(source_name: str, target_name: str, codepoints: set[int]) -> dict:
    source = SYSTEM_FONTS / source_name
    target = FONTS / target_name
    temporary = target.with_suffix(".woff2.tmp")
    font = TTFont(source, recalcTimestamp=False)
    available = set(font.getBestCmap())
    requested = codepoints & available
    options = subset.Options()
    options.flavor = "woff2"
    options.recalc_timestamp = False
    options.layout_features = ["*"]
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.name_legacy = True
    options.name_languages = ["*"]
    worker = subset.Subsetter(options=options)
    worker.populate(unicodes=requested)
    worker.subset(font)
    font.flavor = "woff2"
    font.save(temporary)
    encoded = TTFont(temporary)
    if not requested.issubset(encoded.getBestCmap()):
        raise AssertionError(f"Font lost requested supported characters: {target}")
    encoded.close()
    temporary.replace(target)
    return {
        "path": str(target.relative_to(ROOT)),
        "original_bytes": source.stat().st_size,
        "bytes": target.stat().st_size,
        "unicode_codepoints": len(encoded.getBestCmap()),
    }


def encode_fonts() -> list[dict]:
    FONTS.mkdir(parents=True, exist_ok=True)
    # Latin and Vietnamese (including decomposed accents), punctuation, currency.
    latin = set(range(0x20, 0x250))
    latin.update(range(0x300, 0x370))
    latin.update(range(0x1E00, 0x1F00))
    latin.update(range(0x2000, 0x2070))
    latin.update(range(0x20A0, 0x20D0))
    latin.update((0x2122, 0x2190, 0x2191, 0x2192, 0x2193, 0x2197))
    fonts = [
        encode_font("NotoSans-Regular.ttf", "noto-sans-vietnamese-regular.woff2", latin),
        encode_font("NotoSans-Bold.ttf", "noto-sans-vietnamese-bold.woff2", latin),
        encode_font("NotoSerif-Italic.ttf", "noto-serif-vietnamese-italic.woff2", latin),
        encode_font("NotoSansSymbols-Regular.ttf", "noto-symbols-music.woff2", {0x266A}),
        encode_font("NotoSansSymbols2-Regular.ttf", "noto-symbols-check.woff2", {0x2713}),
        encode_font("NotoSansMath-Regular.ttf", "noto-symbols-minus.woff2", {0x2212}),
    ]
    for filename in (
        "noto-sans-vietnamese-regular.woff2",
        "noto-sans-vietnamese-bold.woff2",
        "noto-serif-vietnamese-italic.woff2",
    ):
        cmap = TTFont(FONTS / filename).getBestCmap()
        missing = {ord(char) for char in VIETNAMESE_SAMPLE if ord(char) not in cmap}
        if missing:
            raise AssertionError(f"Missing Vietnamese/currency/punctuation in {filename}: {missing}")
    shutil.copyfile(LICENSE, FONTS / "NOTO-LICENSE.txt")
    return fonts


def main() -> None:
    images = encode_images()
    fonts = encode_fonts()
    originals = sum(path.stat().st_size for path in ORIGINAL_PRODUCTS.glob("*/*.png"))
    public_images = sum(item["bytes"] for item in images)
    print(json.dumps({
        "images": images,
        "fonts": fonts,
        "original_png_bytes": originals,
        "all_responsive_webp_bytes": public_images,
        "image_payload_reduction_percent": round(100 * (1 - public_images / originals), 2),
        "original_pngs_preserved": str(ORIGINAL_PRODUCTS.relative_to(ROOT)),
    }, indent=2))


if __name__ == "__main__":
    main()
