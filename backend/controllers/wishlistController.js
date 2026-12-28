const db = require('../db');
const { HttpError, posInt, withImage } = require('../utils/helpers');

const count = async (userId) =>
  (await db.one('SELECT COUNT(*) AS n FROM wishlist WHERE user_id = $1', [userId])).n;

exports.get = async (req, res) => {
  const items = await db.many(
    `SELECT w.product_id AS id, w.created_at, p.name, p.slug, p.image, p.brand, p.part_number, p.price,
            p.compare_at_price, p.stock_quantity, p.low_stock_threshold, c.name AS category_name
     FROM wishlist w JOIN products p ON p.id = w.product_id JOIN categories c ON c.id = p.category_id
     WHERE w.user_id = $1 ORDER BY w.created_at DESC`, [req.user.id]);
  res.json({ success: true, items: items.map(withImage) });
};

exports.toggle = async (req, res) => {
  const id = posInt(req.body.product_id);
  if (!id) throw new HttpError(400, 'Invalid product.');
  const product = await db.one("SELECT name FROM products WHERE id = $1 AND status = 'active'", [id]);
  const removed = await db.query('DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2', [req.user.id, id]);
  if (!removed.rowCount) {
    if (!product) throw new HttpError(400, 'This product is not available.');
    await db.query('INSERT INTO wishlist (user_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [req.user.id, id]);
  }
  res.json({
    success: true,
    wishlisted: !removed.rowCount,
    message: removed.rowCount ? 'Removed from wishlist.' : `${product.name} saved to your wishlist.`,
    wishlist_count: await count(req.user.id),
  });
};

exports.remove = async (req, res) => {
  await db.query('DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2', [req.user.id, posInt(req.params.productId)]);
  res.json({ success: true, message: 'Removed from wishlist.', wishlist_count: await count(req.user.id) });
};
