const crypto = require('crypto')
const pool = require('../config/database')

const createHttpError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const mapPurchaseDatabaseError = (error) => {
  if (error.code === '23505') {
    if (error.constraint === 'uq_purchases_number') {
      return createHttpError(
        409,
        'PURCHASE_NUMBER_ALREADY_EXISTS',
        'Nomor pembelian sudah terdaftar'
      )
    }

    if (error.constraint === 'uq_purchase_items_product') {
      return createHttpError(
        409,
        'DUPLICATE_PURCHASE_ITEM',
        'Produk yang sama tidak boleh duplikat dalam satu pembelian'
      )
    }
  }

  if (error.code === '23503') {
    return createHttpError(
      400,
      'INVALID_REFERENCE',
      'Referensi user, metode pembayaran, atau produk tidak valid'
    )
  }

  return error
}

const generatePurchaseNumber = () => {
  const now = new Date()
  const yyyy = now.getUTCFullYear()
  const mm = String(now.getUTCMonth() + 1).padStart(2, '0')
  const dd = String(now.getUTCDate()).padStart(2, '0')
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `PO-${yyyy}${mm}${dd}-${suffix}`
}

const calculateSubtotal = (quantity, unitPrice) => {
  // Menghindari floating-point drift agar selalu tepat sesuai NUMERIC(12,2)
  const priceInCents = Math.round(Number(unitPrice) * 100)
  return Number(((quantity * priceInCents) / 100).toFixed(2))
}

const applyStockIncreaseForCompletedPurchase = async (client, purchase, items, actorUserId) => {
  for (const item of items) {
    const productResult = await client.query(
      `SELECT id, name, stock, is_active
       FROM products
       WHERE id = $1
       FOR UPDATE`,
      [item.product_id]
    )

    if (productResult.rows.length === 0) {
      throw createHttpError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan')
    }

    const product = productResult.rows[0]

    if (!product.is_active) {
      throw createHttpError(
        400,
        'PRODUCT_INACTIVE',
        `Produk "${product.name}" sudah tidak aktif dan tidak dapat dibeli`
      )
    }

    const stockBefore = Number(product.stock)
    const stockAfter = stockBefore + Number(item.quantity)

    await client.query(
      `UPDATE products
       SET stock = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [stockAfter, item.product_id]
    )

    await client.query(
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
       VALUES ($1, $2, $3, 'IN', $4, $5, $6, $7)`,
      [
        item.product_id,
        actorUserId,
        purchase.id,
        item.quantity,
        stockBefore,
        stockAfter,
        `Pembelian stok (${purchase.purchase_number})`
      ]
    )
  }
}

const PURCHASE_SELECT_FIELDS = `
  pu.id,
  pu.purchase_number,
  pu.user_id,
  u.name AS user_name,
  pu.payment_method_id,
  pm.name AS payment_method_name,
  pu.total_amount,
  pu.status,
  pu.purchase_date,
  pu.created_at,
  pu.updated_at,
  COUNT(pi.id)::INT AS total_items
`

const getAllPurchases = async (filters = {}) => {
  const conditions = []
  const values = []

  if (filters.status) {
    values.push(filters.status)
    conditions.push(`pu.status = $${values.length}`)
  }

  if (filters.payment_method_id) {
    values.push(filters.payment_method_id)
    conditions.push(`pu.payment_method_id = $${values.length}`)
  }

  if (filters.user_id) {
    values.push(filters.user_id)
    conditions.push(`pu.user_id = $${values.length}`)
  }

  if (filters.start_date) {
    values.push(filters.start_date)
    conditions.push(`pu.purchase_date >= $${values.length}`)
  }

  if (filters.end_date) {
    values.push(filters.end_date)
    conditions.push(`pu.purchase_date <= $${values.length}`)
  }

  if (filters.search && filters.search.trim()) {
    values.push(`%${filters.search.trim()}%`)
    conditions.push(`pu.purchase_number ILIKE $${values.length}`)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const result = await pool.query(
    `SELECT ${PURCHASE_SELECT_FIELDS}
     FROM purchases pu
     INNER JOIN users u ON u.id = pu.user_id
     INNER JOIN payment_methods pm ON pm.id = pu.payment_method_id
     LEFT JOIN purchase_items pi ON pi.purchase_id = pu.id
     ${whereClause}
     GROUP BY pu.id, u.name, pm.name
     ORDER BY pu.purchase_date DESC, pu.created_at DESC`,
    values
  )

  return result.rows
}

const getPurchaseById = async (purchaseId) => {
  const headerResult = await pool.query(
    `SELECT
       pu.id,
       pu.purchase_number,
       pu.user_id,
       u.name AS user_name,
       pu.payment_method_id,
       pm.name AS payment_method_name,
       pu.total_amount,
       pu.status,
       pu.purchase_date,
       pu.created_at,
       pu.updated_at
     FROM purchases pu
     INNER JOIN users u ON u.id = pu.user_id
     INNER JOIN payment_methods pm ON pm.id = pu.payment_method_id
     WHERE pu.id = $1
     LIMIT 1`,
    [purchaseId]
  )

  if (headerResult.rows.length === 0) {
    throw createHttpError(404, 'PURCHASE_NOT_FOUND', 'Data pembelian tidak ditemukan')
  }

  const itemsResult = await pool.query(
    `SELECT
       pi.id,
       pi.purchase_id,
       pi.product_id,
       p.name AS product_name,
       p.unit AS product_unit,
       pi.quantity,
       pi.unit_price,
       pi.subtotal,
       pi.created_at,
       pi.updated_at
     FROM purchase_items pi
     INNER JOIN products p ON p.id = pi.product_id
     WHERE pi.purchase_id = $1
     ORDER BY pi.created_at ASC`,
    [purchaseId]
  )

  return {
    ...headerResult.rows[0],
    items: itemsResult.rows
  }
}

const createPurchase = async (
  { purchase_number, payment_method_id, status = 'PENDING', purchase_date, items },
  userId
) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    // 1. Validasi metode pembayaran
    const pmResult = await client.query(
      `SELECT id, name, is_active
       FROM payment_methods
       WHERE id = $1
       LIMIT 1`,
      [payment_method_id]
    )

    if (pmResult.rows.length === 0) {
      throw createHttpError(
        404,
        'PAYMENT_METHOD_NOT_FOUND',
        'Metode pembayaran tidak ditemukan'
      )
    }

    if (!pmResult.rows[0].is_active) {
      throw createHttpError(
        400,
        'PAYMENT_METHOD_INACTIVE',
        'Metode pembayaran sudah tidak aktif dan tidak dapat digunakan'
      )
    }

    // 2. Validasi seluruh produk & hitung subtotal
    const normalizedItems = []
    let totalAmountInCents = 0

    for (const item of items) {
      const productResult = await client.query(
        `SELECT id, name, unit, is_active
         FROM products
         WHERE id = $1
         LIMIT 1`,
        [item.product_id]
      )

      if (productResult.rows.length === 0) {
        throw createHttpError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan')
      }

      const product = productResult.rows[0]

      if (!product.is_active) {
        throw createHttpError(
          400,
          'PRODUCT_INACTIVE',
          `Produk "${product.name}" sudah tidak aktif dan tidak dapat dipilih`
        )
      }

      const subtotal = calculateSubtotal(item.quantity, item.unit_price)
      totalAmountInCents += Math.round(subtotal * 100)

      normalizedItems.push({
        product_id: item.product_id,
        product_name: product.name,
        product_unit: product.unit,
        quantity: item.quantity,
        unit_price: Number(Number(item.unit_price).toFixed(2)),
        subtotal
      })
    }

    const totalAmount = Number((totalAmountInCents / 100).toFixed(2))
    const finalPurchaseNumber = purchase_number ? purchase_number.trim() : generatePurchaseNumber()

    // 3. Simpan header purchases
    const insertPurchaseResult = await client.query(
      `INSERT INTO purchases (
         purchase_number,
         user_id,
         payment_method_id,
         total_amount,
         status,
         purchase_date
       )
       VALUES ($1, $2, $3, $4, $5, COALESCE($6, NOW()))
       RETURNING id, purchase_number, user_id, payment_method_id, total_amount, status, purchase_date, created_at, updated_at`,
      [
        finalPurchaseNumber,
        userId,
        payment_method_id,
        totalAmount,
        status,
        purchase_date || null
      ]
    )

    const purchase = insertPurchaseResult.rows[0]
    const insertedItems = []

    // 4. Simpan detail purchase_items
    for (const item of normalizedItems) {
      const insertItemResult = await client.query(
        `INSERT INTO purchase_items (
           purchase_id,
           product_id,
           quantity,
           unit_price,
           subtotal
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, purchase_id, product_id, quantity, unit_price, subtotal, created_at, updated_at`,
        [
          purchase.id,
          item.product_id,
          item.quantity,
          item.unit_price,
          item.subtotal
        ]
      )

      insertedItems.push({
        ...insertItemResult.rows[0],
        product_name: item.product_name,
        product_unit: item.product_unit
      })
    }

    // 5. Jika status langsung COMPLETED, tambah stok produk & catat pergerakan stok
    if (status === 'COMPLETED') {
      await applyStockIncreaseForCompletedPurchase(client, purchase, normalizedItems, userId)
    }

    const userResult = await client.query(
      `SELECT name FROM users WHERE id = $1 LIMIT 1`,
      [userId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...purchase,
      user_name: userResult.rows[0]?.name || null,
      payment_method_name: pmResult.rows[0].name,
      items: insertedItems
    }
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    throw mapPurchaseDatabaseError(error)
  } finally {
    client.release()
  }
}

const updatePurchase = async (purchaseId, payload) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingResult = await client.query(
      `SELECT id, purchase_number, user_id, payment_method_id, total_amount, status, purchase_date
       FROM purchases
       WHERE id = $1
       FOR UPDATE`,
      [purchaseId]
    )

    if (existingResult.rows.length === 0) {
      throw createHttpError(404, 'PURCHASE_NOT_FOUND', 'Data pembelian tidak ditemukan')
    }

    const current = existingResult.rows[0]

    if (current.status !== 'PENDING') {
      throw createHttpError(
        409,
        'PURCHASE_NOT_EDITABLE',
        `Pembelian dengan status ${current.status} tidak dapat diubah`
      )
    }

    const nextPaymentMethodId = payload.payment_method_id ?? current.payment_method_id

    if (payload.payment_method_id) {
      const pmResult = await client.query(
        `SELECT id, is_active
         FROM payment_methods
         WHERE id = $1
         LIMIT 1`,
        [payload.payment_method_id]
      )

      if (pmResult.rows.length === 0) {
        throw createHttpError(
          404,
          'PAYMENT_METHOD_NOT_FOUND',
          'Metode pembayaran tidak ditemukan'
        )
      }

      if (!pmResult.rows[0].is_active) {
        throw createHttpError(
          400,
          'PAYMENT_METHOD_INACTIVE',
          'Metode pembayaran sudah tidak aktif dan tidak dapat digunakan'
        )
      }
    }

    let nextTotalAmount = current.total_amount

    if (payload.items) {
      // Hapus item lama lalu masukkan daftar item terbaru
      await client.query(
        `DELETE FROM purchase_items
         WHERE purchase_id = $1`,
        [purchaseId]
      )

      let totalAmountInCents = 0

      for (const item of payload.items) {
        const productResult = await client.query(
          `SELECT id, name, is_active
           FROM products
           WHERE id = $1
           LIMIT 1`,
          [item.product_id]
        )

        if (productResult.rows.length === 0) {
          throw createHttpError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan')
        }

        if (!productResult.rows[0].is_active) {
          throw createHttpError(
            400,
            'PRODUCT_INACTIVE',
            `Produk "${productResult.rows[0].name}" sudah tidak aktif dan tidak dapat dipilih`
          )
        }

        const subtotal = calculateSubtotal(item.quantity, item.unit_price)
        totalAmountInCents += Math.round(subtotal * 100)

        await client.query(
          `INSERT INTO purchase_items (
             purchase_id,
             product_id,
             quantity,
             unit_price,
             subtotal
           )
           VALUES ($1, $2, $3, $4, $5)`,
          [
            purchaseId,
            item.product_id,
            item.quantity,
            Number(Number(item.unit_price).toFixed(2)),
            subtotal
          ]
        )
      }

      nextTotalAmount = Number((totalAmountInCents / 100).toFixed(2))
    }

    await client.query(
      `UPDATE purchases
       SET payment_method_id = $1,
           purchase_date = COALESCE($2, purchase_date),
           total_amount = $3,
           updated_at = NOW()
       WHERE id = $4`,
      [
        nextPaymentMethodId,
        payload.purchase_date || null,
        nextTotalAmount,
        purchaseId
      ]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return getPurchaseById(purchaseId)
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    throw mapPurchaseDatabaseError(error)
  } finally {
    client.release()
  }
}

const updatePurchaseStatus = async (purchaseId, nextStatus, actorUserId) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingResult = await client.query(
      `SELECT id, purchase_number, status
       FROM purchases
       WHERE id = $1
       FOR UPDATE`,
      [purchaseId]
    )

    if (existingResult.rows.length === 0) {
      throw createHttpError(404, 'PURCHASE_NOT_FOUND', 'Data pembelian tidak ditemukan')
    }

    const current = existingResult.rows[0]

    if (current.status !== 'PENDING') {
      throw createHttpError(
        409,
        'INVALID_STATUS_TRANSITION',
        `Status pembelian sudah ${current.status} dan tidak dapat diubah lagi`
      )
    }

    if (nextStatus === 'COMPLETED') {
      const itemsResult = await client.query(
        `SELECT id, product_id, quantity, unit_price, subtotal
         FROM purchase_items
         WHERE purchase_id = $1`,
        [purchaseId]
      )

      if (itemsResult.rows.length === 0) {
        throw createHttpError(
          400,
          'EMPTY_PURCHASE_ITEMS',
          'Pembelian tidak memiliki item produk sehingga tidak dapat diselesaikan'
        )
      }

      await applyStockIncreaseForCompletedPurchase(
        client,
        current,
        itemsResult.rows,
        actorUserId
      )
    }

    await client.query(
      `UPDATE purchases
       SET status = $1,
           updated_at = NOW()
       WHERE id = $2`,
      [nextStatus, purchaseId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return getPurchaseById(purchaseId)
  } catch (error) {
    if (transactionStarted) {
      try {
        await client.query('ROLLBACK')
      } catch {
        // Pertahankan error utama jika rollback gagal
      }
    }

    throw mapPurchaseDatabaseError(error)
  } finally {
    client.release()
  }
}

const SUMMARY_PERIOD_UNITS = {
  day: 'day',
  week: 'week',
  month: 'month'
}

const getPurchaseSummary = async (period = 'day') => {
  const normalizedPeriod = SUMMARY_PERIOD_UNITS[period]

  if (!normalizedPeriod) {
    throw createHttpError(
      400,
      'VALIDATION_ERROR',
      'Parameter period harus berupa day, week, atau month'
    )
  }

  const result = await pool.query(
    `WITH grouped AS (
       SELECT
         DATE_TRUNC($1::text, purchase_date AT TIME ZONE 'Asia/Jakarta') AS period_bucket,
         COUNT(*)::INT AS total_transactions,
         COALESCE(SUM(total_amount), 0) AS total_amount
       FROM purchases
       WHERE status = 'COMPLETED'
       GROUP BY period_bucket
     )
     SELECT
       TO_CHAR(period_bucket, 'YYYY-MM-DD') AS period_start,
       total_transactions,
       total_amount
     FROM grouped
     ORDER BY period_bucket DESC`,
    [normalizedPeriod]
  )

  if (result.rows.length === 0) {
    return {
      period: normalizedPeriod,
      total_transactions: 0,
      grand_total_amount: 0,
      message: 'belum ada data',
      items: []
    }
  }

  let totalTransactions = 0
  let grandTotalInCents = 0

  const items = result.rows.map((row) => {
    const count = Number(row.total_transactions)
    const amountInCents = Math.round(Number(row.total_amount) * 100)

    totalTransactions += count
    grandTotalInCents += amountInCents

    return {
      period_start: row.period_start,
      total_transactions: count,
      total_amount: Number((amountInCents / 100).toFixed(2))
    }
  })

  return {
    period: normalizedPeriod,
    total_transactions: totalTransactions,
    grand_total_amount: Number((grandTotalInCents / 100).toFixed(2)),
    message: 'Ringkasan pembelian berhasil diambil',
    items
  }
}

module.exports = {
  getAllPurchases,
  getPurchaseById,
  createPurchase,
  updatePurchase,
  updatePurchaseStatus,
  getPurchaseSummary
}