interface FixedHeaderProps {
  currentView: 'history' | 'detail' | 'detailed-analysis' | 'knowledge-graph'
  onBack: () => void
}

export function FixedHeader({ currentView, onBack }: FixedHeaderProps) {
  const getTitle = () => {
    if (currentView === 'history') return 'History'
    if (currentView === 'detailed-analysis') return 'Detailed Analysis'
    if (currentView === 'knowledge-graph') return 'Knowledge Graph'
    return 'Details'
  }

  const getSubtitle = () => {
    if (currentView === 'history') return 'Previous fact-checks'
    if (currentView === 'detailed-analysis') return 'Comprehensive analysis with educational context'
    if (currentView === 'knowledge-graph') return '3D visualization of your questions and relationships'
    return 'Fact-check result'
  }

  return (
    <div className="sticky top-0 bg-white border-b border-slate-200 p-4 flex items-center gap-3 z-10">
      <button
        onClick={onBack}
        className="p-1 rounded-md text-slate-600 hover:bg-slate-50 transition-colors"
      >
        ← Back
      </button>
      <div>
        <h2 className="text-[18px] font-semibold tracking-tight">
          {getTitle()}
        </h2>
        <p className="text-[11px] text-slate-500 mt-0.5">
          {getSubtitle()}
        </p>
      </div>
    </div>
  )
}