const router = require('express').Router();
const c = require('../controllers/compatibilityController');
const { wrap } = require('../utils/helpers');

for (const name of ['makes', 'models', 'years', 'engines', 'transmissions', 'vehicles', 'products', 'check']) {
  router.get(`/${name}`, wrap(c[name]));
}

module.exports = router;
