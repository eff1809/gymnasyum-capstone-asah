const pool = require('../config/database')

const createHttpError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const mapStockMovementDatabaseError = (error) => {
  if (error.code === '23503') {
    return createHttpError(
      400,
      'INVALID_REFERENCE',
      'Referensi produk, user, atau pembelian tidak valid'
    )
  }

  if (error.code === '23514') {
    if (error.constraint === 'chk_stock_movements_stock') {
      return createHttpError(
        400,
        'INSUFFICIENT_STOCK',
        'Stok produk tidak mencukupi untuk melakukan pengurangan stok'
      )
    }

    return createHttpError(
      400,
      'INVALID_STOCK_MOVEMENT_DATA',
      'Data pergerakan stok tidak memenuhi aturan validasi database'
    )
  }

  return error
}

const STOCK_MOVEMENT_SELECT_FIELDS = `
  sm.id,
  sm.product_id,
  p.name AS product_name,
  p.unit AS product_unit,
  sm.user_id,
  u.name AS user_name,
  sm.purchase_id,
  pu.purchase_number,
  sm.movement_type,
  sm.quantity,
  sm.stock_before,
  sm.stock_after,
  sm.notes,
  sm.created_at
`

const getAllStockMovements = async (filters = {}) => {
  const conditions = []
  const values = []

  if (filters.product_id) {
    values.push(filters.product_id)
    conditions.push(`sm.product_id = $${values.length}`)
  }

  if (filters.user_id) {
    values.push(filters.user_id)
    conditions.push(`sm.user_id = $${values.length}`)
  }

  if (filters.purchase_id) {
    values.push(filters.purchase_id)
    conditions.push(`sm.purchase_id = $${values.length}`)
  }

  if (filters.movement_type) {
    values.push(filters.movement_type)
    conditions.push(`sm.movement_type = $${values.length}`)
  }

  if (filters.start_date) {
    values.push(filters.start_date)
    conditions.push(`sm.created_at >= $${values.length}`)
  }

  if (filters.end_date) {
    values.push(filters.end_date)
    conditions.push(`sm.created_at <= $${values.length}`)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const result = await pool.query(
    `SELECT ${STOCK_MOVEMENT_SELECT_FIELDS}
     FROM stock_movements sm
     INNER JOIN products p ON p.id = sm.product_id
     INNER JOIN users u ON u.id = sm.user_id
     LEFT JOIN purchases pu ON pu.id = sm.purchase_id
     ${whereClause}
     ORDER BY sm.created_at DESC`,
    values
  )

  return result.rows
}

const getStockMovementById = async (stockMovementId) => {
  const result = await pool.query(
    `SELECT ${STOCK_MOVEMENT_SELECT_FIELDS}
     FROM stock_movements sm
     INNER JOIN products p ON p.id = sm.product_id
     INNER JOIN users u ON u.id = sm.user_id
     LEFT JOIN purchases pu ON pu.id = sm.purchase_id
     WHERE sm.id = $1
     LIMIT 1`,
    [stockMovementId]
  )

  if (result.rows.length === 0) {
    throw createHttpError(
      404,
      'STOCK_MOVEMENT_NOT_FOUND',
      'Riwayat pergerakan stok tidak ditemukan'
    )
  }

  return result.rows[0]
}

const createStockMovement = async (
  { product_id, movement_type, quantity, notes = null },
  userId
) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    // Kunci baris produk agar tidak terjadi race condition pada stok
    const productResult = await client.query(
      `SELECT id, name, unit, stock, is_active
       FROM products
       WHERE id = $1
       FOR UPDATE`,
      [product_id]
    )

    if (productResult.rows.length === 0) {
      throw createHttpError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan')
    }

    const product = productResult.rows[0]

    if (!product.is_active) {
      throw createHttpError(
        400,
        'PRODUCT_INACTIVE',
        `Produk "${product.name}" sudah tidak aktif dan tidak dapat diubah stoknya`
      )
    }

    const stockBefore = Number(product.stock)
    const qty = Number(quantity)
    let stockAfter = stockBefore

    if (movement_type === 'IN') {
      stockAfter = stockBefore + qty
    } else if (movement_type === 'OUT') {
      stockAfter = stockBefore - qty
    } else if (movement_type === 'ADJUSTMENT') {
      stockAfter = stockBefore + qty
    }

    if (stockAfter < 0) {
      throw createHttpError(
        400,
        'INSUFFICIENT_STOCK',
        `Stok produk "${product.name}" tidak mencukupi (stok saat ini: ${stockBefore})`
      )
    }

    const normalizedNotes =
      typeof notes === 'string' && notes.trim() === '' ? null : notes

    // 1. Update stok terkini pada tabel products
    await client.query(
      `UPDATE products
       SET stock = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [stockAfter, product_id]
    )

    // 2. Catat riwayat ke tabel stock_movements
    const insertResult = await client.query(
      `INSERT INTO stock_movements (
         product_id,
         user_id,
         purchase_id,
         movement_type,
         quantity,
         stock_before,
         stock_after,
         notes
       )
       VALUES ($1, $2, NULL, $3, $4, $5, $6, $7)
       RETURNING id, product_id, user_id, purchase_id, movement_type, quantity, stock_before, stock_after, notes, created_at`,
      [
        product_id,
        userId,
        movement_type,
        qty,
        stockBefore,
        stockAfter,
        normalizedNotes
      ]
    )

    const userResult = await client.query(
      `SELECT name FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...insertResult.rows[0],
      product_name: product.name,
      product_unit: product.unit,
      user_name: userResult.rows[0]?.name || null,
      purchase_number: null
    }
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    throw mapStockMovementDatabaseError(error)
  } finally {
    client.release()
  }
}

const getCurrentStocks = async () => {
  const result = await pool.query(
    `SELECT
       p.id,
       p.category_id,
       c.name AS category_name,
       p.name,
       p.unit,
       p.stock,
       p.minimum_stock,
       p.is_active,
       p.updated_at
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     ORDER BY p.name ASC`
  )

  return result.rows
}

module.exports = {
  getAllStockMovements,
  getStockMovementById,
  createStockMovement,
  getCurrentStocks
}