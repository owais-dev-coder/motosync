const { rateLimit } = require('express-rate-limit');

const limiter = (limit, minutes, message, extra = {}) => rateLimit({
  windowMs: minutes * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { success: false, message },
  ...extra,
});

module.exports = {
  // Only failed logins count towards the limit.
  loginLimiter: limiter(5, 15, 'Too many login attempts. Please try again in 15 minutes.', { skipSuccessfulRequests: true }),
  registerLimiter: limiter(10, 60, 'Too many accounts created from this address. Try again later.'),
  contactLimiter: limiter(10, 15, 'Too many messages. Please try again later.'),
  apiLimiter: limiter(600, 15, 'Too many requests. Please slow down.'),
};
