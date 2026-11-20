import { getSectionControl } from './scheme-circuit'
export { getSectionControl } from './scheme-circuit'
import { isSwitchClosed } from './scheme-topology'
import type { ConstructorSchemeDocument, SchemeElement, SchemeSection } from '../ui/scheme-elements'

export type SchemeSwitchRequest = { sectionId: string; elementId?: string; closed: boolean }

export function getControlName(document: ConstructorSchemeDocument, section: SchemeSection, element: SchemeElement) {
  const policy = getSectionControl(document, section)
  const aggregateNumber = section.id.match(/^aggregate-(\d+)$/)?.[1]
  if (aggregateNumber) {
    if (element.id === policy.main?.id) return `МВ КВ${aggregateNumber}`
    if (element.kind === 'rectifier') return `А${aggregateNumber}`
    if (element.kind === 'fider_switch') return `КВ${aggregateNumber}`
  }
  if (policy.reserveIds.includes(element.id)) return 'ПЗШ'
  if (element.kind === 'grounding') return `Заземление №${policy.devices.filter((device) => device.kind === 'grounding').findIndex((device) => device.id === element.id) + 1}`
  const label = element.controlLabel || element.label
  const shortName = label.match(/(?:МВ|ЛВ|КВ|КР|РК|Т)\s*\d+|ШР|ЛР|СР|ЗВ/)?.[0]
  return shortName || label || 'Устройство'
}

export function getSwitchBlockReason(document: ConstructorSchemeDocument, request: SchemeSwitchRequest): string | null {
  if (!request.closed) return null
  const section = document.sections?.find(section => section.id === request.sectionId)
  if (!section || section.kind !== 'feeder' && section.id !== 'spare-breaker') return null
  const policy = getSectionControl(document, section)
  const target = request.elementId ?? policy.main?.id
  const mainName = policy.main ? getControlName(document, section, policy.main) : 'выключателя'
  if (target === policy.main?.id && policy.devices.some(device => policy.reserveIds.includes(device.id) && isSwitchClosed(device))) {
    return `Сначала отключите ПЗШ. Одновременное включение ${mainName} и ПЗШ недоступно.`
  }
  if (policy.reserveIds.includes(target ?? '') && policy.main && isSwitchClosed(policy.main)) {
    return `Сначала отключите ${getControlName(document, section, policy.main)}. Одновременное включение ${mainName} и ПЗШ недоступно.`
  }
  return null
}

export function getSwitchPlan(document: ConstructorSchemeDocument, request: SchemeSwitchRequest) {
  const section = document.sections?.find((section) => section.id === request.sectionId)
  if (!section) return null
  const policy = getSectionControl(document, section)
  const primary = request.elementId ? policy.devices.find((element) => element.id === request.elementId && policy.directIds.includes(element.id)) : policy.main
  if (!primary || getSwitchBlockReason(document, request)) return null
  const targets = request.elementId ? [primary] : [primary, ...policy.linked]
  return { section, primary, targets, names: targets.map((element) => getControlName(document, section, element)) }
}

export function applySchemeSwitch(document: ConstructorSchemeDocument, request: SchemeSwitchRequest): ConstructorSchemeDocument {
  const plan = getSwitchPlan(document, request)
  if (!plan) return document
  const ids = new Set(plan.targets.map((element) => element.id))
  return { ...document, elements: document.elements.map((element) => ids.has(element.id)
    ? { ...element, state: request.closed ? element.closedState ?? 'on' : element.closedState === 'off' ? 'on' : 'off' } : element) }
}

export function getSectionMessages(document: ConstructorSchemeDocument, section: SchemeSection) {
  const policy = getSectionControl(document, section)
  const elements = document.elements.filter((element) => section.elementIds.includes(element.id))
  if (section.messages?.length) return section.messages.map((message) => {
    const source = elements.find((element) => element.id === message.elementId)
    return { id: message.id, label: message.label, active: source ? isSwitchClosed(source) : message.active }
  })
  const statuses = elements.filter((element) => element.kind === 'status_label')
  const coupledIds = new Set([policy.main, ...policy.linked].filter((element): element is SchemeElement => Boolean(element)).map((element) => element.id))
  const positions = statuses.length ? statuses : [...(policy.main ? [policy.main] : []), ...policy.linked, ...policy.devices.filter((element) => element.kind !== 'grounding' && !coupledIds.has(element.id))]
  return positions.map((element) => ({ id: element.id, label: element.kind === 'status_label' ? element.label.replace(/\s+/g, ' ') : `Положение ${getControlName(document, section, element)}`, active: isSwitchClosed(element) }))
}
