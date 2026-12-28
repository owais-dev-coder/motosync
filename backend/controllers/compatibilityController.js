const db = require('../db');
const { HttpError, str, posInt, withImage } = require('../utils/helpers');

const year = (v) => (posInt(v) && posInt(v) <= 2100 ? posInt(v) : 0);

function selection(query) {
  return {
    make: str(query.make, 80), model: str(query.model, 100), year: year(query.year),
    engine: str(query.engine, 100), transmission: str(query.transmission, 50),
  };
}

/** WHERE clause for whichever vehicle fields are present. */
function filter(s, params) {
  const where = ['TRUE'];
  const add = (v) => `$${params.push(v)}`;
  if (s.make) where.push(`v.make = ${add(s.make)}`);
  if (s.model) where.push(`v.model = ${add(s.model)}`);
  if (s.year) { const y = add(s.year); where.push(`v.year_start <= ${y} AND v.year_end >= ${y}`); }
  if (s.engine) where.push(`v.engine = ${add(s.engine)}`);
  if (s.transmission) where.push(`v.transmission = ${add(s.transmission)}`);
  return where.join(' AND ');
}

const complete = (s) => s.make && s.model && s.year && s.engine && s.transmission;

/** Distinct values of one column; `needs` lists the fields that must be chosen first. */
const options = (column, needs, use) => async (req, res) => {
  const s = selection(req.query);
  if (needs.some((k) => !s[k])) return res.json({ success: true, items: [] });
  const params = [];
  const where = filter(Object.fromEntries(use.map((k) => [k, s[k]])), params);
  const rows = await db.many(`SELECT DISTINCT v.${column} AS value FROM vehicles v WHERE ${where} ORDER BY value`, params);
  res.json({ success: true, items: rows.map((r) => r.value) });
};

exports.makes = options('make', [], []);
exports.models = options('model', ['make'], ['make']);
exports.engines = options('engine', ['make', 'model'], ['make', 'model', 'year']);
exports.transmissions = options('transmission', ['make', 'model'], ['make', 'model', 'year', 'engine']);

exports.years = async (req, res) => {
  const { make, model } = selection(req.query);
  if (!make || !model) return res.json({ success: true, items: [] });
  const rows = await db.many(
    `SELECT DISTINCT y AS value FROM vehicles v, generate_series(v.year_start::int, v.year_end::int) AS y
     WHERE v.make = $1 AND v.model = $2 ORDER BY value DESC`, [make, model]);
  res.json({ success: true, items: rows.map((r) => r.value) });
};

exports.vehicles = async (req, res) => {
  const params = [];
  const where = filter(selection(req.query), params);
  const items = await db.many(`SELECT * FROM vehicles v WHERE ${where} ORDER BY make, model, year_start DESC, engine`, params);
  res.json({ success: true, items });
};

exports.products = async (req, res) => {
  const s = selection(req.query);
  if (!complete(s)) throw new HttpError(422, 'Please select Make, Model, Year, Engine and Transmission.');
  const params = [];
  const where = filter(s, params);
  const items = await db.many(
    `SELECT DISTINCT ON (p.id) p.*, c.name AS category_name, cp.notes AS fitment_notes
     FROM compatibility cp
     JOIN vehicles v ON v.id = cp.vehicle_id
     JOIN products p ON p.id = cp.product_id
     JOIN categories c ON c.id = p.category_id
     WHERE p.status = 'active' AND ${where}
     ORDER BY p.id DESC`, params);
  res.json({ success: true, items: items.map(withImage) });
};

exports.check = async (req, res) => {
  const s = selection(req.query);
  const productId = posInt(req.query.product_id);
  if (!productId || !complete(s)) throw new HttpError(422, 'Complete all vehicle fields to check this product.');
  const params = [productId];
  const match = await db.one(
    `SELECT cp.notes, v.* FROM compatibility cp JOIN vehicles v ON v.id = cp.vehicle_id
     WHERE cp.product_id = $1 AND ${filter(s, params)} LIMIT 1`, params);
  res.json({
    success: true,
    compatible: Boolean(match),
    vehicle: match,
    message: match
      ? 'Good news — this product is compatible with your vehicle.'
      : 'This product is not listed as compatible with the selected vehicle.',
  });
};
