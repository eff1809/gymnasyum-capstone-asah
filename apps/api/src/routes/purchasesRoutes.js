const express = require('express')
const router = express.Router()

const {
  getPurchases,
  getPurchaseById,
  createPurchase,
  updatePurchase,
  updatePurchaseStatus
} = require('../controllers/purchasesController')

const {
  authenticateToken,
  authorizeRoles
} = require('../middlewares/authMiddleware')

// Sesuaikan nama file & schema validator purchase Anda
const {
  validate,
  purchaseIdSchema,
  listPurchasesQuerySchema,
  createPurchaseSchema,
  updatePurchaseSchema,
  updatePurchaseStatusSchema
} = require('../validators/purchaseValidator')

router.use(authenticateToken)

router.get(
  '/',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(listPurchasesQuerySchema, 'query'),
  getPurchases
)

router.get(
  '/:purchaseId',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(purchaseIdSchema, 'params'),
  getPurchaseById
)

router.post(
  '/',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(createPurchaseSchema, 'body'),
  createPurchase
)

router.put(
  '/:purchaseId',
  authorizeRoles('ADMIN'),
  validate(purchaseIdSchema, 'params'),
  validate(updatePurchaseSchema, 'body'),
  updatePurchase
)

router.patch(
  '/:purchaseId/status',
  authorizeRoles('ADMIN'),
  validate(purchaseIdSchema, 'params'),
  validate(updatePurchaseStatusSchema, 'body'),
  updatePurchaseStatus
)

module.exports = router
