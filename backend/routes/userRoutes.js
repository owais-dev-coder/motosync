// Everything here needs a signed-in user.
const router = require('express').Router();
const cart = require('../controllers/cartController');
const wishlist = require('../controllers/wishlistController');
const garage = require('../controllers/garageController');
const orders = require('../controllers/orderController');
const reviews = require('../controllers/reviewController');
const { requireAuth } = require('../middleware/auth');
const { wrap } = require('../utils/helpers');

router.use(['/counts', '/cart', '/wishlist', '/garage', '/orders', '/reviews'], requireAuth);

router.get('/counts', wrap(cart.counts));
router.get('/cart', wrap(cart.get));
router.post('/cart', wrap(cart.add));
router.put('/cart/:productId', wrap(cart.update));
router.delete('/cart/:productId', wrap(cart.remove));
router.delete('/cart', wrap(cart.clear));

router.get('/wishlist', wrap(wishlist.get));
router.post('/wishlist/toggle', wrap(wishlist.toggle));
router.delete('/wishlist/:productId', wrap(wishlist.remove));

router.get('/garage', wrap(garage.list));
router.post('/garage', wrap(garage.save));
router.put('/garage/:id/default', wrap(garage.setDefault));
router.delete('/garage/:id', wrap(garage.remove));

router.post('/orders', wrap(orders.checkout));
router.get('/orders', wrap(orders.list));
router.get('/orders/:number', wrap(orders.show));

router.post('/reviews', wrap(reviews.create));

module.exports = router;
