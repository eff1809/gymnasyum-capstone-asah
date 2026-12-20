const fs = require('node:fs')
const path = require('node:path')

// Muat .env.local dari root monorepo jika tersedia (defensive loading)
const envLocalPath = path.resolve(__dirname, '../../../../.env.local')
if (fs.existsSync(envLocalPath)) {
  require('dotenv').config({ path: envLocalPath })
}

const pool = require('../config/database')
const { cleanupRevokedTokens } = require('../services/authService')

const run = async () => {
  try {
    console.log('Memulai pembersihan revoked tokens yang sudah kedaluwarsa...')
    const deletedCount = await cleanupRevokedTokens()
    console.log(`Selesai. Jumlah token kedaluwarsa yang dihapus: ${deletedCount}`)
    process.exitCode = 0
  } catch (error) {
    console.error('Gagal membersihkan revoked tokens:', error.message)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

run()