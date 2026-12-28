const router = require('express').Router();
const c = require('../controllers/authController');
const { requireAuth } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimit');
const { wrap } = require('../utils/helpers');

router.post('/register', registerLimiter, wrap(c.register));
router.post('/login', loginLimiter, wrap(c.login));
router.post('/admin-login', loginLimiter, wrap(c.adminLogin));
router.post('/logout', requireAuth, wrap(c.logout));
router.get('/me', requireAuth, wrap(c.me));
router.put('/profile', requireAuth, wrap(c.updateProfile));

module.exports = router;
