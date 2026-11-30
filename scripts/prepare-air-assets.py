"""Slice the supplied transparent photos into the existing 2x2 motion atlas.

Run with Pillow installed: python scripts/prepare-air-assets.py
The submitted PNGs remain untouched for future edits. No generated parts are used.
"""
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PARTS = {
    "ap3": [(210, 537, 1040, 1245), (245, 0, 615, 534), (645, 0, 1010, 533)],
    "ap2": [(316, 110, 988, 1009), (22, 243, 320, 964), (990, 244, 1288, 964)],
    "ap4": [(29, 170, 791, 945), (802, 258, 1150, 865), (1158, 257, 1516, 863)],
}

for model, boxes in PARTS.items():
    originals = ROOT / "design/originals/products" / model
    source = Image.open(originals / "submitted.png").convert("RGBA")
    product = Image.new("RGBA", (1254, 1254))
    fitted = ImageOps.contain(source, product.size, Image.Resampling.LANCZOS)
    product.paste(fitted, ((1254 - fitted.width) // 2, (1254 - fitted.height) // 2))
    atlas = Image.new("RGBA", (1254, 1254))
    for box, (x, y) in zip(boxes, [(0, 0), (627, 0), (0, 627)]):
        part = ImageOps.contain(source.crop(box), (577, 577), Image.Resampling.LANCZOS)
        atlas.paste(part, (x + (627 - part.width) // 2, y + (627 - part.height) // 2))
    for name, image in [("product", product), ("motion", atlas)]:
        image.save(originals / f"{name}.png")
        image.save(ROOT / f"public/assets/products/{model}/{name}-air.webp",
                   "WEBP", lossless=True, quality=100, method=6, exact=True)
    print(f"Prepared {model}: original photo and independent case/earbud atlas")
