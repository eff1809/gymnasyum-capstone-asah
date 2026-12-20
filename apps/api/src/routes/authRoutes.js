const express = require('express')
const router = express.Router()
const {
  login,
  logout,
  getCurrentUser
} = require('../controllers/authController')
const { authenticateToken } = require('../middlewares/authMiddleware')

// POST /api/v1/auth/login
router.post('/login', login)

// POST /api/v1/auth/logout
router.post('/logout', authenticateToken, logout)

// GET /api/v1/auth/me
router.get('/me', authenticateToken, getCurrentUser)

module.exports = router
