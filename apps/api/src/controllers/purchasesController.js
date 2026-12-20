const purchaseService = require('../services/purchaseService')

const getPurchases = async (req, res, next) => {
  try {
    const purchases = await purchaseService.getAllPurchases(req.query)

    return res.status(200).json({
      success: true,
      data: purchases
    })
  } catch (error) {
    return next(error)
  }
}

const getPurchaseById = async (req, res, next) => {
  try {
    const { purchaseId } = req.params
    const purchase = await purchaseService.getPurchaseById(purchaseId)

    return res.status(200).json({
      success: true,
      data: purchase
    })
  } catch (error) {
    return next(error)
  }
}

const createPurchase = async (req, res, next) => {
  try {
    const purchase = await purchaseService.createPurchase(req.body || {}, req.user.id)

    return res.status(201).json({
      success: true,
      data: purchase
    })
  } catch (error) {
    return next(error)
  }
}

const updatePurchase = async (req, res, next) => {
  try {
    const { purchaseId } = req.params
    const purchase = await purchaseService.updatePurchase(purchaseId, req.body || {})

    return res.status(200).json({
      success: true,
      data: purchase
    })
  } catch (error) {
    return next(error)
  }
}

const updatePurchaseStatus = async (req, res, next) => {
  try {
    const { purchaseId } = req.params
    const { status } = req.body
    const purchase = await purchaseService.updatePurchaseStatus(
      purchaseId,
      status,
      req.user.id
    )

    return res.status(200).json({
      success: true,
      data: purchase
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getPurchases,
  getPurchaseById,
  createPurchase,
  updatePurchase,
  updatePurchaseStatus
}