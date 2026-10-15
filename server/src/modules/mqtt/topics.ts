// Один и тот же шаблон используется при приёме сообщений и в SQL-выборке.
export const decodedTopicPattern = '(^|/)decoded(/|$)'
const decodedTopic = new RegExp(decodedTopicPattern)

export function isDecodedTopic(topic: string) {
  return decodedTopic.test(topic)
}
