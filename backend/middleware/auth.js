const jwt = require('jsonwebtoken');
const db = require('../db');
const { wrap, HttpError } = require('../utils/helpers');

const RENEW_AFTER_SECONDS = 15 * 60;

const signToken = (user) =>
  jwt.sign({ sub: String(user.id), ver: user.token_version }, process.env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: process.env.JWT_EXPIRES_IN || '2h',
  });

/** Loads the user for a Bearer token. Role and status always come from the database. */
async function userFromRequest(req, res) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
  const user = await db.one(
    'SELECT id, name, email, phone, address, city, role, status, token_version FROM users WHERE id = $1',
    [payload.sub],
  );
  if (!user || user.status !== 'active' || user.token_version !== payload.ver) return null;

  // Sliding session: active users get a fresh token.
  if (Date.now() / 1000 - payload.iat > RENEW_AFTER_SECONDS) res.set('X-Refresh-Token', signToken(user));
  delete user.token_version;
  return user;
}

const optionalAuth = wrap(async (req, res, next) => {
  req.user = await userFromRequest(req, res);
  next();
});

const requireAuth = wrap(async (req, res, next) => {
  req.user = await userFromRequest(req, res);
  if (!req.user) throw new HttpError(401, 'Please sign in to continue.');
  next();
});

const requireAdmin = [requireAuth, (req, res, next) => {
  if (req.user.role !== 'admin') return next(new HttpError(403, 'Administrator access is required.'));
  next();
}];

module.exports = { signToken, optionalAuth, requireAuth, requireAdmin };
