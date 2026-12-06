const paymentMethodService = require('../services/paymentMethodService')

const getPaymentMethods = async (req, res, next) => {
  try {
    const paymentMethods = await paymentMethodService.getAllPaymentMethods(req.query)

    return res.status(200).json({
      success: true,
      data: paymentMethods
    })
  } catch (error) {
    return next(error)
  }
}

const getPaymentMethodById = async (req, res, next) => {
  try {
    const { paymentMethodId } = req.params
    const paymentMethod = await paymentMethodService.getPaymentMethodById(paymentMethodId)

    return res.status(200).json({
      success: true,
      data: paymentMethod
    })
  } catch (error) {
    return next(error)
  }
}

const createPaymentMethod = async (req, res, next) => {
  try {
    const paymentMethod = await paymentMethodService.createPaymentMethod(req.body || {})

    return res.status(201).json({
      success: true,
      data: paymentMethod
    })
  } catch (error) {
    return next(error)
  }
}

const updatePaymentMethod = async (req, res, next) => {
  try {
    const { paymentMethodId } = req.params
    const paymentMethod = await paymentMethodService.updatePaymentMethod(
      paymentMethodId,
      req.body || {}
    )

    return res.status(200).json({
      success: true,
      data: paymentMethod
    })
  } catch (error) {
    return next(error)
  }
}

const deletePaymentMethod = async (req, res, next) => {
  try {
    const { paymentMethodId } = req.params
    const result = await paymentMethodService.deletePaymentMethod(paymentMethodId)

    return res.status(200).json({
      success: true,
      data: result
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getPaymentMethods,
  getPaymentMethodById,
  createPaymentMethod,
  updatePaymentMethod,
  deletePaymentMethod
}