import { createServer } from 'http'
import { readFileSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import { networkInterfaces } from 'os'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PORT = 8080

const manifest = JSON.stringify({
  name: 'controller',
  short_name: 'controller',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#000000',
  theme_color: '#000000',
  start_url: '/',
  icons: []
})

// SSE clients (the website connects here and listens)
let sseClients = []

const server = createServer((req, res) => {
  // ── iPad controller page ──
  if (req.url === '/' || req.url === '/controller') {
    res.writeHead(200, { 'Content-Type': 'text/html' })
    res.end(readFileSync(join(__dirname, 'controller.html')))

  // ── Manifest ──
  } else if (req.url === '/manifest.json') {
    res.writeHead(200, { 'Content-Type': 'application/manifest+json' })
    res.end(manifest)

  // ── SSE stream — website subscribes here ──
  } else if (req.url === '/events') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*',
    })
    // Keep connection alive with a heartbeat every 20s
    res.write(': connected\n\n')
    const heartbeat = setInterval(() => res.write(': ping\n\n'), 20000)
    sseClients.push(res)
    console.log(`[SSE] website connected  (listeners: ${sseClients.length})`)

    req.on('close', () => {
      clearInterval(heartbeat)
      sseClients = sseClients.filter(c => c !== res)
      console.log(`[SSE] website disconnected  (listeners: ${sseClients.length})`)
    })

  // ── /start — iPad POSTs here to trigger the experience ──
  } else if (req.url === '/start' && req.method === 'POST') {
    res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/plain' })
    res.end('ok')
    console.log(`[→] start triggered — pushing to ${sseClients.length} listener(s)`)
    sseClients.forEach(client => client.write('data: start\n\n'))

  // ── /exit — iPad POSTs here to reverse back to intro ──
  } else if (req.url === '/exit' && req.method === 'POST') {
    res.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'text/plain' })
    res.end('ok')
    console.log(`[→] exit triggered — pushing to ${sseClients.length} listener(s)`)
    sseClients.forEach(client => client.write('data: exit\n\n'))

  // ── /ping — iPad polls this to show connection status ──
  } else if (req.url === '/ping') {
    res.writeHead(200, {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'text/plain',
      'Cache-Control': 'no-cache',
    })
    res.end('pong')

  // ── CORS preflight ──
  } else if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET,POST' })
    res.end()

  } else {
    res.writeHead(404)
    res.end('not found')
  }
})

server.listen(PORT, '0.0.0.0', () => {
  console.log('\n── relay server ────────────────────────────────────')
  const nets = networkInterfaces()
  for (const iface of Object.values(nets)) {
    for (const net of iface) {
      if (net.family === 'IPv4' && !net.internal) {
        console.log(`  iPad controller  →  http://${net.address}:${PORT}`)
      }
    }
  }
  console.log('────────────────────────────────────────────────────\n')
})
