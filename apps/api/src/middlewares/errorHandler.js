const notFoundHandler = (req, res) => {
  return res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found`
    }
  })
}

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err)
  }

  const isProduction = process.env.NODE_ENV === 'production'
  const statusCode = err.statusCode || err.status || 500
  const code = err.code || (statusCode === 400 ? 'BAD_REQUEST' : 'INTERNAL_SERVER_ERROR')
  const message = statusCode >= 500 && isProduction
    ? 'Internal server error'
    : (err.message || 'Internal server error')

  if (!isProduction && err.stack) {
    console.error(err.stack)
  } else {
    console.error(`Error ${statusCode} [${code}]: ${message}`)
  }

  return res.status(statusCode).json({
    success: false,
    error: {
      code,
      message
    }
  })
}

module.exports = {
  notFoundHandler,
  errorHandler
}
