
const express = require('express')
const router = express.Router()

const {
  getUsers,
  getUserById,
  createStaffUser,
  updateUserStatus
} = require('../controllers/usersController')

const {
  authenticateToken,
  authorizeRoles
} = require('../middlewares/authMiddleware')

const {
  validate,
  createStaffUserSchema,
  updateUserStatusSchema,
  userIdSchema
} = require('../validators/userValidator')

// Seluruh endpoint hanya dapat diakses oleh ADMIN
router.use(authenticateToken, authorizeRoles('ADMIN'))

// GET /api/v1/users
router.get('/', getUsers)

// GET /api/v1/users/:userId
router.get(
  '/:userId',
  validate(userIdSchema, 'params'),
  getUserById
)

// POST /api/v1/users
router.post(
  '/',
  validate(createStaffUserSchema, 'body'),
  createStaffUser
)

// PATCH /api/v1/users/:userId/status
router.patch(
  '/:userId/status',
  validate(userIdSchema, 'params'),
  validate(updateUserStatusSchema, 'body'),
  updateUserStatus
)

module.exports = router
