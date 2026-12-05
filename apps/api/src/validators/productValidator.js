const Joi = require('joi')
const { validate } = require('./userValidator')

const MAX_PRICE = 9999999999.99 // NUMERIC(12,2)
const MAX_INT = 2147483647       // PostgreSQL INTEGER

const productIdSchema = Joi.object({
  productId: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format productId tidak valid',
      'any.required': 'productId wajib diisi'
    })
})

const listProductsQuerySchema = Joi.object({
  category_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format category_id tidak valid'
    }),

  is_active: Joi.boolean()
    .optional()
    .messages({
      'boolean.base': 'Filter is_active harus berupa boolean (true/false)'
    }),

  search: Joi.string()
    .trim()
    .max(150)
    .optional()
    .allow('')
    .messages({
      'string.max': 'Kata kunci pencarian maksimal 150 karakter'
    })
}).unknown(false)

const createProductSchema = Joi.object({
  category_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format category_id tidak valid',
      'any.required': 'Kategori wajib dipilih'
    }),

  name: Joi.string()
    .trim()
    .min(1)
    .max(150)
    .required()
    .messages({
      'string.empty': 'Nama produk wajib diisi',
      'string.max': 'Nama produk maksimal 150 karakter',
      'any.required': 'Nama produk wajib diisi'
    }),

  unit: Joi.string()
    .trim()
    .min(1)
    .max(30)
    .required()
    .messages({
      'string.empty': 'Satuan produk wajib diisi',
      'string.max': 'Satuan produk maksimal 30 karakter',
      'any.required': 'Satuan produk wajib diisi'
    }),

  price: Joi.number()
    .min(0)
    .max(MAX_PRICE)
    .precision(2)
    .required()
    .messages({
      'number.base': 'Harga harus berupa angka',
      'number.min': 'Harga tidak boleh negatif',
      'number.max': 'Harga maksimal 9.999.999.999,99',
      'number.precision': 'Harga maksimal memiliki 2 angka di belakang koma',
      'any.required': 'Harga produk wajib diisi'
    }),

  stock: Joi.number()
    .integer()
    .min(0)
    .max(MAX_INT)
    .default(0)
    .messages({
      'number.base': 'Stok awal harus berupa angka',
      'number.integer': 'Stok awal harus berupa bilangan bulat',
      'number.min': 'Stok awal tidak boleh negatif',
      'number.max': 'Stok awal maksimal 2.147.483.647'
    }),

  minimum_stock: Joi.number()
    .integer()
    .min(0)
    .max(MAX_INT)
    .default(0)
    .messages({
      'number.base': 'Stok minimum harus berupa angka',
      'number.integer': 'Stok minimum harus berupa bilangan bulat',
      'number.min': 'Stok minimum tidak boleh negatif',
      'number.max': 'Stok minimum maksimal 2.147.483.647'
    }),

  is_active: Joi.boolean()
    .default(true)
    .messages({
      'boolean.base': 'Field is_active harus berupa boolean (true/false)'
    })
}).unknown(false)

const updateProductSchema = Joi.object({
  category_id: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .optional()
    .messages({
      'string.guid': 'Format category_id tidak valid'
    }),

  name: Joi.string()
    .trim()
    .min(1)
    .max(150)
    .optional()
    .messages({
      'string.empty': 'Nama produk tidak boleh kosong',
      'string.max': 'Nama produk maksimal 150 karakter'
    }),

  unit: Joi.string()
    .trim()
    .min(1)
    .max(30)
    .optional()
    .messages({
      'string.empty': 'Satuan produk tidak boleh kosong',
      'string.max': 'Satuan produk maksimal 30 karakter'
    }),

  price: Joi.number()
    .min(0)
    .max(MAX_PRICE)
    .precision(2)
    .optional()
    .messages({
      'number.base': 'Harga harus berupa angka',
      'number.min': 'Harga tidak boleh negatif',
      'number.max': 'Harga maksimal 9.999.999.999,99',
      'number.precision': 'Harga maksimal memiliki 2 angka di belakang koma'
    }),

  minimum_stock: Joi.number()
    .integer()
    .min(0)
    .max(MAX_INT)
    .optional()
    .messages({
      'number.base': 'Stok minimum harus berupa angka',
      'number.integer': 'Stok minimum harus berupa bilangan bulat',
      'number.min': 'Stok minimum tidak boleh negatif',
      'number.max': 'Stok minimum maksimal 2.147.483.647'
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
    'object.min': 'Minimal satu field harus diisi untuk memperbarui produk'
  })

module.exports = {
  validate,
  productIdSchema,
  listProductsQuerySchema,
  createProductSchema,
  updateProductSchema
}