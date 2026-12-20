const Joi = require('joi')
const { validate } = require('./userValidator')

const purchaseSummaryQuerySchema = Joi.object({
  period: Joi.string()
    .valid('day', 'week', 'month')
    .default('day')
    .messages({
      'any.only': 'Parameter period harus berupa day, week, atau month'
    })
}).unknown(false)

module.exports = {
  validate,
  purchaseSummaryQuerySchema
}
