const db = require('../db');
const { HttpError, str, posInt } = require('../utils/helpers');

exports.list = async (req, res) => {
  const items = await db.many(
    `SELECT uv.id AS garage_id, uv.nickname, uv.is_default, v.id AS vehicle_id, v.make, v.model,
            v.year_start, v.year_end, v.engine, v.transmission, v.fuel_type
     FROM user_vehicles uv JOIN vehicles v ON v.id = uv.vehicle_id
     WHERE uv.user_id = $1 ORDER BY uv.is_default DESC, uv.created_at DESC, uv.id DESC`, [req.user.id]);
  res.json({ success: true, items });
};

exports.save = async (req, res) => {
  let vehicleId = posInt(req.body.vehicle_id);
  if (!vehicleId) {
    const make = str(req.body.make, 80);
    const model = str(req.body.model, 100);
    const year = posInt(req.body.year);
    const engine = str(req.body.engine, 100);
    const transmission = str(req.body.transmission, 50);
    if (!make || !model || !year || !engine || !transmission) throw new HttpError(422, 'Complete the vehicle selection before saving.');
    const match = await db.one(
      `SELECT id FROM vehicles WHERE make = $1 AND model = $2 AND year_start <= $3 AND year_end >= $3
       AND engine = $4 AND transmission = $5 LIMIT 1`, [make, model, year, engine, transmission]);
    if (!match) throw new HttpError(422, 'That vehicle configuration could not be found.');
    vehicleId = match.id;
  }
  const vehicle = await db.one('SELECT make, model FROM vehicles WHERE id = $1', [vehicleId]);
  if (!vehicle) throw new HttpError(404, 'Selected vehicle does not exist.');

  const nickname = str(req.body.nickname, 100) || `${vehicle.make} ${vehicle.model}`.slice(0, 100);
  const setDefault = String(req.body.set_default) === '1';

  const row = await db.transaction(async (client) => {
    if (setDefault) await client.query('UPDATE user_vehicles SET is_default = 0 WHERE user_id = $1', [req.user.id]);
    const result = await client.query(
      `INSERT INTO user_vehicles (user_id, vehicle_id, nickname, is_default) VALUES ($1,$2,$3,$4)
       ON CONFLICT (user_id, vehicle_id) DO UPDATE SET nickname = EXCLUDED.nickname,
         is_default = GREATEST(user_vehicles.is_default, EXCLUDED.is_default)
       RETURNING id, (xmax = 0) AS inserted`, [req.user.id, vehicleId, nickname, setDefault ? 1 : 0]);
    return result.rows[0];
  });
  res.json({
    success: true,
    garage_id: row.id,
    message: row.inserted ? 'Vehicle saved to your garage.' : 'Vehicle is already in your garage, so its details were updated.',
  });
};

exports.setDefault = async (req, res) => {
  const id = posInt(req.params.id);
  await db.transaction(async (client) => {
    const found = await client.query('SELECT 1 FROM user_vehicles WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    if (!found.rowCount) throw new HttpError(404, 'Vehicle not found in your garage.');
    await client.query('UPDATE user_vehicles SET is_default = CASE WHEN id = $1 THEN 1 ELSE 0 END WHERE user_id = $2', [id, req.user.id]);
  });
  res.json({ success: true, message: 'Vehicle set as your default.' });
};

exports.remove = async (req, res) => {
  const result = await db.query('DELETE FROM user_vehicles WHERE id = $1 AND user_id = $2', [posInt(req.params.id), req.user.id]);
  if (!result.rowCount) throw new HttpError(404, 'Vehicle not found in your garage.');
  res.json({ success: true, message: 'Vehicle removed from your garage.' });
};
