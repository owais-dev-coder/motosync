// Public products REST API (Thunder Client). POST needs the X-API-Key header.
const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const db = require('../db');
const { HttpError, str, posInt, withImage, UPLOAD_DIR } = require('../utils/helpers');

const SELECT = `SELECT p.id, p.category_id, c.name AS category_name, p.name, p.slug, p.part_number, p.brand,
  p.description, p.price, p.compare_at_price, p.stock_quantity, p.low_stock_threshold, p.image, p.status, p.created_at
  FROM products p JOIN categories c ON c.id = p.category_id`;

async function sendOne(res, rawId) {
  const id = posInt(rawId);
  const row = id && await db.one(`${SELECT} WHERE p.id = $1 AND p.status = 'active'`, [id]);
  if (!row) throw new HttpError(404, 'Product not found.');
  res.json({ success: true, data: withImage(row) });
}

exports.show = (req, res) => sendOne(res, req.params.id);

exports.list = async (req, res) => {
  if (req.query.id !== undefined) return sendOne(res, req.query.id);
  const where = ["p.status = 'active'"];
  const params = [];
  const add = (v) => `$${params.push(v)}`;
  const q = str(req.query.q, 100);
  if (q) { const s = add(`%${q}%`); where.push(`(p.name ILIKE ${s} OR p.brand ILIKE ${s} OR p.part_number ILIKE ${s})`); }
  if (posInt(req.query.category)) where.push(`p.category_id = ${add(posInt(req.query.category))}`);
  if (str(req.query.brand, 100)) where.push(`p.brand = ${add(str(req.query.brand, 100))}`);
  const clause = ` WHERE ${where.join(' AND ')}`;
  const limit = Math.min(100, posInt(req.query.limit) || 100);
  const page = Math.min(100000, posInt(req.query.page) || 1);
  const { total } = await db.one(`SELECT COUNT(*) AS total FROM products p${clause}`, params);
  const rows = await db.many(`${SELECT}${clause} ORDER BY p.id DESC LIMIT ${add(limit)} OFFSET ${add((page - 1) * limit)}`, params);
  res.json({ success: true, count: rows.length, total, page, data: rows.map(withImage) });
};

exports.requireApiKey = (req, res, next) => {
  const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
  const expected = process.env.MOTOSYNC_API_KEY;
  if (!expected || !crypto.timingSafeEqual(hash(expected), hash(req.get('X-API-Key') || ''))) {
    return next(new HttpError(401, 'Missing or wrong X-API-Key header. See MOTOSYNC_API_KEY in .env.'));
  }
  next();
};

/** Detects the real image type from the file's first bytes. */
function imageType(buf) {
  if (buf.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  return null;
}

exports.create = async (req, res) => {
  const input = req.body || {};
  const errors = {};
  const name = str(input.name, 180);
  const brand = str(input.brand, 100);
  const part = str(input.part_number, 80);
  for (const [field, value] of Object.entries({ name, brand, part_number: part })) if (!value) errors[field] = 'Required.';

  const price = Number(input.price);
  if (!(price > 0 && price <= 99999999)) errors.price = 'Must be a number above 0.';
  let compare = null;
  if (str(input.compare_at_price) !== '') {
    compare = Number(input.compare_at_price);
    if (!(compare >= 0 && compare <= 99999999)) errors.compare_at_price = 'Must be a positive number.';
  }
  const numbers = {};
  for (const [field, fallback] of [['stock_quantity', 0], ['low_stock_threshold', 5]]) {
    numbers[field] = Number(input[field] ?? fallback);
    if (!Number.isInteger(numbers[field]) || numbers[field] < 0 || numbers[field] > 1000000) errors[field] = 'Must be a whole number, 0 or more.';
  }
  const categoryId = posInt(input.category_id);
  if (!categoryId || !await db.one('SELECT 1 FROM categories WHERE id = $1', [categoryId])) errors.category_id = 'Must be an existing category id.';
  const status = str(input.status, 10) || 'active';
  if (!['active', 'inactive'].includes(status)) errors.status = 'Use active or inactive.';

  let image = str(input.image);
  if (image && !/^https:\/\//i.test(image)) image = path.basename(image);
  const slug = (str(input.slug, 200) || `${name} ${part}`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 200);

  if (Object.keys(errors).length) throw new HttpError(422, 'Validation failed.', { errors });

  let uploaded = null;
  if (req.file) {
    const ext = imageType(req.file.buffer);
    if (!ext) throw new HttpError(422, 'The image must be a JPG, PNG or WEBP file.');
    uploaded = `p-${crypto.randomBytes(8).toString('hex')}.${ext}`;
    await fs.writeFile(path.join(UPLOAD_DIR, uploaded), req.file.buffer);
  }
  try {
    const { id } = await db.one(
      `INSERT INTO products (category_id, name, slug, part_number, brand, description, price, compare_at_price,
         stock_quantity, low_stock_threshold, image, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
      [categoryId, name, slug, part, brand, str(input.description, 5000) || null, price, compare,
        numbers.stock_quantity, numbers.low_stock_threshold, uploaded || image || null, status]);
    const row = await db.one(`${SELECT} WHERE p.id = $1`, [id]);
    res.status(201).json({ success: true, message: 'Product created.', data: withImage(row) });
  } catch (err) {
    if (uploaded) await fs.unlink(path.join(UPLOAD_DIR, uploaded)).catch(() => {});
    if (err.code === '23505') throw new HttpError(409, 'A product with this part_number or slug already exists.');
    throw err;
  }
};
