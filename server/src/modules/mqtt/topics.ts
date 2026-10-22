// Подписка остаётся #; теперь отслеживаем lora вместо decoded.
export const loraTopicPattern = '(^|/)lora(/|$)'
const loraTopic = new RegExp(loraTopicPattern)
export function isLoraTopic(topic: string) { return loraTopic.test(topic) }
