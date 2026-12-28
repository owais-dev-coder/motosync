const notFound = (req, res) => res.status(404).json({ success: false, message: 'Route not found.' });

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err.status && err.status < 500) {
    return res.status(err.status).json({ success: false, message: err.expose === false ? 'Bad request.' : err.message, ...err.extra });
  }
  if (err.code === '23505') return res.status(409).json({ success: false, message: 'That record already exists (duplicate value).' });
  if (err.code === '23503') return res.status(409).json({ success: false, message: 'This record is linked to other data and cannot be changed.' });
  if (['22001', '22003', '22P02', '23514'].includes(err.code)) {
    return res.status(422).json({ success: false, message: 'One of the values is too long or out of range.' });
  }
  if (err.name === 'MulterError') return res.status(422).json({ success: false, message: 'Image upload failed. The maximum size is 2 MB.' });
  console.error(err);
  res.status(500).json({ success: false, message: 'Something went wrong on the server.' });
}

module.exports = { notFound, errorHandler };
