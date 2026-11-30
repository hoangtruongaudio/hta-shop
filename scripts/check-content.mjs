import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const root = fileURLToPath(new URL('../public/', import.meta.url));
const products = JSON.parse(readFileSync(path.join(root, 'data/products.json')));
const store = JSON.parse(readFileSync(path.join(root, 'data/store.json')));
const ids = new Set();
function asset(src) { assert(src && existsSync(path.join(root, src)), `Thiếu ảnh: ${src}`); }
for (const p of products) {
  assert(!ids.has(p.id), `Trùng mã: ${p.id}`); ids.add(p.id);
  assert(p.name && Number.isInteger(p.price) && p.price > 0, `Kiểm tra tên/giá ${p.id}`);
  asset(p.media.product); asset(p.media.lifestyle); asset(p.motion.atlas);
  p.media.gallery.forEach((item) => { asset(item.src); assert(item.alt); });
  assert(p.details.headline.length && p.details.faqs.length && p.specs.length && p.features.length);
}
assert(store.phone && store.email && typeof store.demoPricing === 'boolean');
const html = readFileSync(new URL('../templates/storefront.html',import.meta.url), 'utf8');
for (const match of html.matchAll(/(?:src|href)="\/?((?:js|css|assets)\/[^"?]+)(?:\?[^" ]*)?"/g)) asset(match[1]);
const pageIds = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
assert.equal(new Set(pageIds).size, pageIds.length, 'Trùng id trong HTML');
function scan(directory) {
  for (const item of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, item.name);
    if (item.isDirectory()) scan(file);
    else if (/\.(?:js|json|html|css)$/.test(item.name)) assert(!/\b\d{6,}:[A-Za-z0-9_-]{30,}\b/.test(readFileSync(file, 'utf8')), `Phát hiện chuỗi giống Bot Token trong ${file}`);
  }
}
scan(root);
console.log(`Đã kiểm tra ${products.length} sản phẩm, đường dẫn ảnh, tên/giá, id HTML và tài nguyên công khai.`);
