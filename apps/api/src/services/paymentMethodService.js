const pool = require('../config/database')

const createHttpError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const mapPaymentMethodDatabaseError = (error) => {
  if (
    error.code === '23505' &&
    (error.constraint === 'uq_payment_methods_name' ||
      error.constraint === 'uq_payment_methods_name_ci')
  ) {
    return createHttpError(
      409,
      'PAYMENT_METHOD_ALREADY_EXISTS',
      'Nama metode pembayaran sudah terdaftar'
    )
  }

  if (error.code === '23503') {
    return createHttpError(
      409,
      'PAYMENT_METHOD_IN_USE',
      'Metode pembayaran tidak dapat dihapus permanen karena masih digunakan pada data transaksi'
    )
  }

  return error
}

const PAYMENT_METHOD_SELECT_FIELDS = `
  pm.id,
  pm.name,
  pm.description,
  pm.is_active,
  pm.created_at,
  pm.updated_at,
  COUNT(t.id)::INT AS total_transactions
`

const getAllPaymentMethods = async (filters = {}) => {
  const conditions = []
  const values = []

  if (typeof filters.is_active === 'boolean') {
    values.push(filters.is_active)
    conditions.push(`pm.is_active = $${values.length}`)
  }

  if (filters.search && filters.search.trim()) {
    values.push(`%${filters.search.trim()}%`)
    conditions.push(
      `(pm.name ILIKE $${values.length} OR pm.description ILIKE $${values.length})`
    )
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const result = await pool.query(
    `SELECT ${PAYMENT_METHOD_SELECT_FIELDS}
     FROM payment_methods pm
     LEFT JOIN transactions t ON t.payment_method_id = pm.id
     ${whereClause}
     GROUP BY pm.id
     ORDER BY pm.name ASC`,
    values
  )

  return result.rows
}

const getPaymentMethodById = async (paymentMethodId) => {
  const result = await pool.query(
    `SELECT ${PAYMENT_METHOD_SELECT_FIELDS}
     FROM payment_methods pm
     LEFT JOIN transactions t ON t.payment_method_id = pm.id
     WHERE pm.id = $1
     GROUP BY pm.id
     LIMIT 1`,
    [paymentMethodId]
  )

  if (result.rows.length === 0) {
    throw createHttpError(
      404,
      'PAYMENT_METHOD_NOT_FOUND',
      'Metode pembayaran tidak ditemukan'
    )
  }

  return result.rows[0]
}

const createPaymentMethod = async ({ name, description = null, is_active = true }) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const normalizedName = name.trim()

    const existingResult = await client.query(
      `SELECT id
       FROM payment_methods
       WHERE LOWER(name) = LOWER($1)
       LIMIT 1`,
      [normalizedName]
    )

    if (existingResult.rows.length > 0) {
      throw createHttpError(
        409,
        'PAYMENT_METHOD_ALREADY_EXISTS',
        'Nama metode pembayaran sudah terdaftar'
      )
    }

    const normalizedDescription =
      typeof description === 'string' && description.trim() === '' ? null : description

    const insertResult = await client.query(
      `INSERT INTO payment_methods (name, description, is_active)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, is_active, created_at, updated_at`,
      [normalizedName, normalizedDescription, is_active]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...insertResult.rows[0],
      total_transactions: 0
    }
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    if (error.code === '23505') {
      throw createHttpError(
        409,
        'PAYMENT_METHOD_ALREADY_EXISTS',
        'Nama metode pembayaran sudah terdaftar'
      )
    }

    throw mapPaymentMethodDatabaseError(error)
  } finally {
    client.release()
  }
}

const updatePaymentMethod = async (paymentMethodId, payload) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingResult = await client.query(
      `SELECT id, name, description, is_active
       FROM payment_methods
       WHERE id = $1
       FOR UPDATE`,
      [paymentMethodId]
    )

    if (existingResult.rows.length === 0) {
      throw createHttpError(
        404,
        'PAYMENT_METHOD_NOT_FOUND',
        'Metode pembayaran tidak ditemukan'
      )
    }

    const current = existingResult.rows[0]
    const nextName = payload.name ? payload.name.trim() : current.name

    if (payload.name && nextName.toLowerCase() !== current.name.toLowerCase()) {
      const dupResult = await client.query(
        `SELECT id
         FROM payment_methods
         WHERE LOWER(name) = LOWER($1)
           AND id <> $2
         LIMIT 1`,
        [nextName, paymentMethodId]
      )

      if (dupResult.rows.length > 0) {
        throw createHttpError(
          409,
          'PAYMENT_METHOD_ALREADY_EXISTS',
          'Nama metode pembayaran sudah terdaftar'
        )
      }
    }

    let nextDescription = current.description
    if (Object.prototype.hasOwnProperty.call(payload, 'description')) {
      nextDescription =
        typeof payload.description === 'string' && payload.description.trim() === ''
          ? null
          : payload.description
    }

    const updatedResult = await client.query(
      `UPDATE payment_methods
       SET name = $1,
           description = $2,
           is_active = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING id, name, description, is_active, created_at, updated_at`,
      [
        nextName,
        nextDescription,
        payload.is_active ?? current.is_active,
        paymentMethodId
      ]
    )

    const countResult = await client.query(
      `SELECT COUNT(*)::INT AS total_transactions
       FROM transactions
       WHERE payment_method_id = $1`,
      [paymentMethodId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...updatedResult.rows[0],
      total_transactions: countResult.rows[0].total_transactions
    }
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    if (error.code === '23505') {
      throw createHttpError(
        409,
        'PAYMENT_METHOD_ALREADY_EXISTS',
        'Nama metode pembayaran sudah terdaftar'
      )
    }

    throw mapPaymentMethodDatabaseError(error)
  } finally {
    client.release()
  }
}

/**
 * Menghapus atau menonaktifkan metode pembayaran sesuai aturan relasi database:
 * - Jika sudah pernah digunakan di tabel transactions -> Dinonaktifkan (is_active = FALSE)
 * - Jika belum pernah digunakan -> Dihapus permanen (DELETE)
 */
const deletePaymentMethod = async (paymentMethodId) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingResult = await client.query(
      `SELECT id, name, description, is_active, created_at, updated_at
       FROM payment_methods
       WHERE id = $1
       FOR UPDATE`,
      [paymentMethodId]
    )

    if (existingResult.rows.length === 0) {
      throw createHttpError(
        404,
        'PAYMENT_METHOD_NOT_FOUND',
        'Metode pembayaran tidak ditemukan'
      )
    }

    const relationResult = await client.query(
      `SELECT COUNT(*)::INT AS total_transactions
       FROM transactions
       WHERE payment_method_id = $1`,
      [paymentMethodId]
    )

    const totalTransactions = relationResult.rows[0].total_transactions

    if (totalTransactions > 0) {
      const deactivatedResult = await client.query(
        `UPDATE payment_methods
         SET is_active = FALSE,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id, name, description, is_active, created_at, updated_at`,
        [paymentMethodId]
      )

      await client.query('COMMIT')
      transactionStarted = false

      return {
        action: 'DEACTIVATED',
        message: `Metode pembayaran dinonaktifkan karena masih terkait dengan ${totalTransactions} transaksi`,
        payment_method: {
          ...deactivatedResult.rows[0],
          total_transactions: totalTransactions
        }
      }
    }

    const deletedResult = await client.query(
      `DELETE FROM payment_methods
       WHERE id = $1
       RETURNING id, name, description, is_active, created_at, updated_at`,
      [paymentMethodId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      action: 'DELETED',
      message: 'Metode pembayaran berhasil dihapus secara permanen',
      payment_method: {
        ...deletedResult.rows[0],
        total_transactions: 0
      }
    }
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    throw mapPaymentMethodDatabaseError(error)
  } finally {
    client.release()
  }
}

module.exports = {
  getAllPaymentMethods,
  getPaymentMethodById,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod
}