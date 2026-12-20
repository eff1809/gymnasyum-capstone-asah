const fs = require('node:fs')
const path = require('node:path')

// Muat .env.local dari root monorepo jika ada sebelum mengimpor database.js
const envLocalPath = path.resolve(__dirname, '../../../../.env.local')
if (fs.existsSync(envLocalPath)) {
  require('dotenv').config({ path: envLocalPath })
}

const bcrypt = require('bcrypt')
const pool = require('../config/database')

const SALT_ROUNDS = 12

const getValidatedEnv = () => {
  const name = process.env.SEED_ADMIN_NAME?.trim()
  const email = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase()
  const password = process.env.SEED_ADMIN_PASSWORD

  const missing = []
  if (!name) missing.push('SEED_ADMIN_NAME')
  if (!email) missing.push('SEED_ADMIN_EMAIL')
  if (!password || !password.trim()) missing.push('SEED_ADMIN_PASSWORD')

  if (missing.length > 0) {
    throw new Error(`Environment variable wajib belum diisi: ${missing.join(', ')}`)
  }

  return { name, email, password }
}

const seedAdmin = async () => {
  let exitCode = 0

  try {
    const { name, email, password } = getValidatedEnv()

    const existingUser = await pool.query(
      'SELECT id, email, role FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    )

    if (existingUser.rows.length > 0) {
      console.log(`Seed dibatalkan: akun dengan email "${email}" sudah terdaftar.`)
      return
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS)

    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'ADMIN', true)
       RETURNING id, name, email, role, is_active, created_at`,
      [name, email, passwordHash]
    )

    const admin = result.rows[0]
    console.log('Akun ADMIN pertama berhasil dibuat:', {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      is_active: admin.is_active,
      created_at: admin.created_at
    })
  } catch (error) {
    exitCode = 1
    console.error('Gagal menjalankan seed ADMIN:', error.message)
  } finally {
    await pool.end()
    process.exitCode = exitCode
  }
}

seedAdmin()
