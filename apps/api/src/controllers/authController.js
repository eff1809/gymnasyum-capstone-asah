const authService = require('../services/authService')

const login = async (req, res, next) => {
  try {
    const { email, password } = req.body || {}

    const { token, user } = await authService.login(email, password)

    return res.status(200).json({
      success: true,
      data: {
        token,
        user
      }
    })
  } catch (error) {
    return next(error)
  }
}

const logout = async (req, res, next) => {
  try {
    await authService.logout(
      req.user.id,
      req.token.jti,
      req.token.exp
    )

    return res.status(200).json({
      success: true,
      message: 'Logout berhasil'
    })
  } catch (error) {
    return next(error)
  }
}

const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user
    }
  })
}


module.exports = {
  login,
  logout,
  getCurrentUser
}