import { Router } from 'express'
import { legacyApiRouter } from './routes/legacy-router.js'

export const apiRouter = Router()

apiRouter.use(legacyApiRouter)
