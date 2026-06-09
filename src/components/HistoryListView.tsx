import type { FactCheckResult } from '../types/factCheck'

interface HistoryItem {
  id: string
  timestamp: number
  claim: string
  result: FactCheckResult | null
}

interface HistoryListViewProps {
  history: HistoryItem[]
  onViewDetail: (item: HistoryItem) => void
}

export function HistoryListView({ history, onViewDetail }: HistoryListViewProps) {
  return (
    <div className="flex-1 overflow-auto p-4">
      {history.length === 0 ? (
        <div className="flex items-center justify-center h-64 text-center">
          <div>
            <div className="text-slate-300 mb-3">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="currentColor" className="mx-auto">
                <path d="M14,2A8,8 0 0,0 6,10A8,8 0 0,0 14,18A8,8 0 0,0 22,10A8,8 0 0,0 14,2M14,16A6,6 0 0,1 8,10A6,6 0 0,1 14,4A6,6 0 0,1 20,10A6,6 0 0,1 14,16M14,7A3,3 0 0,0 11,10A3,3 0 0,0 14,13A3,3 0 0,0 17,10A3,3 0 0,0 14,7Z"/>
              </svg>
            </div>
            <p className="text-slate-500 text-[14px] font-medium">No fact-checks yet</p>
            <p className="text-slate-400 text-[12px] mt-1">Your fact-check history will appear here</p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {history.map((item) => (
            <div
              key={item.id}
              onClick={() => onViewDetail(item)}
              className="p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:bg-slate-50 hover:border-slate-300 transition-all"
            >
              <div className="flex items-start justify-between mb-2">
                <p className="text-[14px] text-slate-800 font-medium leading-relaxed flex-1 pr-3">
                  {item.claim.length > 120 ? `${item.claim.substring(0, 120)}...` : item.claim}
                </p>
                {item.result && (
                  <span className={`px-2 py-1 rounded-full text-[10px] font-semibold text-white whitespace-nowrap ${
                    item.result.credibility === 'verified' ? 'bg-emerald-600' :
                    item.result.credibility === 'fake' ? 'bg-rose-600' :
                    item.result.credibility === 'misleading' ? 'bg-amber-600' :
                    item.result.credibility === 'partially-true' ? 'bg-sky-600' :
                    item.result.credibility === 'partially-false' ? 'bg-orange-600' :
                    'bg-slate-600'
                  }`}>
                    {item.result.credibility === 'verified' ? 'Verified' :
                     item.result.credibility === 'fake' ? 'Fake' :
                     item.result.credibility === 'misleading' ? 'Misleading' :
                     item.result.credibility === 'partially-true' ? 'Partial True' :
                     item.result.credibility === 'partially-false' ? 'Partial False' :
                     'Unverified'}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {new Date(item.timestamp).toLocaleDateString()} at {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}