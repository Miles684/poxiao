const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..', 'out', 'renderer')
const port = 4173
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml'
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${port}`)
    let filePath = path.join(root, decodeURIComponent(url.pathname))
    if (url.pathname === '/' || !fs.existsSync(filePath)) filePath = path.join(root, 'index.html')
    try {
      const data = fs.readFileSync(filePath)
      res.writeHead(200, { 'Content-Type': types[path.extname(filePath)] || 'application/octet-stream' })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end('not found')
    }
  })
  .listen(port, '127.0.0.1', () => console.log(`renderer preview at http://127.0.0.1:${port}`))
