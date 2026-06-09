interface FactCheckInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  mode: 'quick' | 'deep'
  isLoading: boolean
  disabled?: boolean
}

export function FactCheckInput({ 
  value, 
  onChange, 
  onSubmit, 
  mode, 
  isLoading, 
  disabled = false 
}: FactCheckInputProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="p-3">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Paste a claim, headline, or statement to verify..."
          className="w-full px-3 py-2 rounded-lg text-[13px] text-slate-900 border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-200 focus:border-sky-300 placeholder:text-slate-400 resize-none h-20"
          disabled={isLoading || disabled}
        />
      </div>
      <div className="px-3 pb-3">
        <button
          onClick={onSubmit}
          disabled={isLoading || !value.trim() || disabled}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-sky-600 text-white text-[13px] font-medium py-2.5 hover:bg-sky-700 disabled:bg-slate-300 disabled:text-slate-600 transition-colors"
        >
          {isLoading 
            ? 'Analyzing…' 
            : (mode === 'quick' ? 'Run Quick Check' : 'Run Deep Check')
          }
        </button>
      </div>
    </div>
  )
}