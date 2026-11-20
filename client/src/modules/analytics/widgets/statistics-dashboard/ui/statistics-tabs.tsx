import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { StatisticsTab, StatisticsTabId } from '../model/statistics-data'
import { statisticsTabs } from '../model/statistics-data'

type StatisticsTabsProps = {
  activeTab: StatisticsTabId
  onTabChange: (tab: StatisticsTabId) => void
  tabs?: StatisticsTab[]
}

export function StatisticsTabs({ activeTab, onTabChange, tabs = statisticsTabs }: StatisticsTabsProps) {
  const activeButton = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  const [bounds, setBounds] = useState({ overflow: false, previous: false, next: false })
  const overflow = bounds.overflow
  useEffect(() => {
    const element = scroller.current
    if (!element) return
    const update = () => {
      const offset = Math.abs(element.scrollLeft)
      const next = { overflow: element.scrollWidth > element.clientWidth + 1, previous: offset > 1, next: offset + element.clientWidth < element.scrollWidth - 1 }
      setBounds(current => current.overflow === next.overflow && current.previous === next.previous && current.next === next.next ? current : next)
    }
    const observer = new ResizeObserver(update)
    observer.observe(element)
    element.addEventListener('scroll', update)
    update()
    return () => { observer.disconnect(); element.removeEventListener('scroll', update) }
  }, [tabs.length])
  useEffect(() => {
    let cancelled = false
    void document.fonts.ready.then(() => {
      if (!cancelled) activeButton.current?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' })
    })
    return () => { cancelled = true }
  }, [activeTab, tabs.length, overflow])
  function scroll(direction: number) {
    const element = scroller.current
    if (element) element.scrollBy({ left: direction * (getComputedStyle(element).direction === 'rtl' ? -1 : 1) * element.clientWidth * .7, behavior: 'instant' })
  }
  return (
    <nav className="statistics-tabs-shell" aria-label="Разделы статистики">
      {overflow ? <button className="statistics-tabs-arrow" type="button" aria-label="Предыдущие разделы" disabled={!bounds.previous} onClick={() => scroll(-1)}><ChevronLeft size={18} aria-hidden="true" /></button> : null}
      <div className="statistics-tabs" ref={scroller}>
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = tab.id === activeTab
          return (
            <button
              className={isActive ? 'statistics-tabs__button statistics-tabs__button--active' : 'statistics-tabs__button'}
              aria-current={isActive ? 'page' : undefined}
              key={tab.id}
              ref={isActive ? activeButton : undefined}
              onClick={() => onTabChange(tab.id)}
              type="button"
            >
              <Icon aria-hidden="true" size={18} strokeWidth={2} />
              <span>{tab.label}</span>
            </button>
          )
        })}
      </div>
      {overflow ? <button className="statistics-tabs-arrow" type="button" aria-label="Следующие разделы" disabled={!bounds.next} onClick={() => scroll(1)}><ChevronRight size={18} aria-hidden="true" /></button> : null}
    </nav>
  )
}
