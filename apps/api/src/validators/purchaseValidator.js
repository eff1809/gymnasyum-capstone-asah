const Joi = require('joi')
const { validate } = require('./userValidator')

const MAX_PRICE = 9999999999.99 // NUMERIC(12,2)
const MAX_INT = 2147483647       // PostgreSQL INTEGER

const purchaseIdSchema = Joi.object({
  purchaseId: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format purchaseId tidak valid',
      'any.required': 'purchaseId wajib diisi'
    })
})

const listPurchasesQuerySchema = Joi.object({
  status: Joi.string()
    .valid('PENDING', 'COMPLETED', 'CANCELLED')
    .optional()
    .messages({
      'any.only': 'Status harus berupa PENDING, COMPLETED, atau CANCELLED'
    }),

  payment_method_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format payment_method_id tidak valid'
    }),

  user_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format user_id tidak valid'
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
    }),

  search: Joi.string()
    .trim()
    .max(30)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Kata kunci pencarian maksimal 30 karakter'
    })
}).unknown(false)

const purchaseItemSchema = Joi.object({
  product_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format product_id tidak valid',
      'any.required': 'Produk wajib dipilih'
    }),

  quantity: Joi.number()
    .integer()
    .min(1)
    .max(MAX_INT)
    .required()
    .messages({
      'number.base': 'Jumlah pembelian harus berupa angka',
      'number.integer': 'Jumlah pembelian harus berupa bilangan bulat',
      'number.min': 'Jumlah pembelian minimal 1',
      'number.max': 'Jumlah pembelian maksimal 2.147.483.647',
      'any.required': 'Jumlah pembelian wajib diisi'
    }),

  unit_price: Joi.number()
    .min(0)
    .max(MAX_PRICE)
    .precision(2)
    .required()
    .messages({
      'number.base': 'Harga beli satuan harus berupa angka',
      'number.min': 'Harga beli satuan tidak boleh negatif',
      'number.max': 'Harga beli satuan maksimal 9.999.999.999,99',
      'number.precision': 'Harga beli satuan maksimal memiliki 2 angka di belakang koma',
      'any.required': 'Harga beli satuan wajib diisi'
    })
}).unknown(false)

const createPurchaseSchema = Joi.object({
  purchase_number: Joi.string()
    .trim()
    .min(1)
    .max(30)
    .optional()
    .messages({
      'string.empty': 'Nomor pembelian tidak boleh kosong',
      'string.max': 'Nomor pembelian maksimal 30 karakter'
    }),

  payment_method_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format payment_method_id tidak valid',
      'any.required': 'Metode pembayaran wajib dipilih'
    }),

  status: Joi.string()
    .valid('PENDING', 'COMPLETED')
    .default('PENDING')
    .messages({
      'any.only': 'Status awal pembelian hanya boleh PENDING atau COMPLETED'
    }),

  purchase_date: Joi.date()
    .iso()
    .optional()
    .messages({
      'date.format': 'Format purchase_date harus ISO 8601'
    }),

  items: Joi.array()
    .items(purchaseItemSchema)
    .min(1)
    .unique('product_id')
    .required()
    .messages({
      'array.base': 'Items pembelian harus berupa array',
      'array.min': 'Pembelian minimal harus memiliki 1 item produk',
      'array.unique': 'Terdapat duplikasi product_id dalam daftar item pembelian',
      'any.required': 'Items pembelian wajib diisi'
    })
}).unknown(false)

const updatePurchaseSchema = Joi.object({
  payment_method_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format payment_method_id tidak valid'
    }),

  purchase_date: Joi.date()
    .iso()
    .optional()
    .messages({
      'date.format': 'Format purchase_date harus ISO 8601'
    }),

  items: Joi.array()
    .items(purchaseItemSchema)
    .min(1)
    .unique('product_id')
    .optional()
    .messages({
      'array.base': 'Items pembelian harus berupa array',
      'array.min': 'Pembelian minimal harus memiliki 1 item produk',
      'array.unique': 'Terdapat duplikasi product_id dalam daftar item pembelian'
    })
})
  .min(1)
  .unknown(false)
  .messages({
    'object.min': 'Minimal satu field harus diisi untuk memperbarui pembelian'
  })

const updatePurchaseStatusSchema = Joi.object({
  status: Joi.string()
    .valid('COMPLETED', 'CANCELLED')
    .required()
    .messages({
      'any.only': 'Status tujuan hanya boleh COMPLETED atau CANCELLED',
      'any.required': 'Status wajib diisi'
    })
}).unknown(false)

module.exports = {
  validate,
  purchaseIdSchema,
  listPurchasesQuerySchema,
  createPurchaseSchema,
  updatePurchaseSchema,
  updatePurchaseStatusSchema
}