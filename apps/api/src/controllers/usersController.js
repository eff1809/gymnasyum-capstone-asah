const userService = require('../services/userService')

const getUsers = async (req, res, next) => {
  try {
    const users = await userService.getAllUsers()

    return res.status(200).json({
      success: true,
      data: users
    })
  } catch (error) {
    return next(error)
  }
}

const getUserById = async (req, res, next) => {
  try {
    const { userId } = req.params
    const user = await userService.getUserById(userId)

    return res.status(200).json({
      success: true,
      data: user
    })
  } catch (error) {
    return next(error)
  }
}

const createStaffUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body || {}
    const user = await userService.createStaffUser({ name, email, password })

    return res.status(201).json({
      success: true,
      data: user
    })
  } catch (error) {
    return next(error)
  }
}

const updateUserStatus = async (req, res, next) => {
  try {
    const { userId } = req.params
    const { is_active } = req.body || {}

    const user = await userService.updateUserStatus(userId, is_active, req.user.id)

    return res.status(200).json({
      success: true,
      data: user
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getUsers,
  getUserById,
  createStaffUser,
  updateUserStatus
}