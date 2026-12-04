// Vercel serverless entry point.
// Vercel auto-detects /api/*.js files as serverless functions.
// We re-export the Express app so Vercel can run it without any extra config.
import app from '../src/app.js'

export default app
