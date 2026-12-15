import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openApiDocument } from '../../src/openapi.ts'

test('Swagger defaults to the deployed origin and documents readiness and async workflows', () => {
  assert.equal(openApiDocument.servers[0].url, '/')
  for (const route of ['/health/db', '/api/alarms/{id}/case', '/api/alarms/{id}/response', '/api/analytics/ai-analysis/status']) assert(openApiDocument.paths[route], route)
  assert(openApiDocument.paths['/api/analytics/ai-analysis/run'].post.responses[202])
})

test('all internal OpenAPI references resolve', () => {
  function visit(value) {
    if (!value || typeof value !== 'object') return
    if (value.$ref?.startsWith('#/')) {
      const target = value.$ref.slice(2).split('/').reduce((node, key) => node?.[key.replaceAll('~1','/').replaceAll('~0','~')], openApiDocument)
      assert.notEqual(target, undefined, value.$ref)
    }
    for (const child of Object.values(value)) visit(child)
  }
  visit(openApiDocument)
})
