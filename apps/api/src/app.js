const express = require('express')
const cors = require('cors')

// Routing
const healthRoutes = require('./routes/healthRoutes')
const authRoutes = require('./routes/authRoutes')
const userRoutes = require('./routes/usersRoutes')
const categoriesRoutes = require('./routes/categoriesRoutes')
const productsRoutes = require('./routes/productsRoutes')
const paymentMethodsRoutes = require('./routes/paymentMethodsRoutes')
const purchasesRoutes = require('./routes/purchasesRoutes')
const stockMovementsRoutes = require('./routes/stockMovementsRoutes')
const stocksRoutes = require('./routes/stocksRoutes')
const reportsRoutes = require('./routes/reportsRoutes')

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

// Category
app.use('/api/v1/categories', categoriesRoutes)

// Product
app.use('/api/v1/products', productsRoutes)

// Payment Method
app.use('/api/v1/payment-methods', paymentMethodsRoutes)

// Purchase
app.use('/api/v1/purchases', purchasesRoutes)

// Stock Movement
app.use('/api/v1/stock-movements', stockMovementsRoutes)

// Stock
app.use('/api/v1/stocks', stocksRoutes)

// Report
app.use('/api/v1/reports', reportsRoutes)

// Handler
app.use(notFoundHandler)
app.use(errorHandler)


module.exports = app
