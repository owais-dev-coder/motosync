const multer = require('multer');

// Kept in memory until the API key and fields have been checked.
module.exports = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 30 } });
