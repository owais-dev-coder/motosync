const db = require('../db');
const { HttpError, str, posInt } = require('../utils/helpers');

exports.create = async (req, res) => {
  const productId = posInt(req.body.product_id);
  const rating = posInt(req.body.rating);
  const text = str(req.body.review_text, 5000);
  if (!productId || !rating || rating > 5) throw new HttpError(422, 'Please provide a valid rating.');
  if (text.length > 1200) throw new HttpError(422, 'Review must be 1200 characters or fewer.');
  if (!await db.one("SELECT 1 FROM products WHERE id = $1 AND status = 'active'", [productId])) {
    throw new HttpError(404, 'Product not found.');
  }
  const bought = await db.one(
    `SELECT 1 FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE o.user_id = $1 AND oi.product_id = $2 AND o.status <> 'cancelled' LIMIT 1`, [req.user.id, productId]);
  if (!bought) throw new HttpError(403, 'Reviews are available after you have purchased this product.');
  const inserted = await db.one(
    `INSERT INTO reviews (user_id, product_id, rating, review_text) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id, product_id) DO NOTHING RETURNING id`, [req.user.id, productId, rating, text || null]);
  if (!inserted) throw new HttpError(409, 'You have already reviewed this product.');
  res.status(201).json({ success: true, message: 'Thanks! Your review was submitted and is awaiting approval.' });
};
