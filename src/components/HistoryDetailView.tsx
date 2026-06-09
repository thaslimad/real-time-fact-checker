import type { FactCheckResult } from '../types/factCheck'
import { CREDIBILITY_COLORS, CREDIBILITY_LABELS } from '../types/factCheck'

interface HistoryItem {
  id: string
  timestamp: number
  claim: string
  result: FactCheckResult | null
}

interface HistoryDetailViewProps {
  item: HistoryItem
}

export function HistoryDetailView({ item }: HistoryDetailViewProps) {
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-emerald-700'
    if (confidence >= 0.6) return 'text-amber-700'
    return 'text-rose-700'
  }

  const formatSourceTitle = (url: string) => {
    try {
      const urlObj = new URL(url)
      const domain = urlObj.hostname.replace('www.', '')
      
      // Extract title from pathname or use domain
      const path = urlObj.pathname
      const segments = path.split('/').filter(s => s.length > 0)
      
      if (segments.length > 0) {
        const lastSegment = segments[segments.length - 1]
        // Convert slug to readable title
        const title = lastSegment
          .replace(/[-_]/g, ' ')
          .replace(/\.(html|htm|php)$/, '')
          .replace(/\b\w/g, l => l.toUpperCase())
        
        return title.length > 50 ? domain : title
      }
      
      return domain
    } catch {
      return url.length > 50 ? url.substring(0, 47) + '...' : url
    }
  }

  return (
    <div className="p-4">
      <div className="space-y-4">
        {/* Original Claim */}
        <div>
          <h3 className="text-[13px] font-semibold text-slate-500 mb-2">Original Claim</h3>
          <p className="text-[14px] text-slate-800 leading-relaxed p-3 bg-slate-50 rounded-lg">
            {item.claim}
          </p>
        </div>

        {item.result && (
          <>
            {/* Credibility Assessment */}
            <div className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-lg">
              <span className={`px-3 py-1.5 rounded-full text-[12px] font-semibold text-white ${CREDIBILITY_COLORS[item.result.credibility]}`}>
                {CREDIBILITY_LABELS[item.result.credibility]}
              </span>
              <span className={`text-[12px] font-medium ${getConfidenceColor(item.result.confidence)}`}>
                {Math.round(item.result.confidence * 100)}% confidence
              </span>
            </div>

            {/* Label chips */}
            <div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  { key: 'verified', label: 'Real / Verified' },
                  { key: 'fake', label: 'Fake' },
                  { key: 'partially-true', label: 'Partial True' },
                  { key: 'partially-false', label: 'Partial False' },
                  { key: 'misleading', label: 'Misleading' },
                  { key: 'unverified', label: 'Unverified' },
                ].map(({ key, label }) => (
                  <span
                    key={key}
                    className={`px-2 py-1 rounded-full border text-[11px] ${
                      item.result!.credibility === (key as any)
                        ? 'border-slate-300 bg-slate-50 text-slate-700'
                        : 'border-slate-200 text-slate-500'
                    }`}
                  >
                    {label}
                  </span>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div>
              <h3 className="text-[13px] font-semibold text-slate-500 mb-2">Short Summary</h3>
              <p className="text-[14px] text-slate-800 leading-relaxed">
                {item.result.summary}
              </p>
            </div>

            {/* Analysis */}
            <div>
              <h3 className="text-[13px] font-semibold text-slate-500 mb-2">Details</h3>
              <p className="text-[14px] text-slate-800 leading-relaxed">
                {item.result.reasoning}
              </p>
            </div>

            {/* Sources */}
            {item.result.sources.length > 0 && (
              <div>
                <h3 className="text-[13px] font-semibold text-slate-500 mb-2">Sources</h3>
                <div className="space-y-3">
                  {item.result.sources.map((source, index) => (
                    <div key={index} className="text-[13px]">
                      <a 
                        href={source} 
                        target="_blank" 
                        rel="noreferrer" 
                        className="text-sky-700 hover:text-sky-800 hover:underline block"
                      >
                        <div className="font-medium mb-1">{formatSourceTitle(source)}</div>
                        <div className="text-slate-500 text-[12px] break-all">{source}</div>
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Timestamp */}
            <div className="pt-4 border-t border-slate-200">
              <p className="text-[12px] text-slate-500">
                Checked on {new Date(item.timestamp).toLocaleString()}
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  )
}