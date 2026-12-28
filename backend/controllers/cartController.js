const db = require('../db');
const { HttpError, posInt, withImage, shippingFor } = require('../utils/helpers');

const counts = async (userId) => db.one(
  `SELECT (SELECT COALESCE(SUM(quantity), 0) FROM cart WHERE user_id = $1) AS cart_count,
          (SELECT COUNT(*) FROM wishlist WHERE user_id = $1) AS wishlist_count`, [userId]);

async function activeProduct(id) {
  if (!id) throw new HttpError(400, 'Invalid product.');
  const product = await db.one('SELECT id, name, stock_quantity, status FROM products WHERE id = $1', [id]);
  if (!product) throw new HttpError(404, 'Product not found.');
  if (product.status !== 'active') throw new HttpError(400, 'This product is not available.');
  return product;
}

exports.counts = async (req, res) => res.json({ success: true, ...await counts(req.user.id) });

exports.get = async (req, res) => {
  const items = (await db.many(
    `SELECT c.product_id, c.quantity, p.name, p.slug, p.image, p.brand, p.part_number, p.price,
            p.compare_at_price, p.stock_quantity, p.low_stock_threshold, p.status
     FROM cart c JOIN products p ON p.id = c.product_id
     WHERE c.user_id = $1 ORDER BY c.id DESC`, [req.user.id])).map(withImage);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  const shipping = shippingFor(subtotal);
  res.json({ success: true, items, subtotal, shipping, total: subtotal + shipping });
};

exports.add = async (req, res) => {
  const product = await activeProduct(posInt(req.body.product_id));
  if (product.stock_quantity < 1) throw new HttpError(400, 'This product is out of stock.');
  const wanted = Math.min(posInt(req.body.quantity) || 1, product.stock_quantity);
  const row = await db.one(
    `INSERT INTO cart (user_id, product_id, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (user_id, product_id) DO UPDATE SET quantity = LEAST($4::int, cart.quantity + EXCLUDED.quantity)
     RETURNING quantity`, [req.user.id, product.id, wanted, product.stock_quantity]);
  res.json({ success: true, message: `${product.name} added to your cart.`, quantity: row.quantity, ...await counts(req.user.id) });
};

exports.update = async (req, res) => {
  const id = posInt(req.params.productId);
  if (Number(req.body.quantity) === 0) return exports.remove(req, res);
  const product = await activeProduct(id);
  if (product.stock_quantity < 1) throw new HttpError(400, 'This product is out of stock.');
  const quantity = Math.min(posInt(req.body.quantity) || 1, product.stock_quantity);
  await db.query('UPDATE cart SET quantity = $1 WHERE user_id = $2 AND product_id = $3', [quantity, req.user.id, id]);
  res.json({ success: true, message: 'Cart updated.', quantity, stock: product.stock_quantity, ...await counts(req.user.id) });
};

exports.remove = async (req, res) => {
  const id = posInt(req.params.productId);
  if (!id) throw new HttpError(400, 'Invalid product.');
  await db.query('DELETE FROM cart WHERE user_id = $1 AND product_id = $2', [req.user.id, id]);
  res.json({ success: true, message: 'Item removed from your cart.', ...await counts(req.user.id) });
};

exports.clear = async (req, res) => {
  await db.query('DELETE FROM cart WHERE user_id = $1', [req.user.id]);
  res.json({ success: true, message: 'Cart cleared successfully.', ...await counts(req.user.id) });
};
