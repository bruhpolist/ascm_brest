type WarningsToolbarProps = {
  activeCount: number
  activeTab: 'active' | 'history'
  historyCount: number
  onTabChange: (tab: 'active' | 'history') => void
}

export function WarningsToolbar({ activeCount, activeTab, historyCount, onTabChange }: WarningsToolbarProps) {
  return (
    <div className="warnings-toolbar">
      <div className="warnings-toolbar__tabs" role="tablist" aria-label="Оповещения">
        <button
          aria-selected={activeTab === 'active'}
          className={`warnings-toolbar__tab ${activeTab === 'active' ? 'warnings-toolbar__tab--active' : ''}`}
          onClick={() => onTabChange('active')}
          role="tab"
          type="button"
        >
          Активные оповещения ({activeCount})
        </button>
        <button
          aria-selected={activeTab === 'history'}
          className={`warnings-toolbar__tab ${activeTab === 'history' ? 'warnings-toolbar__tab--active' : ''}`}
          onClick={() => onTabChange('history')}
          role="tab"
          type="button"
        >
          История оповещений ({historyCount})
        </button>
      </div>

      {activeTab === 'active' ? (
        <button className="warnings-toolbar__mark-read" type="button">
          Отметить все как прочитанные
        </button>
      ) : null}
    </div>
  )
}
