/**
 * Local development entry point.
 *
 * Vercel never runs this file - it mounts src/app.js directly - but npm run
 * dev does, and it is where a missing or broken database should fail loudly
 * instead of surfacing as a 500 on the first request.
 */

import dotenv from 'dotenv'
dotenv.config()

import app from './app.js'
import { testConnection } from './config/db.js'
import { getDbConfig } from './config/env.js'

const PORT = process.env.PORT || 5000
const isProduction = process.env.NODE_ENV === 'production'

async function start() {
  const { missing } = getDbConfig()

  if (missing.length > 0) {
    console.error('Database is not configured.')
    console.error('Missing environment variable(s): ' + missing.join(', '))
    console.error('Copy .env.example to .env and fill in your TiDB Cloud credentials.')
    if (!isProduction) process.exit(1)
  } else {
    const result = await testConnection()
    if (result.ok) {
      console.log('Database connected')
    } else {
      console.error('Database connection failed [' + result.reason + ']: ' + result.error)
      if (!isProduction) process.exit(1)
    }
  }

  app.listen(PORT, () => {
    console.log('StadiEcon API running on http://localhost:' + PORT)
    console.log('Try http://localhost:' + PORT + '/api/health')
  })
}

start()
