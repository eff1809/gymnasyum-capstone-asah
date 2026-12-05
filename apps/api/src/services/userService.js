
const bcrypt = require('bcrypt')
const pool = require('../config/database')

const BCRYPT_SALT_ROUNDS = 12

const createHttpError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const getAllUsers = async () => {
  const result = await pool.query(
    `SELECT id, name, email, role, is_active, created_at, updated_at
     FROM users
     ORDER BY created_at DESC`
  )

  return result.rows
}

const getUserById = async (userId) => {
  const result = await pool.query(
    `SELECT id, name, email, role, is_active, created_at, updated_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [userId]
  )

  if (result.rows.length === 0) {
    throw createHttpError(404, 'USER_NOT_FOUND', 'Pengguna tidak ditemukan')
  }

  return result.rows[0]
}

const createStaffUser = async ({ name, email, password }) => {
  const normalizedEmail = email.toLowerCase()

  const existingUser = await pool.query(
    `SELECT id
     FROM users
     WHERE LOWER(email) = LOWER($1)
     LIMIT 1`,
    [normalizedEmail]
  )

  if (existingUser.rows.length > 0) {
    throw createHttpError(409, 'EMAIL_ALREADY_EXISTS', 'Email sudah terdaftar')
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS)

  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'STAFF', TRUE)
       RETURNING id, name, email, role, is_active, created_at, updated_at`,
      [name, normalizedEmail, passwordHash]
    )

    return result.rows[0]
  } catch (error) {
    // Menangani kemungkinan konflik email akibat race condition
    if (error.code === '23505') {
      throw createHttpError(409, 'EMAIL_ALREADY_EXISTS', 'Email sudah terdaftar')
    }

    throw error
  }
}


const updateUserStatus = async (userId, isActive, currentAdminId) => {
  if (typeof isActive !== 'boolean') {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Field is_active harus berupa boolean (true/false)'
    )
  }

  if (userId === currentAdminId && isActive === false) {
    throw createHttpError(
      400,
      'CANNOT_DISABLE_SELF',
      'Anda tidak dapat menonaktifkan akun sendiri'
    )
  }

  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    // Mengunci seluruh ADMIN yang sedang aktif
    const activeAdminsResult = await client.query(
      `SELECT id
       FROM users
       WHERE role = 'ADMIN'
         AND is_active = TRUE
       ORDER BY id
       FOR UPDATE`
    )

    // Mengambil dan mengunci pengguna yang akan diubah
    const targetResult = await client.query(
      `SELECT id, role, is_active
       FROM users
       WHERE id = $1
       FOR UPDATE`,
      [userId]
    )

    if (targetResult.rows.length === 0) {
      throw createHttpError(
        404,
        'USER_NOT_FOUND',
        'Pengguna tidak ditemukan'
      )
    }

    const targetUser = targetResult.rows[0]

    // Mencegah penonaktifan ADMIN aktif terakhir
    if (
      targetUser.role === 'ADMIN' &&
      targetUser.is_active === true &&
      isActive === false &&
      activeAdminsResult.rows.length <= 1
    ) {
      throw createHttpError(
        400,
        'LAST_ACTIVE_ADMIN',
        'Tidak dapat menonaktifkan ADMIN aktif terakhir'
      )
    }

    const result = await client.query(
      `UPDATE users
       SET is_active = $1,
           updated_at = NOW()
       WHERE id = $2
       RETURNING id, name, email, role, is_active, created_at, updated_at`,
      [isActive, userId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return result.rows[0]
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    throw error
  } finally {
    client.release()
  }
}

module.exports = {
  getAllUsers,
  getUserById,
  createStaffUser,
  updateUserStatus
}
