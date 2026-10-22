import express from 'express'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export function registerStaticClient(app: express.Express, directory = fileURLToPath(new URL('../../client/dist/', import.meta.url))) {
  const index = path.join(directory, 'index.html')
  if (!existsSync(index)) throw new Error('Сборка клиента не найдена: выполните npm --prefix client run build')
  app.use(express.static(directory, { index: false, setHeaders(res, file) {
    res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
  } }))
  app.get('/{*splat}', (req, res, next) => {
    if (/^\/(api|ws|health|assets)(\/|$)/.test(req.path) || req.path.startsWith('/.') || !req.accepts('html')) return next()
    res.setHeader('Cache-Control', 'no-store')
    res.sendFile(index)
  })
}
