import 'dotenv/config'
import { createApp } from './app.js'
import { getServerEnv } from './env.js'

const config = getServerEnv()
const server = createApp(config).listen(config.port)

server.on('listening', () => {
  console.info(`API server listening on port ${config.port}`)
})

server.on('error', (error: Error) => {
  console.error('API server failed to start', error.message)
  process.exitCode = 1
})
