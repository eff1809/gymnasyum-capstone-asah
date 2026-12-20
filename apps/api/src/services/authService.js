const crypto = require('node:crypto')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const pool = require('../config/database')

const createAuthError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const login = async (email, password) => {
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || password.length === 0) {
    throw createAuthError(400, 'VALIDATION_ERROR', 'Email dan password wajib diisi')
  }

  const normalizedEmail = email.trim().toLowerCase()

  const result = await pool.query(
    `SELECT id, name, email, password_hash, role, is_active
     FROM users
     WHERE LOWER(email) = LOWER($1)
     LIMIT 1`,
    [normalizedEmail]
  )

  if (result.rows.length === 0) {
    throw createAuthError(401, 'INVALID_CREDENTIALS', 'Email atau password salah')
  }

  const user = result.rows[0]

  const isPasswordValid = await bcrypt.compare(password, user.password_hash)

  if (!isPasswordValid) {
    throw createAuthError(401, 'INVALID_CREDENTIALS', 'Email atau password salah')
  }

  if (!user.is_active) {
    throw createAuthError(403, 'ACCOUNT_DISABLED', 'Akun pengguna tidak aktif')
  }

  const jwtSecret = process.env.JWT_SECRET
  if (!jwtSecret || !jwtSecret.trim()) {
    throw createAuthError(500, 'INTERNAL_SERVER_ERROR', 'Konfigurasi JWT_SECRET tidak tersedia')
  }

  const expiresIn = process.env.JWT_EXPIRES_IN || '1d'

  const token = jwt.sign(
    {},
    jwtSecret,
    {
      algorithm: 'HS256',
      subject: String(user.id),
      jwtid: crypto.randomUUID(),
      expiresIn
    }
  )

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      is_active: user.is_active
    }
  }
}


const logout = async (userId, jti, exp) => {
  await pool.query(
    `INSERT INTO revoked_tokens (jti, user_id, expires_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (jti) DO NOTHING`,
    [jti, userId, new Date(exp * 1000)]
  )
}

const cleanupRevokedTokens = async () => {
  const result = await pool.query(
    `DELETE FROM revoked_tokens
     WHERE expires_at <= NOW()`
  )

  return result.rowCount || 0
}

module.exports = {
  login,
  logout,
  cleanupRevokedTokens
}
