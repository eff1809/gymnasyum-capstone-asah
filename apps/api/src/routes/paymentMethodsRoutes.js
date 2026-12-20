const express = require('express')
const router = express.Router()

const {
  getPaymentMethods,
  getPaymentMethodById,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod
} = require('../controllers/paymentMethodsController')

const {
  authenticateToken,
  authorizeRoles
} = require('../middlewares/authMiddleware')

const {
  validate,
  paymentMethodIdSchema,
  listPaymentMethodsQuerySchema,
  createPaymentMethodSchema,
  updatePaymentMethodSchema
} = require('../validators/paymentMethodValidator')

// Seluruh endpoint metode pembayaran memerlukan autentikasi
router.use(authenticateToken)

// GET /api/v1/payment-methods (ADMIN & STAFF)
router.get(
  '/',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(listPaymentMethodsQuerySchema, 'query'),
  getPaymentMethods
)

// GET /api/v1/payment-methods/:paymentMethodId (ADMIN & STAFF)
router.get(
  '/:paymentMethodId',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(paymentMethodIdSchema, 'params'),
  getPaymentMethodById
)

// POST /api/v1/payment-methods (ADMIN)
router.post(
  '/',
  authorizeRoles('ADMIN'),
  validate(createPaymentMethodSchema, 'body'),
  createPaymentMethod
)

// PUT /api/v1/payment-methods/:paymentMethodId (ADMIN)
router.put(
  '/:paymentMethodId',
  authorizeRoles('ADMIN'),
  validate(paymentMethodIdSchema, 'params'),
  validate(updatePaymentMethodSchema, 'body'),
  updatePaymentMethod
)

// DELETE /api/v1/payment-methods/:paymentMethodId (ADMIN - hard delete jika belum dipakai transaksi, soft delete jika sudah terpakai)
router.delete(
  '/:paymentMethodId',
  authorizeRoles('ADMIN'),
  validate(paymentMethodIdSchema, 'params'),
  deletePaymentMethod
)

module.exports = router
