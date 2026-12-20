const express = require('express')
const router = express.Router()

const {
  getStockMovements,
  getStockMovementById,
  createStockMovement
} = require('../controllers/stockMovementsController')

const {
  authenticateToken,
  authorizeRoles
} = require('../middlewares/authMiddleware')

const {
  validate,
  stockMovementIdSchema,
  listStockMovementsQuerySchema,
  createStockMovementSchema
} = require('../validators/stockMovementValidator')

// Seluruh endpoint stock movements memerlukan autentikasi
router.use(authenticateToken)

// GET /api/v1/stock-movements (ADMIN & STAFF)
router.get(
  '/',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(listStockMovementsQuerySchema, 'query'),
  getStockMovements
)

// GET /api/v1/stock-movements/:stockMovementId (ADMIN & STAFF)
router.get(
  '/:stockMovementId',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(stockMovementIdSchema, 'params'),
  getStockMovementById
)

// POST /api/v1/stock-movements (ADMIN & STAFF)
router.post(
  '/',
  authorizeRoles('ADMIN', 'STAFF'),
  validate(createStockMovementSchema, 'body'),
  createStockMovement
)

module.exports = router
