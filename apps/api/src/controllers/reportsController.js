const purchaseService = require('../services/purchaseService')

const getPurchaseSummary = async (req, res, next) => {
  try {
    const period = req.query.period || 'day'
    const summary = await purchaseService.getPurchaseSummary(period)

    return res.status(200).json({
      success: true,
      data: summary
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getPurchaseSummary
}
