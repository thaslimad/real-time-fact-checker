interface HeaderProps {
  title: string
  subtitle: string
  onHistoryClick?: () => void
  onKnowledgeGraphClick?: () => void
  historyCount?: number
  showKnowledgeGraph?: boolean
}

export function Header({ title, subtitle, onHistoryClick, onKnowledgeGraphClick, historyCount, showKnowledgeGraph }: HeaderProps) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <div>
        <h2 className="text-[18px] font-semibold tracking-tight">{title}</h2>
        <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>
      </div>
      <div className="flex items-center gap-1.5">
        {showKnowledgeGraph && onKnowledgeGraphClick && (
          <button
            onClick={onKnowledgeGraphClick}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-slate-600 hover:bg-slate-50 transition-colors"
            title="View Knowledge Graph"
          >
            🌐 Graph
          </button>
        )}
        {onHistoryClick && (
          <button
            onClick={onHistoryClick}
            className="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-slate-600 hover:bg-slate-50 transition-colors"
          >
            📜 History
            {historyCount && historyCount > 0 && (
              <span className="bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded-full text-[10px] font-medium">
                {historyCount}
              </span>
            )}
          </button>
        )}
      </div>
    </div>
  )
}