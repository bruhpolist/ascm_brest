import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeAnalyticsSettings } from '../src/modules/analytics/config.ts'
import {
  restoreOriginalAnalyticsLayout,
  defaultAnalyticsSettings,
} from '../../client/src/modules/analytics/model/analytics-config.ts'
import {
  moveWidget,
  exactWidgetHeight,
  nearestWidgetWidth,
  widgetHeightPixels,
  widgetLayout,
} from '../../client/src/modules/analytics/model/builder-layout.ts'

test('reset restores original dashboard branches and retains user pages through API roundtrip', () => {
  const initial = {
    ...defaultAnalyticsSettings,
    industry: 'water',
    visibleTabs: ['weather'],
  }
  const restored = restoreOriginalAnalyticsLayout(initial)
  assert.equal(restored.layoutMode, 'classic')
  assert.equal(restored.pages, initial.pages)
  assert.deepEqual(restored.visibleTabs, [
    'overview',
    'load-forecast',
    'risks',
    'telemetry',
    'repairs',
    'weather',
    'warnings',
    'transport',
  ])
  assert.equal(normalizeAnalyticsSettings(restored).layoutMode, 'classic')
  assert.equal(
    normalizeAnalyticsSettings({ ...restored, layoutMode: 'unexpected' })
      .layoutMode,
    'custom',
  )
  assert.equal(initial.layoutMode, undefined)
})

test('saved automatic height survives the API normalizer alongside existing numeric layouts', () => {
  const result = normalizeAnalyticsSettings({
    industry: 'energy',
    visibleTabs: ['risks'],
    pages: [
      {
        id: 'test',
        title: 'Риски',
        tabId: 'risks',
        widgetIds: ['risk-matrix', 'risk-factors'],
        widgetLayouts: {
          'risk-matrix': { width: 12, height: 'auto' },
          'risk-factors': { width: 6, height: 5 },
        },
      },
    ],
  })
  assert.deepEqual(result.pages[0].widgetLayouts, {
    'risk-matrix': { width: 12, height: 'auto' },
    'risk-factors': { width: 6, height: 5 },
  })
  assert.deepEqual(normalizeAnalyticsSettings(result), result)
})

test('composite blocks use natural height while explicit legacy sizes remain respected', () => {
  assert.equal(widgetLayout('risk-matrix').height, 'auto')
  assert.equal(widgetLayout('telemetry').height, 'auto')
  assert.equal(widgetLayout('risk-matrix', { height: 8 }).height, 8)
  assert.equal(widgetLayout('load-forecast').height, 5)
  assert.equal(widgetLayout('load-forecast', { height: 'auto' }).height, 'auto')
})

test('resize retains exact pixels instead of snapping to legacy row sizes', () => {
  assert.equal(widgetHeightPixels(2), 192)
  assert.equal(exactWidgetHeight(510), 510)
  assert.equal(exactWidgetHeight(487), 487)
  assert.equal(exactWidgetHeight(-100), 80)
  assert.equal(exactWidgetHeight(10000), 5000)
  assert.equal(nearestWidgetWidth(-100), 3)
  assert.equal(nearestWidgetWidth(1000), 12)
})

test('exact pixel heights survive normalization and reject invalid or unbounded sizes', () => {
  const settings = (heightPx) => ({
    pages: [
      {
        id: 'exact',
        title: 'Exact',
        tabId: 'overview',
        widgetIds: ['weather'],
        widgetLayouts: { weather: { width: 6, heightPx } },
      },
    ],
  })
  assert.equal(
    normalizeAnalyticsSettings(settings(487)).pages[0].widgetLayouts.weather
      .heightPx,
    487,
  )
  for (const invalid of [NaN, Infinity, -1, 5001, '487']) {
    assert.equal(
      normalizeAnalyticsSettings(settings(invalid)).pages[0].widgetLayouts
        .weather.heightPx,
      undefined,
    )
  }
})

test('reordering does not duplicate widgets or silently move a click without a target', () => {
  const ids = ['summary-current-load', 'summary-risk', 'load-forecast']
  assert.deepEqual(
    moveWidget(ids, 'summary-current-load', 'load-forecast', true),
    ['summary-risk', 'load-forecast', 'summary-current-load'],
  )
  assert.deepEqual(moveWidget(ids, 'summary-risk', 'summary-risk'), ids)
  assert.deepEqual(moveWidget(ids, 'summary-risk', 'weather'), ids)
  assert.deepEqual(moveWidget(ids, 'weather', 'summary-risk'), [
    'summary-current-load',
    'weather',
    'summary-risk',
    'load-forecast',
  ])
})
