const crypto = require('crypto');
const db = require('../db');
const { HttpError, str, shippingFor } = require('../utils/helpers');

exports.checkout = async (req, res) => {
  const form = {
    name: str(req.body.shipping_name, 101), phone: str(req.body.shipping_phone, 26),
    address: str(req.body.shipping_address, 256), city: str(req.body.shipping_city, 101),
    method: str(req.body.payment_method, 20), notes: str(req.body.notes, 1001),
  };
  const errors = [];
  if (form.name.length < 2 || form.name.length > 100) errors.push('Please enter a valid name.');
  if (form.phone.length < 7 || form.phone.length > 25) errors.push('Please enter a valid phone number.');
  if (form.address.length < 5 || form.address.length > 255) errors.push('Please enter a complete shipping address.');
  if (form.city.length < 2 || form.city.length > 100) errors.push('Please enter a valid city.');
  if (!['cod', 'bank_transfer', 'card'].includes(form.method)) errors.push('Please select a valid payment method.');
  if (form.notes.length > 1000) errors.push('Order notes cannot exceed 1000 characters.');
  if (errors.length) throw new HttpError(422, errors.join(' '), { errors });

  const orderNumber = await db.transaction(async (client) => {
    // Lock cart and product rows so stock cannot change while ordering.
    const { rows: items } = await client.query(
      `SELECT c.product_id, c.quantity, p.name, p.part_number, p.price, p.stock_quantity, p.status
       FROM cart c JOIN products p ON p.id = c.product_id WHERE c.user_id = $1
       ORDER BY p.id FOR UPDATE`, [req.user.id]);
    if (!items.length) throw new HttpError(409, 'Your cart is empty. Please add products before checkout.');

    let subtotal = 0;
    for (const item of items) {
      if (item.status !== 'active') throw new HttpError(409, `${item.name} is no longer available.`);
      if (item.quantity < 1) throw new HttpError(409, `Invalid quantity found for ${item.name}.`);
      if (item.stock_quantity < item.quantity) {
        throw new HttpError(409, `${item.name} has only ${item.stock_quantity} item(s) in stock. Please adjust your cart.`);
      }
      subtotal += item.price * item.quantity;
    }
    const shipping = shippingFor(subtotal);
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    let order;
    for (let attempt = 0; attempt < 5 && !order; attempt += 1) {
      const number = `MS-${date}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
      const result = await client.query(
        `INSERT INTO orders (user_id, order_number, status, payment_method, payment_status, subtotal, shipping_fee,
           discount, total_amount, shipping_name, shipping_phone, shipping_address, shipping_city, notes)
         VALUES ($1,$2,'confirmed',$3,'pending',$4,$5,0,$6,$7,$8,$9,$10,$11)
         ON CONFLICT (order_number) DO NOTHING RETURNING id, order_number`,
        [req.user.id, number, form.method, subtotal, shipping, subtotal + shipping,
          form.name, form.phone, form.address, form.city, form.notes || null]);
      order = result.rows[0];
    }
    if (!order) throw new Error('Could not generate an order number.');

    for (const item of items) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, part_number, quantity, unit_price, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [order.id, item.product_id, item.name, item.part_number, item.quantity, item.price, item.price * item.quantity]);
      const stock = await client.query(
        'UPDATE products SET stock_quantity = stock_quantity - $1 WHERE id = $2 AND stock_quantity >= $1',
        [item.quantity, item.product_id]);
      if (stock.rowCount !== 1) throw new HttpError(409, 'Stock changed while processing your order. Please try again.');
    }
    await client.query('DELETE FROM cart WHERE user_id = $1', [req.user.id]);
    return order.order_number;
  });
  res.status(201).json({ success: true, order_number: orderNumber });
};

exports.list = async (req, res) => {
  const items = await db.many(
    `SELECT o.id, o.order_number, o.status, o.payment_method, o.payment_status, o.total_amount, o.placed_at,
            COUNT(oi.id) AS item_count
     FROM orders o LEFT JOIN order_items oi ON oi.order_id = o.id
     WHERE o.user_id = $1 GROUP BY o.id ORDER BY o.placed_at DESC`, [req.user.id]);
  res.json({ success: true, items });
};

exports.show = async (req, res) => {
  const order = await db.one('SELECT * FROM orders WHERE user_id = $1 AND order_number = $2', [req.user.id, str(req.params.number, 30)]);
  if (!order) throw new HttpError(404, 'That order could not be found.');
  const items = await db.many('SELECT * FROM order_items WHERE order_id = $1 ORDER BY id', [order.id]);
  res.json({ success: true, order, items });
};
