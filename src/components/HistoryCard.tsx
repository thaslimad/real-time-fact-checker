import type { FactCheckResult } from '../types/factCheck'
import { CREDIBILITY_COLORS, CREDIBILITY_LABELS } from '../types/factCheck'

interface HistoryItem {
  id: string
  timestamp: number
  claim: string
  result: FactCheckResult | null
}

interface HistoryCardProps {
  item: HistoryItem
  onClick: () => void
}

export function HistoryCard({ item, onClick }: HistoryCardProps) {
  return (
    <div 
      onClick={onClick}
      className="rounded-lg border border-slate-200 bg-white p-3 hover:shadow-sm hover:border-slate-300 transition-all cursor-pointer"
    >
      <div className="flex items-start gap-3">
        <span className={`px-2 py-1 rounded-md text-[11px] font-medium text-white ${
          item.result ? CREDIBILITY_COLORS[item.result.credibility] : 'bg-gray-400'
        }`}>
          {item.result ? CREDIBILITY_LABELS[item.result.credibility].split(' ')[0] : 'N/A'}
        </span>
        <div className="flex-1 min-w-0">
          <p className="text-[13px] text-slate-800 leading-tight mb-1 font-medium line-clamp-2">
            {item.claim.length > 60 ? `${item.claim.slice(0, 57)}...` : item.claim}
          </p>
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {new Date(item.timestamp).toLocaleString([], { 
                month: 'short', 
                day: 'numeric', 
                hour: '2-digit', 
                minute: '2-digit' 
              })}
            </span>
            {item.result && (
              <span className="font-medium">
                {Math.round(item.result.confidence * 100)}%
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}