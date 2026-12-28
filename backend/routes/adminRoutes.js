const router = require('express').Router();
const c = require('../controllers/adminController');
const { requireAdmin } = require('../middleware/auth');
const { wrap } = require('../utils/helpers');

router.use(requireAdmin);

router.get('/dashboard', wrap(c.dashboard));

router.route('/products').get(wrap(c.products)).post(wrap(c.createProduct));
router.route('/products/:id').get(wrap(c.product)).put(wrap(c.updateProduct)).delete(wrap(c.deleteProduct));

router.route('/categories').get(wrap(c.categories)).post(wrap(c.saveCategory));
router.route('/categories/:id').put(wrap(c.saveCategory)).delete(wrap(c.deleteCategory));

router.route('/vehicles').get(wrap(c.vehicles)).post(wrap(c.saveVehicle));
router.route('/vehicles/:id').put(wrap(c.saveVehicle)).delete(wrap(c.deleteVehicle));

router.route('/compatibility').get(wrap(c.compatibility)).post(wrap(c.saveCompatibility));
router.route('/compatibility/:id').put(wrap(c.saveCompatibility)).delete(wrap(c.deleteCompatibility));

router.get('/users', wrap(c.users));
router.put('/users/:id', wrap(c.updateUser));

router.get('/orders', wrap(c.orders));
router.route('/orders/:id').get(wrap(c.order)).put(wrap(c.updateOrder));

router.get('/reviews', wrap(c.reviews));
router.route('/reviews/:id').put(wrap(c.updateReview)).delete(wrap(c.deleteReview));

router.get('/inventory', wrap(c.inventory));
router.put('/inventory/:id', wrap(c.updateInventory));

module.exports = router;
