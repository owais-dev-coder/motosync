const db = require('../db');
const { HttpError, str, posInt, withImage } = require('../utils/helpers');

const ORDER_STATUSES = ['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
const REVIEW_STATUSES = ['pending', 'approved', 'rejected'];

const ok = (res, message, extra = {}) => res.json({ success: true, message, ...extra });
const activeStatus = (v) => (['active', 'inactive'].includes(v) ? v : 'active');
const wholeNumber = (v, fallback = 0) => {
  const n = Math.trunc(Number(v === '' || v === undefined ? fallback : v));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), 1000000) : fallback;
};
const idOf = (req) => {
  const id = posInt(req.params.id);
  if (!id) throw new HttpError(404, 'Record not found.');
  return id;
};
const must = (result, message) => {
  if (!result.rowCount) throw new HttpError(404, message);
};

/** Small helper for optional search/filter clauses. */
function conditions() {
  const where = ['TRUE'];
  const params = [];
  return {
    params,
    add(value, sql) { if (value) { const p = `$${params.push(value)}`; where.push(sql(p)); } },
    raw(sql) { where.push(sql); },
    get clause() { return `WHERE ${where.join(' AND ')}`; },
  };
}
const like = (v) => (str(v, 100) ? `%${str(v, 100)}%` : '');

/* ---------- Dashboard ---------- */
exports.dashboard = async (req, res) => {
  const [stats, recentOrders, lowStock, recentReviews, topCategories] = await Promise.all([
    db.one(`SELECT (SELECT COUNT(*) FROM products) AS products,
      (SELECT COUNT(*) FROM users WHERE role = 'customer') AS users,
      (SELECT COUNT(*) FROM orders) AS orders,
      (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status <> 'cancelled') AS revenue,
      (SELECT COUNT(*) FROM products WHERE status = 'active' AND stock_quantity <= low_stock_threshold) AS low_stock,
      (SELECT COUNT(*) FROM reviews WHERE status = 'pending') AS pending_reviews`),
    db.many(`SELECT o.id, o.order_number, o.status, o.total_amount, o.placed_at, u.name AS customer_name
      FROM orders o JOIN users u ON u.id = o.user_id ORDER BY o.placed_at DESC LIMIT 6`),
    db.many(`SELECT id, name, brand, stock_quantity FROM products WHERE status = 'active'
      AND stock_quantity <= low_stock_threshold ORDER BY stock_quantity, name LIMIT 6`),
    db.many(`SELECT r.id, r.rating, r.status, r.review_text, r.created_at, u.name AS user_name, p.name AS product_name
      FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id
      ORDER BY r.created_at DESC LIMIT 5`),
    db.many(`SELECT c.name, COUNT(p.id) AS product_count FROM categories c
      LEFT JOIN products p ON p.category_id = c.id AND p.status = 'active'
      WHERE c.status = 'active' GROUP BY c.id ORDER BY product_count DESC, c.name LIMIT 5`),
  ]);
  res.json({ success: true, stats, recentOrders, lowStock, recentReviews, topCategories });
};

/* ---------- Products ---------- */
exports.products = async (req, res) => {
  const c = conditions();
  c.add(like(req.query.q), (p) => `(p.name ILIKE ${p} OR p.part_number ILIKE ${p} OR p.brand ILIKE ${p})`);
  c.add(posInt(req.query.category), (p) => `p.category_id = ${p}`);
  c.add(['active', 'inactive'].includes(req.query.status) && req.query.status, (p) => `p.status = ${p}`);
  const items = await db.many(`SELECT p.*, c.name AS category_name FROM products p
    JOIN categories c ON c.id = p.category_id ${c.clause} ORDER BY p.created_at DESC, p.id DESC`, c.params);
  res.json({ success: true, items: items.map(withImage) });
};

exports.product = async (req, res) => {
  const item = await db.one('SELECT * FROM products WHERE id = $1', [idOf(req)]);
  if (!item) throw new HttpError(404, 'Product not found.');
  res.json({ success: true, item });
};

function productValues(body) {
  const v = {
    category: posInt(body.category_id), name: str(body.name, 180), slug: str(body.slug, 200),
    part: str(body.part_number, 80), brand: str(body.brand, 100), price: Number(body.price),
    compare: str(body.compare_at_price) === '' ? null : Number(body.compare_at_price),
  };
  if (!v.name || !v.slug || !v.part || !v.brand || !v.category || !(v.price > 0)
      || (v.compare !== null && !(v.compare >= 0))) {
    throw new HttpError(422, 'Please complete all required fields and enter a valid price.');
  }
  return [v.category, v.name, v.slug, v.part, v.brand, str(body.description, 5000) || null, v.price, v.compare,
    wholeNumber(body.stock_quantity), wholeNumber(body.low_stock_threshold, 5), str(body.image) || null, activeStatus(body.status)];
}

async function uniqueProduct(run) {
  try {
    return await run();
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'Could not save product. Slug or part number may already exist.');
    throw err;
  }
}

exports.createProduct = async (req, res) => {
  const values = productValues(req.body);
  await uniqueProduct(() => db.query(`INSERT INTO products (category_id, name, slug, part_number, brand, description,
    price, compare_at_price, stock_quantity, low_stock_threshold, image, status)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`, values));
  ok(res, 'Product created successfully.');
};

exports.updateProduct = async (req, res) => {
  const values = [...productValues(req.body), idOf(req)];
  const result = await uniqueProduct(() => db.query(`UPDATE products SET category_id=$1, name=$2, slug=$3, part_number=$4,
    brand=$5, description=$6, price=$7, compare_at_price=$8, stock_quantity=$9, low_stock_threshold=$10, image=$11,
    status=$12 WHERE id=$13`, values));
  must(result, 'Product not found.');
  ok(res, 'Product updated successfully.');
};

exports.deleteProduct = async (req, res) => {
  must(await db.query('DELETE FROM products WHERE id = $1', [idOf(req)]), 'Product was not found.');
  ok(res, 'Product deleted successfully.');
};

/* ---------- Categories ---------- */
exports.categories = async (req, res) => {
  const items = await db.many(`SELECT c.*, COUNT(p.id) AS product_count FROM categories c
    LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id ORDER BY c.name`);
  res.json({ success: true, items });
};

exports.saveCategory = async (req, res) => {
  const name = str(req.body.name, 100);
  const slug = str(req.body.slug, 120);
  if (!name || !slug) throw new HttpError(422, 'Please provide a category name and slug.');
  const values = [name, slug, str(req.body.description, 2000) || null, activeStatus(req.body.status)];
  if (req.params.id) {
    must(await db.query('UPDATE categories SET name=$1, slug=$2, description=$3, status=$4 WHERE id=$5', [...values, idOf(req)]), 'Category not found.');
    return ok(res, 'Category updated.');
  }
  await db.query('INSERT INTO categories (name, slug, description, status) VALUES ($1,$2,$3,$4)', values);
  ok(res, 'Category created.');
};

exports.deleteCategory = async (req, res) => {
  must(await db.query('DELETE FROM categories WHERE id = $1', [idOf(req)]), 'Category not found.');
  ok(res, 'Category deleted.');
};

/* ---------- Vehicles ---------- */
exports.vehicles = async (req, res) => {
  const c = conditions();
  c.add(like(req.query.q), (p) => `(v.make ILIKE ${p} OR v.model ILIKE ${p} OR v.engine ILIKE ${p} OR v.transmission ILIKE ${p})`);
  const items = await db.many(`SELECT v.*, COUNT(c.id) AS fitment_count FROM vehicles v
    LEFT JOIN compatibility c ON c.vehicle_id = v.id ${c.clause}
    GROUP BY v.id ORDER BY v.make, v.model, v.year_start DESC`, c.params);
  res.json({ success: true, items });
};

exports.saveVehicle = async (req, res) => {
  const b = req.body;
  const make = str(b.make, 80);
  const model = str(b.model, 100);
  const engine = str(b.engine, 100);
  const transmission = str(b.transmission, 50);
  const fuel = str(b.fuel_type, 30);
  const from = Number(b.year_start);
  const to = Number(b.year_end);
  if (!make || !model || !engine || !transmission) throw new HttpError(422, 'Make, model, engine and transmission are required.');
  if (![from, to].every((y) => Number.isInteger(y) && y >= 1900 && y <= 2100) || to < from) {
    throw new HttpError(422, 'Please enter a valid vehicle year range.');
  }
  const id = req.params.id ? idOf(req) : 0;
  const values = [make, model, from, to, engine, transmission, fuel];
  const duplicate = await db.one(`SELECT 1 FROM vehicles WHERE make=$1 AND model=$2 AND year_start=$3 AND year_end=$4
    AND engine=$5 AND transmission=$6 AND COALESCE(fuel_type,'')=$7 AND id<>$8`, [...values, id]);
  if (duplicate) throw new HttpError(409, 'This exact vehicle configuration already exists.');
  if (id) {
    must(await db.query(`UPDATE vehicles SET make=$1, model=$2, year_start=$3, year_end=$4, engine=$5,
      transmission=$6, fuel_type=$7 WHERE id=$8`, [...values, id]), 'Vehicle not found.');
    return ok(res, 'Vehicle updated successfully.');
  }
  await db.query('INSERT INTO vehicles (make, model, year_start, year_end, engine, transmission, fuel_type) VALUES ($1,$2,$3,$4,$5,$6,$7)', values);
  ok(res, 'Vehicle added successfully.');
};

exports.deleteVehicle = async (req, res) => {
  must(await db.query('DELETE FROM vehicles WHERE id = $1', [idOf(req)]), 'Vehicle not found.');
  ok(res, 'Vehicle deleted successfully.');
};

/* ---------- Compatibility ---------- */
exports.compatibility = async (req, res) => {
  const c = conditions();
  c.add(like(req.query.q), (p) => `(${['p.name', 'p.part_number', 'v.make', 'v.model', 'v.engine', 'v.transmission']
    .map((col) => `${col} ILIKE ${p}`).join(' OR ')})`);
  const items = await db.many(`SELECT c.*, p.name AS product_name, p.part_number, v.make, v.model, v.year_start,
    v.year_end, v.engine, v.transmission FROM compatibility c JOIN products p ON p.id = c.product_id
    JOIN vehicles v ON v.id = c.vehicle_id ${c.clause} ORDER BY v.make, v.model, p.name`, c.params);
  const products = await db.many('SELECT id, name, part_number FROM products ORDER BY name');
  const vehicles = await db.many('SELECT * FROM vehicles ORDER BY make, model, year_start DESC');
  res.json({ success: true, items, products, vehicles });
};

exports.saveCompatibility = async (req, res) => {
  const productId = posInt(req.body.product_id);
  const vehicleId = posInt(req.body.vehicle_id);
  if (!productId || !vehicleId) throw new HttpError(422, 'Select both a product and a vehicle.');
  const values = [productId, vehicleId, str(req.body.notes, 255) || null];
  try {
    if (req.params.id) {
      must(await db.query('UPDATE compatibility SET product_id=$1, vehicle_id=$2, notes=$3 WHERE id=$4', [...values, idOf(req)]), 'Mapping not found.');
      return ok(res, 'Compatibility mapping updated.');
    }
    await db.query('INSERT INTO compatibility (product_id, vehicle_id, notes) VALUES ($1,$2,$3)', values);
    return ok(res, 'Compatibility mapping created.');
  } catch (err) {
    if (err.code === '23505') throw new HttpError(409, 'This product and vehicle combination is already mapped.');
    throw err;
  }
};

exports.deleteCompatibility = async (req, res) => {
  must(await db.query('DELETE FROM compatibility WHERE id = $1', [idOf(req)]), 'Mapping not found.');
  ok(res, 'Compatibility mapping deleted.');
};

/* ---------- Users ---------- */
exports.users = async (req, res) => {
  const c = conditions();
  c.add(like(req.query.q), (p) => `(name ILIKE ${p} OR email ILIKE ${p})`);
  c.add(['customer', 'admin'].includes(req.query.role) && req.query.role, (p) => `role = ${p}`);
  const items = await db.many(`SELECT id, name, email, phone, city, role, status, created_at FROM users ${c.clause}
    ORDER BY created_at DESC, id DESC`, c.params);
  res.json({ success: true, items });
};

exports.updateUser = async (req, res) => {
  const id = idOf(req);
  const { status, role } = req.body;
  if (status !== undefined) {
    if (!['active', 'inactive', 'blocked'].includes(status)) throw new HttpError(422, 'Invalid status.');
    if (id === req.user.id && status !== 'active') throw new HttpError(403, 'You cannot deactivate your own admin account.');
    must(await db.query('UPDATE users SET status = $1 WHERE id = $2', [status, id]), 'User not found.');
    return ok(res, 'User status updated.');
  }
  if (!['customer', 'admin'].includes(role)) throw new HttpError(422, 'Invalid role.');
  if (id === req.user.id && role !== 'admin') throw new HttpError(403, 'You cannot remove your own admin role.');
  must(await db.query('UPDATE users SET role = $1 WHERE id = $2', [role, id]), 'User not found.');
  ok(res, 'User role updated.');
};

/* ---------- Orders ---------- */
exports.orders = async (req, res) => {
  const c = conditions();
  c.add(like(req.query.q), (p) => `(o.order_number ILIKE ${p} OR u.name ILIKE ${p} OR u.email ILIKE ${p})`);
  c.add(ORDER_STATUSES.includes(req.query.status) && req.query.status, (p) => `o.status = ${p}`);
  const items = await db.many(`SELECT o.id, o.order_number, o.status, o.payment_method, o.payment_status,
    o.total_amount, o.placed_at, u.name AS user_name, u.email AS user_email
    FROM orders o JOIN users u ON u.id = o.user_id ${c.clause} ORDER BY o.placed_at DESC`, c.params);
  res.json({ success: true, items });
};

exports.order = async (req, res) => {
  const order = await db.one(`SELECT o.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone
    FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = $1`, [idOf(req)]);
  if (!order) throw new HttpError(404, 'Order not found.');
  const items = await db.many('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [order.id]);
  res.json({ success: true, order, items });
};

exports.updateOrder = async (req, res) => {
  const { status, payment_status: payment } = req.body;
  if (!ORDER_STATUSES.includes(status) || !PAYMENT_STATUSES.includes(payment)) throw new HttpError(422, 'Invalid order status.');
  must(await db.query('UPDATE orders SET status=$1, payment_status=$2 WHERE id=$3', [status, payment, idOf(req)]), 'Order not found.');
  ok(res, 'Order updated successfully.');
};

/* ---------- Reviews ---------- */
exports.reviews = async (req, res) => {
  const c = conditions();
  c.add(REVIEW_STATUSES.includes(req.query.status) && req.query.status, (p) => `r.status = ${p}`);
  const items = await db.many(`SELECT r.*, u.name AS user_name, u.email AS user_email, p.name AS product_name, p.part_number
    FROM reviews r JOIN users u ON u.id = r.user_id JOIN products p ON p.id = r.product_id ${c.clause}
    ORDER BY r.created_at DESC`, c.params);
  res.json({ success: true, items });
};

exports.updateReview = async (req, res) => {
  if (!REVIEW_STATUSES.includes(req.body.status)) throw new HttpError(422, 'Invalid review status.');
  must(await db.query('UPDATE reviews SET status=$1 WHERE id=$2', [req.body.status, idOf(req)]), 'Review not found.');
  ok(res, 'Review status updated successfully.');
};

exports.deleteReview = async (req, res) => {
  must(await db.query('DELETE FROM reviews WHERE id=$1', [idOf(req)]), 'Review not found.');
  ok(res, 'Review deleted successfully.');
};

/* ---------- Inventory ---------- */
exports.inventory = async (req, res) => {
  const c = conditions();
  c.add(like(req.query.q), (p) => `(p.name ILIKE ${p} OR p.part_number ILIKE ${p} OR p.brand ILIKE ${p})`);
  const filters = {
    low: 'p.stock_quantity > 0 AND p.stock_quantity <= p.low_stock_threshold',
    out: 'p.stock_quantity = 0',
    available: 'p.stock_quantity > p.low_stock_threshold',
  };
  if (Object.hasOwn(filters, req.query.filter)) c.raw(filters[req.query.filter]);
  const items = await db.many(`SELECT p.id, p.name, p.part_number, p.brand, p.stock_quantity, p.low_stock_threshold,
    p.status, c.name AS category_name FROM products p LEFT JOIN categories c ON c.id = p.category_id ${c.clause}
    ORDER BY CASE WHEN p.stock_quantity = 0 THEN 0 WHEN p.stock_quantity <= p.low_stock_threshold THEN 1 ELSE 2 END, p.name`, c.params);
  res.json({ success: true, items });
};

exports.updateInventory = async (req, res) => {
  must(await db.query('UPDATE products SET stock_quantity=$1, low_stock_threshold=$2 WHERE id=$3',
    [wholeNumber(req.body.stock_quantity), wholeNumber(req.body.low_stock_threshold), idOf(req)]), 'Product not found.');
  ok(res, 'Inventory updated successfully.');
};
