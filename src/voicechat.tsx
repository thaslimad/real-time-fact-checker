import React from 'react'
import ReactDOM from 'react-dom/client'
import './index.css'
import { VoiceChat } from './components/VoiceChat'
import { GeminiFactChecker } from './utils/geminiChecker'

function VoiceChatPage() {
  const [geminiChecker] = React.useState(() => {
    try {
      return new GeminiFactChecker()
    } catch (error) {
      console.error('Failed to initialize Gemini checker:', error)
      return null
    }
  })

  const handleClose = () => {
    window.close()
  }

  if (!geminiChecker) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50">
        <div className="text-center p-8 bg-white rounded-lg shadow-lg">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Configuration Error</h1>
          <p className="text-gray-700">
            Gemini API key not found. Please add VITE_GEMINI_API_KEY to your .env file and rebuild.
          </p>
        </div>
      </div>
    )
  }

  return <VoiceChat geminiChecker={geminiChecker} onClose={handleClose} />
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <VoiceChatPage />
  </React.StrictMode>,
)

