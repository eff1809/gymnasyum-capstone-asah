const fs = require('node:fs')
const path = require('node:path')
const { Pool } = require('pg')

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL tidak ditemukan pada environment variable')
}

const hasSslMode = /[?&]sslmode=/i.test(process.env.DATABASE_URL)
const isLocalDb = /@(localhost|127\.0\.0\.1)(:|\/)/i.test(process.env.DATABASE_URL)

const poolConfig = {
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000
}

// Dukung SSL untuk Neon PostgreSQL jika sslmode belum disetel di connection string
if (!hasSslMode && !isLocalDb) {
  poolConfig.ssl = { rejectUnauthorized: true }
}

const pool = new Pool(poolConfig)

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.code || 'UNKNOWN_ERROR')
})

module.exports = pool
