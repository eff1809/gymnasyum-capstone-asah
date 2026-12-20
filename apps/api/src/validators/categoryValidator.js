const Joi = require('joi')
const { validate } = require('./userValidator')

const categoryIdSchema = Joi.object({
  categoryId: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format categoryId tidak valid',
      'any.required': 'categoryId wajib diisi'
    })
})

const listCategoriesQuerySchema = Joi.object({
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

const createCategorySchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .required()
    .messages({
      'string.empty': 'Nama kategori wajib diisi',
      'string.max': 'Nama kategori maksimal 100 karakter',
      'any.required': 'Nama kategori wajib diisi'
    }),

  description: Joi.string()
    .trim()
    .max(500)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Deskripsi kategori maksimal 500 karakter'
    }),

  is_active: Joi.boolean()
    .default(true)
    .messages({
      'boolean.base': 'Field is_active harus berupa boolean (true/false)'
    })
}).unknown(false)

const updateCategorySchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .optional()
    .messages({
      'string.empty': 'Nama kategori tidak boleh kosong',
      'string.max': 'Nama kategori maksimal 100 karakter'
    }),

  description: Joi.string()
    .trim()
    .max(500)
    .optional()
    .allow(null, '')
    .messages({
      'string.max': 'Deskripsi kategori maksimal 500 karakter'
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
    'object.min': 'Minimal satu field harus diisi untuk memperbarui kategori'
  })

module.exports = {
  validate,
  categoryIdSchema,
  listCategoriesQuerySchema,
  createCategorySchema,
  updateCategorySchema
}