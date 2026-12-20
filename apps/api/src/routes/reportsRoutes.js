const express = require('express')
const router = express.Router()

const { getPurchaseSummary } = require('../controllers/reportsController')
const { authenticateToken, authorizeRoles } = require('../middlewares/authMiddleware')
const { validate, purchaseSummaryQuerySchema } = require('../validators/reportValidator')

// Seluruh endpoint laporan hanya dapat diakses oleh ADMIN
router.use(authenticateToken, authorizeRoles('ADMIN'))

// GET /api/v1/reports/purchase-summary?period=day|week|month
router.get(
  '/purchase-summary',
  validate(purchaseSummaryQuerySchema, 'query'),
  getPurchaseSummary
)

module.exports = router
