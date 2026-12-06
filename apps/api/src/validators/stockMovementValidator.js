const Joi = require('joi')
const { validate } = require('./userValidator')

const MAX_INT = 2147483647 // PostgreSQL INTEGER

const stockMovementIdSchema = Joi.object({
  stockMovementId: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format stockMovementId tidak valid',
      'any.required': 'stockMovementId wajib diisi'
    })
})

const listStockMovementsQuerySchema = Joi.object({
  product_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format product_id tidak valid'
    }),

  user_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format user_id tidak valid'
    }),

  purchase_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format purchase_id tidak valid'
    }),

  movement_type: Joi.string()
    .valid('INITIAL', 'IN', 'OUT', 'ADJUSTMENT')
    .optional()
    .messages({
      'any.only': 'movement_type harus berupa INITIAL, IN, OUT, atau ADJUSTMENT'
    }),

  start_date: Joi.date()
    .iso()
    .optional()
    .messages({
      'date.format': 'Format start_date harus ISO 8601'
    }),

  end_date: Joi.date()
    .iso()
    .optional()
    .messages({
      'date.format': 'Format end_date harus ISO 8601'
    })
}).unknown(false)

const createStockMovementSchema = Joi.object({
  product_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format product_id tidak valid',
      'any.required': 'Produk wajib dipilih'
    }),

  movement_type: Joi.string()
    .valid('IN', 'OUT', 'ADJUSTMENT')
    .required()
    .messages({
      'any.only': 'Tipe pergerakan stok harus berupa IN, OUT, atau ADJUSTMENT',
      'any.required': 'Tipe pergerakan stok wajib diisi'
    }),

  quantity: Joi.when('movement_type', {
    is: Joi.valid('IN', 'OUT'),
    then: Joi.number()
      .integer()
      .min(1)
      .max(MAX_INT)
      .required()
      .messages({
        'number.base': 'Jumlah stok harus berupa angka',
        'number.integer': 'Jumlah stok harus berupa bilangan bulat',
        'number.min': 'Jumlah stok untuk IN/OUT minimal 1',
        'number.max': 'Jumlah stok maksimal 2.147.483.647',
        'any.required': 'Jumlah stok wajib diisi'
      }),
    otherwise: Joi.number()
      .integer()
      .invalid(0)
      .min(-MAX_INT)
      .max(MAX_INT)
      .required()
      .messages({
        'number.base': 'Jumlah penyesuaian stok harus berupa angka',
        'number.integer': 'Jumlah penyesuaian stok harus berupa bilangan bulat',
        'any.invalid': 'Jumlah penyesuaian stok (ADJUSTMENT) tidak boleh 0',
        'number.min': 'Jumlah penyesuaian stok minimal -2.147.483.647',
        'number.max': 'Jumlah penyesuaian stok maksimal 2.147.483.647',
        'any.required': 'Jumlah penyesuaian stok wajib diisi'
      })
  }),

  notes: Joi.string()
    .trim()
    .max(500)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Catatan maksimal 500 karakter'
    })
}).unknown(false)

module.exports = {
  validate,
  stockMovementIdSchema,
  listStockMovementsQuerySchema,
  createStockMovementSchema
}