import type { FactCheckResult } from '../types/factCheck'
import { CREDIBILITY_COLORS, CREDIBILITY_LABELS } from '../types/factCheck'

interface FactCheckResultDisplayProps {
  result: FactCheckResult
  onClear: () => void
  fullPage?: boolean
  onViewDetails?: (result: FactCheckResult) => void
  claim?: string
}

export function FactCheckResultDisplay({ result, onClear, fullPage = false, onViewDetails, claim }: FactCheckResultDisplayProps) {
  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 0.8) return 'text-emerald-700'
    if (confidence >= 0.6) return 'text-amber-700'
    return 'text-rose-700'
  }

  const openFullPage = () => {
    if (onViewDetails && claim) {
      onViewDetails(result);
    } else if (typeof chrome !== 'undefined' && chrome?.runtime) {
      const url = chrome.runtime.getURL(`fullpage.html?claim=${encodeURIComponent(claim || '')}&result=${encodeURIComponent(JSON.stringify(result))}`);
      chrome.tabs.create({ url });
    }
  };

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
    <div className="mt-3 rounded-xl border border-slate-200 bg-white shadow-sm">
      {/* Header row with badge + confidence */}
      <div className="p-3 border-b border-slate-100 flex items-center justify-between">
        <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold text-white ${CREDIBILITY_COLORS[result.credibility]}`}>
          {CREDIBILITY_LABELS[result.credibility]}
        </span>
        <span className={`text-[11px] font-medium ${getConfidenceColor(result.confidence)}`}>
          {Math.round(result.confidence * 100)}% confidence
        </span>
      </div>

      {/* Label chips row */}
      <div className="px-3 pt-3">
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
                result.credibility === (key as any)
                  ? 'border-slate-300 bg-slate-50 text-slate-700'
                  : 'border-slate-200 text-slate-500'
              }`}
            >
              {label}
            </span>
          ))}
        </div>
      </div>

      <div className="p-3 space-y-3">
        {/* Short summary */}
        <div>
          <h4 className="text-[11px] font-semibold text-slate-500 mb-1">Short Summary</h4>
          <p className="text-[13px] leading-relaxed text-slate-800 m-0">
            {result.summary.length > 160
              ? result.summary.slice(0, 157) + '…'
              : result.summary}
          </p>
        </div>

        {/* Full details */}
        <div>
          <h4 className="text-[11px] font-semibold text-slate-500 mb-1">Details</h4>
          <p className="text-[13px] leading-relaxed text-slate-800 m-0">{result.reasoning}</p>
        </div>

        {result.sources.length > 0 && (
          <div>
            <h4 className="text-[11px] font-semibold text-slate-500 mb-1">Sources</h4>
            <div className="space-y-2">
              {result.sources.slice(0, 3).map((source, index) => (
                <div key={index} className="text-[12px]">
                  <a 
                    href={source} 
                    target="_blank" 
                    rel="noreferrer" 
                    className="text-sky-700 hover:text-sky-800 hover:underline block"
                  >
                    <div className="font-medium">{formatSourceTitle(source)}</div>
                    <div className="text-slate-500 text-[11px] truncate">{source}</div>
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-between items-center">
          {!fullPage && (
            <button
              onClick={openFullPage}
              className="text-[12px] text-sky-700 hover:text-sky-800 font-medium"
            >
              View Detailed Analysis →
            </button>
          )}
          <button
            onClick={onClear}
            className="text-[12px] text-slate-600 hover:text-slate-800 ml-auto"
          >
            Clear
          </button>
        </div>
      </div>
    </div>
  )
}