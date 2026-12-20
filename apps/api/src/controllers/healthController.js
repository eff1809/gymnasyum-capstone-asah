const pool = require('../config/database')

const getHealth = async (req, res) => {
  try {
    const result = await pool.query('SELECT current_database() AS database')

    return res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        message: 'Gymnasyum POS API is running',
        database: result.rows[0].database,
        databaseConnected: true
      }
    })
  } catch (error) {
    console.error('Health check database error:', error.code || error.message)

    return res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database connection failed'
      }
    })
  }
}

module.exports = {
  getHealth
}
