const stockMovementService = require('../services/stockMovementService')

const getStockMovements = async (req, res, next) => {
  try {
    const movements = await stockMovementService.getAllStockMovements(req.query)

    return res.status(200).json({
      success: true,
      data: movements
    })
  } catch (error) {
    return next(error)
  }
}

const getStockMovementById = async (req, res, next) => {
  try {
    const { stockMovementId } = req.params
    const movement = await stockMovementService.getStockMovementById(stockMovementId)

    return res.status(200).json({
      success: true,
      data: movement
    })
  } catch (error) {
    return next(error)
  }
}

const createStockMovement = async (req, res, next) => {
  try {
    const movement = await stockMovementService.createStockMovement(
      req.body || {},
      req.user.id
    )

    return res.status(201).json({
      success: true,
      data: movement
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getStockMovements,
  getStockMovementById,
  createStockMovement
}