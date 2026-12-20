const pool = require('../config/database')

const createHttpError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const mapProductDatabaseError = (error) => {
  if (
    error.code === '23505' &&
    error.constraint === 'uq_products_name_ci'
  ) {
    return createHttpError(
      409,
      'PRODUCT_ALREADY_EXISTS',
      'Nama produk sudah terdaftar'
    )
  }

  return error
}


const PRODUCT_SELECT_FIELDS = `
  p.id,
  p.category_id,
  c.name AS category_name,
  p.name,
  p.unit,
  p.price,
  p.stock,
  p.minimum_stock,
  p.is_active,
  p.created_at,
  p.updated_at
`

const getAllProducts = async (filters = {}) => {
  const conditions = []
  const values = []

  if (filters.category_id) {
    values.push(filters.category_id)
    conditions.push(`p.category_id = $${values.length}`)
  }

  if (typeof filters.is_active === 'boolean') {
    values.push(filters.is_active)
    conditions.push(`p.is_active = $${values.length}`)
  }

  if (filters.search && filters.search.trim()) {
    values.push(`%${filters.search.trim()}%`)
    conditions.push(`p.name ILIKE $${values.length}`)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const result = await pool.query(
    `SELECT ${PRODUCT_SELECT_FIELDS}
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     ${whereClause}
     ORDER BY p.created_at DESC`,
    values
  )

  return result.rows
}

const getProductById = async (productId) => {
  const result = await pool.query(
    `SELECT ${PRODUCT_SELECT_FIELDS}
     FROM products p
     INNER JOIN categories c ON c.id = p.category_id
     WHERE p.id = $1
     LIMIT 1`,
    [productId]
  )

  if (result.rows.length === 0) {
    throw createHttpError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan')
  }

  return result.rows[0]
}

const createProduct = async (
  { category_id, name, unit, price, stock = 0, minimum_stock = 0, is_active = true },
  createdByUserId
) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const categoryResult = await client.query(
      `SELECT id, name, is_active
       FROM categories
       WHERE id = $1
       LIMIT 1`,
      [category_id]
    )

    if (categoryResult.rows.length === 0) {
      throw createHttpError(404, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan')
    }

    if (!categoryResult.rows[0].is_active) {
      throw createHttpError(400, 'CATEGORY_INACTIVE', 'Kategori sudah tidak aktif dan tidak dapat digunakan')
    }

    const existingProduct = await client.query(
      `SELECT id
       FROM products
       WHERE LOWER(name) = LOWER($1)
       LIMIT 1`,
      [name]
    )

    if (existingProduct.rows.length > 0) {
      throw createHttpError(409, 'PRODUCT_ALREADY_EXISTS', 'Nama produk sudah terdaftar')
    }

    const insertResult = await client.query(
      `INSERT INTO products (category_id, name, unit, price, stock, minimum_stock, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, category_id, name, unit, price, stock, minimum_stock, is_active, created_at, updated_at`,
      [category_id, name, unit, price, stock, minimum_stock, is_active]
    )

    const product = insertResult.rows[0]

    // FR-11: Catat stok awal sebagai pergerakan stok pertama jika stok awal > 0
    if (stock > 0) {
      await client.query(
        `INSERT INTO stock_movements (
           product_id,
           user_id,
           movement_type,
           quantity,
           stock_before,
           stock_after,
           notes
         )
         VALUES ($1, $2, 'INITIAL', $3, 0, $3, 'Stok awal produk')`,
        [product.id, createdByUserId, stock]
      )
    }

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...product,
      category_name: categoryResult.rows[0].name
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
      throw createHttpError(409, 'PRODUCT_ALREADY_EXISTS', 'Nama produk sudah terdaftar')
    }
    
    throw mapProductDatabaseError(error)
  } finally {
    client.release()
  }
}

const updateProduct = async (productId, payload) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingResult = await client.query(
      `SELECT id, category_id, name, unit, price, minimum_stock, is_active
       FROM products
       WHERE id = $1
       FOR UPDATE`,
      [productId]
    )

    if (existingResult.rows.length === 0) {
      throw createHttpError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan')
    }

    const current = existingResult.rows[0]
    const nextCategoryId = payload.category_id ?? current.category_id
    const nextName = payload.name ?? current.name

    if (payload.category_id) {
      const categoryResult = await client.query(
        `SELECT id, is_active
         FROM categories
         WHERE id = $1
         LIMIT 1`,
        [payload.category_id]
      )

      if (categoryResult.rows.length === 0) {
        throw createHttpError(404, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan')
      }

      if (!categoryResult.rows[0].is_active) {
        throw createHttpError(400, 'CATEGORY_INACTIVE', 'Kategori sudah tidak aktif dan tidak dapat digunakan')
      }
    }

    if (payload.name && payload.name.toLowerCase() !== current.name.toLowerCase()) {
      const dupResult = await client.query(
        `SELECT id
         FROM products
         WHERE LOWER(name) = LOWER($1)
           AND id <> $2
         LIMIT 1`,
        [payload.name, productId]
      )

      if (dupResult.rows.length > 0) {
        throw createHttpError(409, 'PRODUCT_ALREADY_EXISTS', 'Nama produk sudah terdaftar')
      }
    }

    const updatedResult = await client.query(
      `UPDATE products
       SET category_id = $1,
           name = $2,
           unit = $3,
           price = $4,
           minimum_stock = $5,
           is_active = $6,
           updated_at = NOW()
       WHERE id = $7
       RETURNING id, category_id, name, unit, price, stock, minimum_stock, is_active, created_at, updated_at`,
      [
        nextCategoryId,
        nextName,
        payload.unit ?? current.unit,
        payload.price ?? current.price,
        payload.minimum_stock ?? current.minimum_stock,
        payload.is_active ?? current.is_active,
        productId
      ]
    )

    const categoryNameResult = await client.query(
      `SELECT name FROM categories WHERE id = $1 LIMIT 1`,
      [nextCategoryId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...updatedResult.rows[0],
      category_name: categoryNameResult.rows[0]?.name || null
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
      throw createHttpError(409, 'PRODUCT_ALREADY_EXISTS', 'Nama produk sudah terdaftar')
    }

    throw mapProductDatabaseError(error)
  } finally {
    client.release()
  }
}

const deleteProduct = async (productId) => {
  const result = await pool.query(
    `UPDATE products
     SET is_active = FALSE,
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, category_id, name, unit, price, stock, minimum_stock, is_active, created_at, updated_at`,
    [productId]
  )

  if (result.rows.length === 0) {
    throw createHttpError(404, 'PRODUCT_NOT_FOUND', 'Produk tidak ditemukan')
  }

  return result.rows[0]
}

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
}