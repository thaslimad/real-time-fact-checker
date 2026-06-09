type Mode = 'quick' | 'deep'

interface ModeToggleProps {
  mode: Mode
  onModeChange: (mode: Mode) => void
}

export function ModeToggle({ mode, onModeChange }: ModeToggleProps) {
  return (
    <div className="mb-3">
      <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[12px]">
        <button
          type="button"
          onClick={() => onModeChange('quick')}
          className={`px-3 py-1.5 rounded-md transition-colors ${
            mode === 'quick' 
              ? 'bg-white shadow-sm border border-slate-200' 
              : 'text-slate-600'
          }`}
        >
          ⚡ Quick
        </button>
        <button
          type="button"
          onClick={() => onModeChange('deep')}
          className={`px-3 py-1.5 rounded-md transition-colors ${
            mode === 'deep' 
              ? 'bg-white shadow-sm border border-slate-200' 
              : 'text-slate-600'
          }`}
        >
          🔍 Deep
        </button>
      </div>
    </div>
  )
}