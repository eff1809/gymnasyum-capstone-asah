require('dotenv').config()
const fs = require('node:fs')
const path = require('node:path')

// Muat .env.local dari root monorepo jika ada sebelum membaca env var
const envLocalPath = path.resolve(__dirname, '../../../.env.local')
if (fs.existsSync(envLocalPath)) {
  require('dotenv').config({ path: envLocalPath })
}

const app = require('./app')
const pool = require('./config/database')

const PORT = Number(process.env.PORT) || 5000

const server = app.listen(PORT, () => {
  console.log(`Gymnasyum POS API berjalan pada port ${PORT}`)
})

server.on('error', (err) => {
  console.error('Server error:', err.message)
})

// Penahan sementara agar event loop Windows tidak langsung keluar
const keepAlive = setInterval(() => {}, 1 << 30)

let isShuttingDown = false

const shutdown = async (signal) => {
  if (isShuttingDown) {
    return
  }
  isShuttingDown = true
  clearInterval(keepAlive)
  console.log(`Menerima sinyal ${signal}, menutup server secara graceful...`)

  const forceExitTimer = setTimeout(() => {
    console.error('Shutdown timeout terlampaui, memaksa keluar.')
    process.exit(1)
  }, 10000)
  forceExitTimer.unref()

  server.close(async (serverErr) => {
    if (serverErr) {
      console.error('Gagal menutup HTTP server:', serverErr.message)
    }

    try {
      await pool.end()
      console.log('PostgreSQL pool ditutup.')
      process.exit(serverErr ? 1 : 0)
    } catch (poolErr) {
      console.error('Gagal menutup PostgreSQL pool:', poolErr.message)
      process.exit(1)
    }
  })
}

process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
