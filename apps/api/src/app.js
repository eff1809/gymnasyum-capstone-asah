const express = require('express')
const cors = require('cors')

// Routing
const healthRoutes = require('./routes/healthRoutes')
const authRoutes = require('./routes/authRoutes')
const userRoutes = require('./routes/usersRoutes')
const productsRoutes = require('./routes/productsRoutes')

// Handler
const { notFoundHandler, errorHandler } = require('./middlewares/errorHandler')

// App
const app = express()

const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(cors({
  origin: (origin, callback) => {
    // Izinkan request tanpa Origin (seperti curl, Postman, health check Render) atau origin terdaftar
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true)
    }
    const corsError = new Error('Origin not allowed by CORS')
    corsError.statusCode = 403
    corsError.code = 'CORS_FORBIDDEN'
    return callback(corsError)
  },
  credentials: true
}))

app.use(express.json())

// Health
app.use('/api/v1', healthRoutes)

// Auth
app.use('/api/v1/auth', authRoutes)

// User
app.use('/api/v1/users', userRoutes)

// Product
app.use('/api/v1/products', productsRoutes)

// Handler
app.use(notFoundHandler)
app.use(errorHandler)


module.exports = app
