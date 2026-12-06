const Joi = require('joi')
const { validate } = require('./userValidator')

const paymentMethodIdSchema = Joi.object({
  paymentMethodId: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format paymentMethodId tidak valid',
      'any.required': 'paymentMethodId wajib diisi'
    })
})

const listPaymentMethodsQuerySchema = Joi.object({
  is_active: Joi.boolean()
    .optional()
    .messages({
      'boolean.base': 'Filter is_active harus berupa boolean (true/false)'
    }),

  search: Joi.string()
    .trim()
    .max(100)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Kata kunci pencarian maksimal 100 karakter'
    })
}).unknown(false)

const createPaymentMethodSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .required()
    .messages({
      'string.empty': 'Nama metode pembayaran wajib diisi',
      'string.max': 'Nama metode pembayaran maksimal 100 karakter',
      'any.required': 'Nama metode pembayaran wajib diisi'
    }),

  description: Joi.string()
    .trim()
    .max(500)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Deskripsi metode pembayaran maksimal 500 karakter'
    }),

  is_active: Joi.boolean()
    .default(true)
    .messages({
      'boolean.base': 'Field is_active harus berupa boolean (true/false)'
    })
}).unknown(false)

const updatePaymentMethodSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .messages({
      'string.empty': 'Nama metode pembayaran tidak boleh kosong',
      'string.max': 'Nama metode pembayaran maksimal 100 karakter'
    }),

  description: Joi.string()
    .trim()
    .max(500)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Deskripsi metode pembayaran maksimal 500 karakter'
    }),

  is_active: Joi.boolean()
    .optional()
    .messages({
      'boolean.base': 'Field is_active harus berupa boolean (true/false)'
    })
})
  .min(1)
  .unknown(false)
  .messages({
    'object.min': 'Minimal satu field harus diisi untuk memperbarui metode pembayaran'
  })

module.exports = {
  validate,
  paymentMethodIdSchema,
  listPaymentMethodsQuerySchema,
  createPaymentMethodSchema,
  updatePaymentMethodSchema
}