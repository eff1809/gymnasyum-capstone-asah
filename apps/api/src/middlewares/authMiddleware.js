const jwt = require('jsonwebtoken')
const pool = require('../config/database')

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const createHttpError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const extractBearerToken = (authorizationHeader) => {
  if (typeof authorizationHeader !== 'string') {
    return null
  }

  const parts = authorizationHeader.trim().split(/\s+/)
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    return null
  }

  return parts[1]
}

const authenticateToken = async (req, res, next) => {
  try {
    const token = extractBearerToken(req.headers.authorization)
    if (!token) {
      return next(createHttpError(401, 'AUTH_TOKEN_REQUIRED', 'Token autentikasi diperlukan'))
    }

    const jwtSecret = process.env.JWT_SECRET
    if (!jwtSecret || !jwtSecret.trim()) {
      return next(createHttpError(500, 'INTERNAL_SERVER_ERROR', 'Konfigurasi JWT_SECRET tidak tersedia'))
    }

    let decoded
    try {
      decoded = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] })
    } catch {
      return next(createHttpError(401, 'INVALID_TOKEN', 'Token autentikasi tidak valid atau kedaluwarsa'))
    }
    
    if (
      !decoded ||
      typeof decoded.sub !== 'string' ||
      !UUID_REGEX.test(decoded.sub) ||
      typeof decoded.jti !== 'string' ||
      !UUID_REGEX.test(decoded.jti) ||
      typeof decoded.exp !== 'number' ||
      !Number.isFinite(decoded.exp)
    ) {
      return next(createHttpError(401, 'INVALID_TOKEN', 'Token autentikasi tidak valid'))
    }

    const revokedToken = await pool.query(
      `SELECT 1
      FROM revoked_tokens
      WHERE jti = $1
      LIMIT 1`,
      [decoded.jti]
    )

    if (revokedToken.rows.length > 0) {
      return next(createHttpError(401, 'INVALID_TOKEN', 'Token autentikasi tidak valid atau telah dicabut'))
    }

    const result = await pool.query(
      `SELECT id, name, email, role, is_active, created_at, updated_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [decoded.sub]
    )

    if (result.rows.length === 0) {
      return next(createHttpError(401, 'INVALID_TOKEN', 'Token autentikasi tidak valid'))
    }

    const user = result.rows[0]

    if (!user.is_active) {
      return next(createHttpError(403, 'ACCOUNT_DISABLED', 'Akun pengguna tidak aktif'))
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active,
      created_at: user.created_at,
      updated_at: user.updated_at
    }

    req.token = {
      jti: decoded.jti,
      exp: decoded.exp
    }

    return next()
  } catch (error) {
    return next(error)
  }
}

const authorizeRoles = (...allowedRoles) => {
  const roles = allowedRoles.flat()

  return (req, res, next) => {
    if (!req.user) {
      return next(createHttpError(401, 'AUTHENTICATION_REQUIRED', 'Autentikasi diperlukan'))
    }

    if (!roles.includes(req.user.role)) {
      return next(createHttpError(403, 'FORBIDDEN', 'Anda tidak memiliki izin untuk mengakses resource ini'))
    }

    return next()
  }
}

module.exports = {
  authenticateToken,
  authorizeRoles
}
