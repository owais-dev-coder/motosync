const db = require('../db');
const { HttpError, str, posInt, withImage, isEmail } = require('../utils/helpers');

const CATEGORY_LIST = `SELECT c.id, c.name, c.slug, c.description, COUNT(p.id) AS product_count
  FROM categories c LEFT JOIN products p ON p.category_id = c.id AND p.status = 'active'
  WHERE c.status = 'active' GROUP BY c.id`;

const PRODUCTS = `SELECT p.*, c.name AS category_name, c.slug AS category_slug
  FROM products p JOIN categories c ON c.id = p.category_id`;

exports.home = async (req, res) => {
  const [categories, featured, reviews, total] = await Promise.all([
    db.many(`${CATEGORY_LIST} ORDER BY product_count DESC, c.name LIMIT 6`),
    db.many(`${PRODUCTS} WHERE p.status = 'active' ORDER BY p.created_at DESC, p.id DESC LIMIT 4`),
    db.many(`SELECT r.id, r.rating, r.review_text, u.name AS reviewer_name, p.name AS product_name
      FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id
      WHERE r.status = 'approved' ORDER BY r.created_at DESC, r.id DESC LIMIT 3`),
    db.one("SELECT COUNT(*) AS n FROM products WHERE status = 'active'"),
  ]);
  res.json({ success: true, categories, featured: featured.map(withImage), reviews, product_total: total.n });
};

exports.categories = async (req, res) =>
  res.json({ success: true, items: await db.many(`${CATEGORY_LIST} ORDER BY c.name`) });

exports.category = async (req, res) => {
  const category = await db.one("SELECT * FROM categories WHERE slug = $1 AND status = 'active'", [str(req.params.slug, 120)]);
  if (!category) throw new HttpError(404, 'Category not found');
  const products = await db.many(`${PRODUCTS} WHERE p.category_id = $1 AND p.status = 'active' ORDER BY p.created_at DESC, p.id DESC`, [category.id]);
  res.json({ success: true, category, products: products.map(withImage) });
};

exports.filters = async (req, res) => {
  const categories = await db.many("SELECT id, name FROM categories WHERE status = 'active' ORDER BY name");
  const brands = await db.many("SELECT DISTINCT brand FROM products WHERE status = 'active' ORDER BY brand");
  res.json({ success: true, categories, brands: brands.map((b) => b.brand) });
};

exports.shop = async (req, res) => {
  const where = ["p.status = 'active'"];
  const params = [];
  const add = (value) => `$${params.push(value)}`;

  const search = str(req.query.q, 100);
  if (search) {
    const s = add(`%${search}%`);
    where.push(`(p.name ILIKE ${s} OR p.brand ILIKE ${s} OR p.part_number ILIKE ${s} OR c.name ILIKE ${s})`);
  }
  const category = posInt(req.query.category);
  if (category) where.push(`p.category_id = ${add(category)}`);
  const brand = str(req.query.brand, 100);
  if (brand) where.push(`p.brand = ${add(brand)}`);
  const stock = {
    in_stock: 'p.stock_quantity > 0',
    low_stock: 'p.stock_quantity > 0 AND p.stock_quantity <= p.low_stock_threshold',
    out_of_stock: 'p.stock_quantity = 0',
  };
  if (Object.hasOwn(stock, req.query.stock)) where.push(stock[req.query.stock]);

  const sorts = { newest: 'p.created_at DESC, p.id DESC', price_low: 'p.price ASC', price_high: 'p.price DESC', name: 'p.name ASC' };
  const orderBy = Object.hasOwn(sorts, req.query.sort) ? sorts[req.query.sort] : sorts.newest;

  const clause = `WHERE ${where.join(' AND ')}`;
  const { total } = await db.one(`SELECT COUNT(*) AS total FROM products p JOIN categories c ON c.id = p.category_id ${clause}`, params);
  const perPage = 9;
  const totalPages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(posInt(req.query.page) || 1, totalPages);
  const items = await db.many(`${PRODUCTS} ${clause} ORDER BY ${orderBy} LIMIT ${add(perPage)} OFFSET ${add((page - 1) * perPage)}`, params);

  res.json({ success: true, items: items.map(withImage), meta: { page, per_page: perPage, total, total_pages: totalPages } });
};

exports.productBySlug = async (req, res) => {
  const product = await db.one(`${PRODUCTS} WHERE p.slug = $1 AND p.status = 'active'`, [str(req.params.slug, 200)]);
  if (!product) throw new HttpError(404, 'Product not found');

  const vehicles = await db.many(
    `SELECT v.*, cp.notes FROM compatibility cp JOIN vehicles v ON v.id = cp.vehicle_id
     WHERE cp.product_id = $1 ORDER BY v.make, v.model, v.year_start`, [product.id]);
  const reviews = await db.many(
    `SELECT r.id, r.rating, r.review_text, r.created_at, u.name AS reviewer FROM reviews r
     JOIN users u ON u.id = r.user_id WHERE r.product_id = $1 AND r.status = 'approved' ORDER BY r.created_at DESC`, [product.id]);
  const related = await db.many(
    `${PRODUCTS} WHERE p.category_id = $1 AND p.id <> $2 AND p.status = 'active' ORDER BY p.created_at DESC LIMIT 3`,
    [product.category_id, product.id]);

  let hasPurchased = false;
  let hasReviewed = false;
  if (req.user) {
    const row = await db.one(
      `SELECT EXISTS (SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
                      WHERE o.user_id = $1 AND oi.product_id = $2 AND o.status <> 'cancelled') AS purchased,
              EXISTS (SELECT 1 FROM reviews WHERE user_id = $1 AND product_id = $2) AS reviewed`,
      [req.user.id, product.id]);
    hasPurchased = row.purchased;
    hasReviewed = row.reviewed;
  }
  res.json({ success: true, product: withImage(product), vehicles, reviews, related: related.map(withImage), hasPurchased, hasReviewed });
};

exports.compare = async (req, res) => {
  const ids = [...new Set(str(req.query.ids, 100).split(',').map(posInt).filter(Boolean))].slice(0, 4);
  const rows = await db.many(
    `SELECT p.*, c.name AS category_name,
       (SELECT COUNT(*) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS review_count,
       (SELECT COALESCE(AVG(rating), 0) FROM reviews r WHERE r.product_id = p.id AND r.status = 'approved') AS rating
     FROM products p JOIN categories c ON c.id = p.category_id
     WHERE p.status = 'active' AND p.id = ANY($1::int[])
     ORDER BY array_position($1::int[], p.id)`, [ids]);
  res.json({ success: true, products: rows.map(withImage) });
};

exports.contact = async (req, res) => {
  const errors = [];
  if (str(req.body.name, 100).length < 2) errors.push('Enter your name.');
  if (!isEmail(str(req.body.email, 151))) errors.push('Enter a valid email address.');
  if (str(req.body.message, 3000).length < 10) errors.push('Message must contain at least 10 characters.');
  if (errors.length) throw new HttpError(422, errors.join(' '));
  res.json({ success: true, message: 'Thanks — your message has been captured for this project demo.' });
};
