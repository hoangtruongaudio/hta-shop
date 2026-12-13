import { getCatalog, setting } from './settings.mjs';

const mediaPath = /^\/media\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const storyId = /^(?:ap3-[a-z-]+|feature-[a-z-]+|product-(?:mic|popup)|custom-[a-f0-9-]{36})$/;

function checkedText(value, limit, required = true) {
  if (typeof value !== 'string' || value.length > limit || (required && !value.trim())) {
    throw new Error('Kiểm tra độ dài và điền các ô nội dung bắt buộc.');
  }
  return value.trim();
}

function normalizeContent(content) {
  if (content === null) return null;
  if (!content || !Array.isArray(content.stories) || content.stories.length > 16) {
    throw new Error('Mỗi sản phẩm có tối đa 16 mục.');
  }
  const ids = new Set();
  const stories = content.stories.map(story => {
    if (!story || typeof story.id !== 'string' || !storyId.test(story.id) || ids.has(story.id)) {
      throw new Error('Mã mục bị trùng hoặc không hợp lệ.');
    }
    ids.add(story.id);
    if (!Array.isArray(story.photos) || story.photos.length > 4) throw new Error('Mỗi mục có tối đa 4 ảnh.');
    const photos = story.photos.map(photo => {
      if (typeof photo?.src !== 'string' || !mediaPath.test(photo.src)) throw new Error('Hãy tải ảnh lên từ trình chỉnh sửa.');
      return {src:photo.src, alt:checkedText(photo.alt,180)};
    });
    if (story.hideDefaultImage!==undefined && typeof story.hideDefaultImage!=='boolean') {
      throw new Error('Tùy chọn hiển thị ảnh không hợp lệ.');
    }
    return {
      id:story.id, label:checkedText(story.label,80,false),
      title:checkedText(story.title,150), text:checkedText(story.text,1200,false), photos,
      hideDefaultImage:story.hideDefaultImage===true
    };
  });
  return {heading:checkedText(content.heading ?? '',150,false),intro:checkedText(content.intro,350,false), stories};
}

export async function readProductContent(db, id, includeHidden = false) {
  if (typeof id !== 'string' || !/^[a-z0-9-]{1,64}$/.test(id)) return null;
  const { products } = await getCatalog(db, includeHidden);
  if (!products.some(product => product.id === id)) return null;
  const key = 'product-content:' + id;
  const raw = (await setting(db, key)) ?? null;
  return { key, raw, record: raw ? JSON.parse(raw) : {revision:null, content:null} };
}

export async function writeProductContent(db, current, input) {
  if (input?.revision !== current.record.revision) return null;
  const content = normalizeContent(input.content);
  const images = [...new Set(content?.stories.flatMap(story => story.photos.map(photo => photo.src.slice(7))) ?? [])];
  if (images.length) {
    const row = await db.prepare(`SELECT COUNT(*) AS total FROM product_media WHERE id IN (${images.map(()=>'?').join(',')})`).bind(...images).first();
    if (row.total !== images.length) throw new Error('Một hoặc nhiều ảnh không còn trong kho.');
  }
  const record = {revision:crypto.randomUUID(), content};
  const value = JSON.stringify(record);
  const saved = current.raw === null
    ? await db.prepare('INSERT INTO app_settings (key,value) VALUES (?,?) ON CONFLICT(key) DO NOTHING').bind(current.key,value).run()
    : await db.prepare('UPDATE app_settings SET value=? WHERE key=? AND value=?').bind(value,current.key,current.raw).run();
  return saved.meta.changes ? record : null;
}
