const express = require('express')
const router = express.Router()

const {
  getCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
} = require('../controllers/categoriesController')

const {
  authenticateToken,
  authorizeRoles
} = require('../middlewares/authMiddleware')

const {
  validate,
  categoryIdSchema,
  listCategoriesQuerySchema,
  createCategorySchema,
  updateCategorySchema
} = require('../validators/categoryValidator')

// Seluruh endpoint kategori memerlukan autentikasi
router.use(authenticateToken)

// GET /api/v1/categories (ADMIN & STAFF)
router.get(
  '/',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(listCategoriesQuerySchema, 'query'),
  getCategories
)

// GET /api/v1/categories/:categoryId (ADMIN & STAFF)
router.get(
  '/:categoryId',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(categoryIdSchema, 'params'),
  getCategoryById
)

// POST /api/v1/categories (ADMIN)
router.post(
  '/',
  authorizeRoles('ADMIN'),
  validate(createCategorySchema, 'body'),
  createCategory
)

// PUT /api/v1/categories/:categoryId (ADMIN)
router.put(
  '/:categoryId',
  authorizeRoles('ADMIN'),
  validate(categoryIdSchema, 'params'),
  validate(updateCategorySchema, 'body'),
  updateCategory
)

// DELETE /api/v1/categories/:categoryId (ADMIN - hard delete jika tidak ada relasi, soft delete jika masih dipakai produk)
router.delete(
  '/:categoryId',
  authorizeRoles('ADMIN'),
  validate(categoryIdSchema, 'params'),
  deleteCategory
)

module.exports = router
