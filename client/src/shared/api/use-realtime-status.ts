import { useSyncExternalStore } from 'react'
import { getRealtimeStatus, subscribeRealtimeStatus } from './http'

export function useRealtimeStatus() {
  return useSyncExternalStore(subscribeRealtimeStatus, getRealtimeStatus, getRealtimeStatus)
}
