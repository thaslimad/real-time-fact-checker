interface ErrorDisplayProps {
  error: string
}

export function ErrorDisplay({ error }: ErrorDisplayProps) {
  return (
    <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
      <p className="text-[12px] text-rose-700 m-0">❌ {error}</p>
    </div>
  )
}