function errorHandler(error, req, res, next) {
  console.error(error);

  res.status(error.status || 500).json({
    error: {
      code: error.code || 'INTERNAL_SERVER_ERROR',
      message: error.status ? error.message : 'An unexpected server error occurred.',
    },
  });
}

module.exports = errorHandler;
