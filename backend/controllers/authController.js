const bcrypt = require('bcrypt');
const db = require('../db');
const { signToken } = require('../middleware/auth');
const { HttpError, str, isEmail } = require('../utils/helpers');

const ROUNDS = Number(process.env.BCRYPT_ROUNDS || 12);
const PUBLIC = 'id, name, email, phone, address, city, role, status';
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);

const password = (value) => (typeof value === 'string' ? value : '');

function passwordProblem(value) {
  if (value.length < 8) return 'Password must contain at least 8 characters.';
  if (Buffer.byteLength(value) > 72) return 'Password must be 72 bytes or fewer.';
  return null;
}

exports.register = async (req, res) => {
  const form = {
    name: str(req.body.name, 101), email: str(req.body.email, 151).toLowerCase(),
    phone: str(req.body.phone, 25), address: str(req.body.address, 255), city: str(req.body.city, 100),
  };
  const pass = password(req.body.password);
  const errors = [];
  if (form.name.length < 2 || form.name.length > 100) errors.push('Name must be between 2 and 100 characters.');
  if (!isEmail(form.email)) errors.push('Please enter a valid email address.');
  if (pass !== password(req.body.password_confirm)) errors.push('Passwords do not match.');
  if (passwordProblem(pass)) errors.push(passwordProblem(pass));
  if (!errors.length && await db.one('SELECT 1 FROM users WHERE email = $1', [form.email])) {
    errors.push('An account with this email already exists.');
  }
  if (errors.length) throw new HttpError(422, errors.join(' '), { errors });

  await db.query(
    'INSERT INTO users (name, email, password, phone, address, city) VALUES ($1,$2,$3,$4,$5,$6)',
    [form.name, form.email, await bcrypt.hash(pass, ROUNDS), form.phone || null, form.address || null, form.city || null],
  );
  res.status(201).json({ success: true, message: 'Your MotoSync account has been created. Please sign in.' });
};

async function authenticate(req, adminOnly) {
  const email = str(req.body.email, 151).toLowerCase();
  const pass = password(req.body.password);
  if (!isEmail(email)) throw new HttpError(422, 'Please enter a valid email address.');
  if (!pass) throw new HttpError(422, 'Please enter your password.');

  const user = await db.one(`SELECT ${PUBLIC}, password, token_version FROM users WHERE email = $1`, [email]);
  const ok = await bcrypt.compare(pass, user ? user.password : DUMMY_HASH);
  if (!user || !ok) throw new HttpError(401, 'Invalid email or password.');
  if (user.status !== 'active') throw new HttpError(403, 'Your account is not active. Please contact MotoSync support.');
  if (adminOnly && user.role !== 'admin') throw new HttpError(403, 'This login is restricted to administrator accounts.');

  const token = signToken(user);
  delete user.password;
  delete user.token_version;
  return { success: true, message: 'Login successful.', token, user };
}

exports.login = async (req, res) => res.json(await authenticate(req, false));
exports.adminLogin = async (req, res) => res.json(await authenticate(req, true));

exports.logout = async (req, res) => {
  // Invalidates every token issued to this user.
  await db.query('UPDATE users SET token_version = token_version + 1 WHERE id = $1', [req.user.id]);
  res.json({ success: true });
};

exports.me = async (req, res) => res.json({ success: true, user: req.user });

exports.updateProfile = async (req, res) => {
  const name = str(req.body.name, 101);
  const next = password(req.body.new_password);
  const errors = [];
  if (name.length < 2 || name.length > 100) errors.push('Name must be between 2 and 100 characters.');
  if (next && passwordProblem(next)) errors.push(passwordProblem(next));
  if (next !== password(req.body.confirm_password)) errors.push('New passwords do not match.');
  if (errors.length) throw new HttpError(422, errors.join(' '), { errors });

  const user = await db.one(
    `UPDATE users SET name = $1, phone = $2, address = $3, city = $4,
       password = COALESCE($5, password), token_version = token_version + $6
     WHERE id = $7 RETURNING ${PUBLIC}, token_version`,
    [name, str(req.body.phone, 25) || null, str(req.body.address) || null, str(req.body.city, 100) || null,
      next ? await bcrypt.hash(next, ROUNDS) : null, next ? 1 : 0, req.user.id],
  );
  const token = signToken(user);
  delete user.token_version;
  res.json({ success: true, message: 'Your profile has been updated successfully.', token, user });
};
