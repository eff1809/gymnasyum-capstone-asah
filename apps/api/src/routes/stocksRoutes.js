const express = require('express')
const router = express.Router()

const { getStocks } = require('../controllers/stocksController')
const {
  authenticateToken,
  authorizeRoles
} = require('../middlewares/authMiddleware')

// Seluruh endpoint stok terkini hanya dapat diakses oleh ADMIN
router.use(authenticateToken, authorizeRoles('ADMIN'))

// GET /api/v1/stocks (ADMIN)
router.get('/', getStocks)

module.exports = router
