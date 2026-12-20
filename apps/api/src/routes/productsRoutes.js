const express = require('express')
const router = express.Router()

const {
  getProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct
} = require('../controllers/productsController')

const {
  authenticateToken,
  authorizeRoles
} = require('../middlewares/authMiddleware')

const {
  validate,
  productIdSchema,
  listProductsQuerySchema,
  createProductSchema,
  updateProductSchema
} = require('../validators/productValidator')

// Seluruh endpoint produk memerlukan autentikasi
router.use(authenticateToken)

// GET /api/v1/products (ADMIN & STAFF)
router.get(
  '/',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(listProductsQuerySchema, 'query'),
  getProducts
)

// GET /api/v1/products/:productId (ADMIN & STAFF)
router.get(
  '/:productId',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(productIdSchema, 'params'),
  getProductById
)

// POST /api/v1/products (ADMIN)
router.post(
  '/',
  authorizeRoles('ADMIN'),
  validate(createProductSchema, 'body'),
  createProduct
)

// PUT /api/v1/products/:productId (ADMIN)
router.put(
  '/:productId',
  authorizeRoles('ADMIN'),
  validate(productIdSchema, 'params'),
  validate(updateProductSchema, 'body'),
  updateProduct
)

// DELETE /api/v1/products/:productId (ADMIN - soft delete)
router.delete(
  '/:productId',
  authorizeRoles('ADMIN'),
  validate(productIdSchema, 'params'),
  deleteProduct
)

module.exports = router
