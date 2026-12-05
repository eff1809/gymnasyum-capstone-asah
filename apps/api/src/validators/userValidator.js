
const Joi = require('joi')

const createStaffUserSchema = Joi.object({
  name: Joi.string()
    .trim()
    .min(1)
    .max(100)
    .required()
    .messages({
      'string.empty': 'Nama pengguna wajib diisi',
      'string.max': 'Nama pengguna maksimal 100 karakter',
      'any.required': 'Nama pengguna wajib diisi'
    }),

  email: Joi.string()
    .trim()
    .email()
    .max(255)
    .required()
    .messages({
      'string.email': 'Format email tidak valid',
      'string.max': 'Email maksimal 255 karakter',
      'any.required': 'Email wajib diisi'
    }),

  password: Joi.string()
    .min(8)
    .max(72)
    .required()
    .messages({
      'string.min': 'Password minimal 8 karakter',
      'string.max': 'Password maksimal 72 karakter',
      'any.required': 'Password wajib diisi'
    })
}).unknown(false)

const updateUserStatusSchema = Joi.object({
  is_active: Joi.boolean()
    .required()
    .messages({
      'boolean.base': 'Field is_active harus berupa boolean (true/false)',
      'any.required': 'Field is_active wajib diisi'
    })
}).unknown(false)

const userIdSchema = Joi.object({
  userId: Joi.string()
    .guid({ version: ['uuidv4', 'uuidv5'] })
    .required()
    .messages({
      'string.guid': 'Format userId tidak valid',
      'any.required': 'userId wajib diisi'
    })
})

const validate = (schema, property) => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      convert: true
    })

    if (error) {
      const validationError = new Error(
        error.details.map((detail) => detail.message).join(', ')
      )

      validationError.statusCode = 400
      validationError.code = 'VALIDATION_ERROR'

      return next(validationError)
    }

    req[property] = value
    return next()
  }
}

module.exports = {
  validate,
  createStaffUserSchema,
  updateUserStatusSchema,
  userIdSchema
}