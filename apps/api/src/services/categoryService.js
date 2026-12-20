const pool = require('../config/database')

const createHttpError = (statusCode, code, message) => {
  const error = new Error(message)
  error.statusCode = statusCode
  error.code = code
  return error
}

const mapCategoryDatabaseError = (error) => {
  if (
    error.code === '23505' &&
    (error.constraint === 'categories_name_unique' || error.constraint === 'uq_categories_name_ci')
  ) {
    return createHttpError(
      409,
      'CATEGORY_ALREADY_EXISTS',
      'Nama kategori sudah terdaftar'
    )
  }

  // Foreign key violation (jika tabel products merujuk ke category_id dengan RESTRICT)
  if (error.code === '23503') {
    return createHttpError(
      409,
      'CATEGORY_IN_USE',
      'Kategori tidak dapat dihapus permanen karena masih digunakan oleh produk'
    )
  }

  return error
}

const CATEGORY_SELECT_FIELDS = `
  c.id,
  c.name,
  c.description,
  c.is_active,
  c.created_at,
  c.updated_at,
  COUNT(p.id)::INT AS total_products
`

const getAllCategories = async (filters = {}) => {
  const conditions = []
  const values = []

  if (typeof filters.is_active === 'boolean') {
    values.push(filters.is_active)
    conditions.push(`c.is_active = $${values.length}`)
  }

  if (filters.search && filters.search.trim()) {
    values.push(`%${filters.search.trim()}%`)
    conditions.push(`(c.name ILIKE $${values.length} OR c.description ILIKE $${values.length})`)
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''

  const result = await pool.query(
    `SELECT ${CATEGORY_SELECT_FIELDS}
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     ${whereClause}
     GROUP BY c.id
     ORDER BY c.name ASC`,
    values
  )

  return result.rows
}

const getCategoryById = async (categoryId) => {
  const result = await pool.query(
    `SELECT ${CATEGORY_SELECT_FIELDS}
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.id
     WHERE c.id = $1
     GROUP BY c.id
     LIMIT 1`,
    [categoryId]
  )

  if (result.rows.length === 0) {
    throw createHttpError(404, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan')
  }

  return result.rows[0]
}

const createCategory = async ({ name, description = null, is_active = true }) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingCategory = await client.query(
      `SELECT id
       FROM categories
       WHERE LOWER(name) = LOWER($1)
       LIMIT 1`,
      [name]
    )

    if (existingCategory.rows.length > 0) {
      throw createHttpError(409, 'CATEGORY_ALREADY_EXISTS', 'Nama kategori sudah terdaftar')
    }

    const normalizedDescription =
      typeof description === 'string' && description.trim() === '' ? null : description

    const insertResult = await client.query(
      `INSERT INTO categories (name, description, is_active)
       VALUES ($1, $2, $3)
       RETURNING id, name, description, is_active, created_at, updated_at`,
      [name.trim(), normalizedDescription, is_active]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...insertResult.rows[0],
      total_products: 0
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
      throw createHttpError(409, 'CATEGORY_ALREADY_EXISTS', 'Nama kategori sudah terdaftar')
    }

    throw mapCategoryDatabaseError(error)
  } finally {
    client.release()
  }
}

const updateCategory = async (categoryId, payload) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingResult = await client.query(
      `SELECT id, name, description, is_active
       FROM categories
       WHERE id = $1
       FOR UPDATE`,
      [categoryId]
    )

    if (existingResult.rows.length === 0) {
      throw createHttpError(404, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan')
    }

    const current = existingResult.rows[0]
    const nextName = payload.name ? payload.name.trim() : current.name

    if (payload.name && nextName.toLowerCase() !== current.name.toLowerCase()) {
      const dupResult = await client.query(
        `SELECT id
         FROM categories
         WHERE LOWER(name) = LOWER($1)
           AND id <> $2
         LIMIT 1`,
        [nextName, categoryId]
      )

      if (dupResult.rows.length > 0) {
        throw createHttpError(409, 'CATEGORY_ALREADY_EXISTS', 'Nama kategori sudah terdaftar')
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
      `UPDATE categories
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
        categoryId
      ]
    )

    const countResult = await client.query(
      `SELECT COUNT(*)::INT AS total_products FROM products WHERE category_id = $1`,
      [categoryId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      ...updatedResult.rows[0],
      total_products: countResult.rows[0].total_products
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
      throw createHttpError(409, 'CATEGORY_ALREADY_EXISTS', 'Nama kategori sudah terdaftar')
    }

    throw mapCategoryDatabaseError(error)
  } finally {
    client.release()
  }
}

/**
 * Menghapus atau menonaktifkan kategori sesuai aturan relasi database:
 * - Jika masih memiliki relasi dengan tabel products -> Dinonaktifkan (is_active = FALSE)
 * - Jika belum digunakan oleh produk manapun -> Dihapus permanen (DELETE)
 */
const deleteCategory = async (categoryId) => {
  const client = await pool.connect()
  let transactionStarted = false

  try {
    await client.query('BEGIN')
    transactionStarted = true

    const existingResult = await client.query(
      `SELECT id, name, description, is_active, created_at, updated_at
       FROM categories
       WHERE id = $1
       FOR UPDATE`,
      [categoryId]
    )

    if (existingResult.rows.length === 0) {
      throw createHttpError(404, 'CATEGORY_NOT_FOUND', 'Kategori tidak ditemukan')
    }

    // Cek relasi pada tabel products
    const productRelationResult = await client.query(
      `SELECT COUNT(*)::INT AS total_products
       FROM products
       WHERE category_id = $1`,
      [categoryId]
    )

    const totalProducts = productRelationResult.rows[0].total_products

    if (totalProducts > 0) {
      // Masih terikat relasi FK dengan products -> Soft delete (nonaktifkan)
      const deactivatedResult = await client.query(
        `UPDATE categories
         SET is_active = FALSE,
             updated_at = NOW()
         WHERE id = $1
         RETURNING id, name, description, is_active, created_at, updated_at`,
        [categoryId]
      )

      await client.query('COMMIT')
      transactionStarted = false

      return {
        action: 'DEACTIVATED',
        message: `Kategori dinonaktifkan karena masih terkait dengan ${totalProducts} produk`,
        category: {
          ...deactivatedResult.rows[0],
          total_products: totalProducts
        }
      }
    }

    // Tidak ada relasi dengan products -> Hard delete
    const deletedResult = await client.query(
      `DELETE FROM categories
       WHERE id = $1
       RETURNING id, name, description, is_active, created_at, updated_at`,
      [categoryId]
    )

    await client.query('COMMIT')
    transactionStarted = false

    return {
      action: 'DELETED',
      message: 'Kategori berhasil dihapus secara permanen',
      category: {
        ...deletedResult.rows[0],
        total_products: 0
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

    throw mapCategoryDatabaseError(error)
  } finally {
    client.release()
  }
}

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
}