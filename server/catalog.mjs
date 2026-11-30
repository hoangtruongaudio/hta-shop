import products from '../public/data/products.json' with { type: 'json' };
import store from '../public/data/store.json' with { type: 'json' };
export { products, store };
export const catalog = new Map(products.map((product) => [product.id, product]));
