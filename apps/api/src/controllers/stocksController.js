const stockMovementService = require('../services/stockMovementService')

const getStocks = async (req, res, next) => {
  try {
    const stocks = await stockMovementService.getCurrentStocks()

    return res.status(200).json({
      success: true,
      data: stocks
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getStocks
}
