const router = require('express').Router();
const c = require('../controllers/productApiController');
const upload = require('../middleware/upload');
const { wrap } = require('../utils/helpers');

router.get('/', wrap(c.list));
router.get('/:id', wrap(c.show));
router.post('/', c.requireApiKey, upload.single('image_file'), wrap(c.create));

module.exports = router;
