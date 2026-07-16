import { useEffect, useState } from 'react'

const modalExitDuration = 180

export function useModalPresence(isOpen: boolean) {
  const [shouldRender, setShouldRender] = useState(isOpen)

  useEffect(() => {
    let timeoutId = 0

    if (isOpen) {
      timeoutId = window.setTimeout(() => setShouldRender(true), 0)
      return () => window.clearTimeout(timeoutId)
    }

    timeoutId = window.setTimeout(() => setShouldRender(false), modalExitDuration)
    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [isOpen])

  useEffect(() => {
    if (!shouldRender) {
      return
    }

    if (isOpen) {
      document.body.style.overflow = 'hidden'
      return () => {
        document.body.style.overflow = ''
      }
    }
  }, [isOpen, shouldRender])

  return {
    isExiting: shouldRender && !isOpen,
    shouldRender,
  }
}
