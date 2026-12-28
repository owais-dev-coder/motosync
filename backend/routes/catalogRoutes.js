const router = require('express').Router();
const c = require('../controllers/catalogController');
const { optionalAuth } = require('../middleware/auth');
const { contactLimiter } = require('../middleware/rateLimit');
const { wrap } = require('../utils/helpers');

router.get('/home', wrap(c.home));
router.get('/categories', wrap(c.categories));
router.get('/categories/:slug', wrap(c.category));
router.get('/shop', wrap(c.shop));
router.get('/shop/filters', wrap(c.filters));
router.get('/shop/product/:slug', optionalAuth, wrap(c.productBySlug));
router.get('/compare', wrap(c.compare));
router.post('/contact', contactLimiter, wrap(c.contact));

module.exports = router;
