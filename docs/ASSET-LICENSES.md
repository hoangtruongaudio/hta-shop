# Asset sources and local optimization

## Product imagery

The product and lifestyle images were included with this project. The WebP files
are deterministic re-encodings of those originals; their underlying provenance
and rights remain the same. No new generated imagery or external stock imagery
was added by this optimization.

All twelve original PNG files are preserved in
`design/originals/products/{ap2,ap3,ap4,pro2}/` for future editing. Public assets are:

- `public/assets/products/{model}/product.webp`: lossless, exact RGBA, 1254 × 1254.
- `public/assets/products/{model}/motion.webp`: lossless, exact RGBA, 1254 × 1254.
- `public/assets/products/{model}/lifestyle-640.webp`: RGB, 640 × 427.
- `public/assets/products/{model}/lifestyle-1024.webp`: RGB, 1024 × 683.
- `public/assets/products/{model}/lifestyle-1536.webp`: RGB, 1536 × 1024.

The transparent images retain every RGBA byte, including RGB below fully
transparent pixels, and do not change atlas bounds, layer positions, or scale.
Lifestyle images use WebP quality 88 and Lanczos resizing for the smaller sizes.

| Model | Original PNG bytes | All public WebP bytes, including every responsive size | Reduction |
| --- | ---: | ---: | ---: |
| AP2 | 2,945,402 | 745,508 | 74.69% |
| AP3 | 3,394,021 | 988,680 | 70.87% |
| AP4 | 3,190,761 | 882,236 | 72.35% |
| Pro 2 | 3,589,748 | 1,089,096 | 69.66% |
| Total | 13,119,932 | 3,705,520 | 71.76% |

## Self-hosted fonts

The fonts are WOFF2 subsets of the Debian `fonts-noto-core` installation:

| Public asset | Source in `/usr/share/fonts/truetype/noto/` | Coverage |
| --- | --- | --- |
| `public/assets/fonts/noto-sans-vietnamese-regular.woff2` | `NotoSans-Regular.ttf` | Latin, Vietnamese, combining accents, punctuation, currency |
| `public/assets/fonts/noto-sans-vietnamese-bold.woff2` | `NotoSans-Bold.ttf` | Latin, Vietnamese, combining accents, punctuation, currency |
| `public/assets/fonts/noto-serif-vietnamese-italic.woff2` | `NotoSerif-Italic.ttf` | Latin, Vietnamese, combining accents, punctuation, currency |
| `public/assets/fonts/noto-symbols-music.woff2` | `NotoSansSymbols-Regular.ttf` | U+266A, ♪ |
| `public/assets/fonts/noto-symbols-check.woff2` | `NotoSansSymbols2-Regular.ttf` | U+2713, ✓ |
| `public/assets/fonts/noto-symbols-minus.woff2` | `NotoSansMath-Regular.ttf` | U+2212, − |

Upstream project: <https://github.com/googlei18n/noto-fonts>.
Copyright 2010, 2012–2020 Google Inc.; 2015–2020 Google LLC.
Font Software license: SIL Open Font License 1.1.

The three Latin/Vietnamese WOFF2 files total 205,684 bytes, compared with
1,665,896 bytes for their source TTF files (87.65% smaller). The three symbol
subsets add 6,204 bytes. These metrics use Pillow 11.1.0/fontTools 4.57.0 from the
installed system Python; other encoder versions can produce different byte sizes
without changing the decoded atlas pixels.

The actual installed copyright and license file, copied byte for byte from
`/usr/share/doc/fonts-noto-core/copyright`, is distributed at
`public/assets/fonts/NOTO-LICENSE.txt`. It includes the font license and the Debian
packaging notices. The WOFF2 subsets retain font naming and license metadata.

The primary subsets include `Đ`, `đ`, `₫`, all Vietnamese precomposed vowels,
combining Vietnamese accents, en/em dashes, typographic quotation marks,
ellipsis, middle dot and multiplication sign. The three small symbol subsets
cover HTML glyphs absent from the primary Noto Sans source. Fullwidth plus
U+FF0B is absent from the installed source fonts; use ordinary plus U+002B in
the interface when a local, fully covered glyph is required.

## Rebuilding and validation

Run `/usr/bin/python3 scripts/optimize-assets.py`. It uses the already available Pillow,
fontTools and Brotli libraries and adds no application dependency or network
request. Source PNGs are read from the archived originals on subsequent runs.

The script checks the source and output dimensions/modes, exact transparent
atlas RGBA equality, Vietnamese/currency/punctuation glyph coverage, and the
requested subset character maps. It prints byte metrics for every generated
asset. Font timestamps are retained instead of recalculated for reproducibility.
