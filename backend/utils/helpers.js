const fs = require('fs');
const path = require('path');

const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'products');

class HttpError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

/** Forwards errors from async route handlers to the error middleware. */
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const str = (value, max = 255) =>
  (typeof value === 'string' || typeof value === 'number' ? String(value).trim().slice(0, max) : '');

/** Positive 32-bit integer or null. */
const posInt = (value) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
};

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) && value.length <= 150;

/** Relative or https image URL for a product, or null when the file does not exist. */
function imageUrl(image) {
  const value = str(image);
  if (!value) return null;
  if (/^https:\/\//i.test(value)) return value;
  const file = path.basename(value);
  return fs.existsSync(path.join(UPLOAD_DIR, file)) ? `/uploads/products/${encodeURIComponent(file)}` : null;
}
const withImage = (row) => ({ ...row, image_url: imageUrl(row.image) });

const shippingFor = (subtotal) => (subtotal === 0 || subtotal >= 15000 ? 0 : 250);

module.exports = { HttpError, wrap, str, posInt, isEmail, imageUrl, withImage, shippingFor, UPLOAD_DIR };
