import { useMemo, useState, useEffect } from 'react'
import './App.css'
import { PerplexityFactChecker } from './utils/factChecker'
import { GeminiFactChecker } from './utils/geminiChecker'
import type { FactCheckState, FactCheckResult } from './types/factCheck'
import { Header } from './components/Header'
import { FixedHeader } from './components/FixedHeader'
import { ModeToggle } from './components/ModeToggle'
import { FactCheckInput } from './components/FactCheckInput'
import { FactCheckResultDisplay } from './components/FactCheckResultDisplay'
import { ErrorDisplay } from './components/ErrorDisplay'
import { HistoryListView } from './components/HistoryListView'
import { HistoryDetailView } from './components/HistoryDetailView'
import { DetailedAnalysisView } from './components/DetailedAnalysisView'
import { KnowledgeGraph } from './components/KnowledgeGraph'
import { KnowledgeGraphBuilder } from './utils/graphBuilder'
import type { KnowledgeGraphData } from './types/knowledgeGraph'
import { SharedContentLoader } from './components/SharedContentLoader'

interface HistoryItem {
  id: string
  timestamp: number
  claim: string
  result: FactCheckState['result']
}

function App() {
  const [inputValue, setInputValue] = useState('')
  const [factCheckState, setFactCheckState] = useState<FactCheckState>({
    isLoading: false,
    result: null,
    error: null
  })
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [currentView, setCurrentView] = useState<'main' | 'history' | 'detail' | 'detailed-analysis' | 'knowledge-graph'>('main')
  const [selectedHistoryItem, setSelectedHistoryItem] = useState<HistoryItem | null>(null)
  const [detailedAnalysisClaim, setDetailedAnalysisClaim] = useState<string>('')
  const [detailedAnalysisResult, setDetailedAnalysisResult] = useState<FactCheckResult | null>(null)
  const [graphData, setGraphData] = useState<KnowledgeGraphData>({ nodes: [], edges: [] })
  const [showSharedContent, setShowSharedContent] = useState(false)

  // Use Gemini as the primary fact checker
  const geminiChecker = useMemo(() => {
    try {
      return new GeminiFactChecker()
    } catch (error) {
      console.error('Failed to initialize Gemini checker:', error)
      return null
    }
  }, [])
  
  // Fallback to Perplexity if Gemini is not available
  const perplexityChecker = useMemo(() => {
    try {
      return new PerplexityFactChecker()
    } catch (error) {
      console.error('Failed to initialize Perplexity checker:', error)
      return null
    }
  }, [])
  
  const factChecker = geminiChecker || perplexityChecker
  const graphBuilder = useMemo(() => new KnowledgeGraphBuilder(), [])
  const [mode, setMode] = useState<'quick' | 'deep'>('quick')

  // Load history from localStorage on mount
  useEffect(() => {
    // Always load history first
    const savedHistory = localStorage.getItem('factChecker-history')
    if (savedHistory) {
      try {
        setHistory(JSON.parse(savedHistory))
      } catch (error) {
        console.error('Failed to parse history:', error)
      }
    }

    // Then check for shared content - only show if data parameter is present
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('share') && urlParams.has('data')) {
      setShowSharedContent(true);
      return;
    }

    // Check for pending fact-check from context menu
    chrome.storage.local.get(['pendingFactCheck', 'timestamp'], (result) => {
      if (result.pendingFactCheck) {
        // Only use if timestamp is recent (within last 5 seconds)
        const now = Date.now()
        if (result.timestamp && (now - result.timestamp) < 5000) {
          setInputValue(result.pendingFactCheck)
          // Automatically start fact-checking
          setTimeout(() => {
            const checkPending = async () => {
              if (!factChecker) {
                setFactCheckState({
                  isLoading: false,
                  result: null,
                  error: 'AI service not available. Please check your API keys.'
                })
                return
              }

              setFactCheckState({
                isLoading: true,
                result: null,
                error: null
              })

              try {
                const checkResult = await factChecker.checkFact(result.pendingFactCheck, mode === 'quick')
                setFactCheckState({
                  isLoading: false,
                  result: checkResult,
                  error: null
                })
                
                if (checkResult) {
                  const historyItem: HistoryItem = {
                    id: Date.now().toString(),
                    timestamp: Date.now(),
                    claim: result.pendingFactCheck,
                    result: checkResult
                  }
                  setHistory(prev => [historyItem, ...prev].slice(0, 100))
                }
              } catch (error) {
                setFactCheckState({
                  isLoading: false,
                  result: null,
                  error: error instanceof Error ? error.message : 'An unknown error occurred'
                })
              }
            }
            checkPending()
          }, 100)
        }
        // Clear the pending fact-check
        chrome.storage.local.remove(['pendingFactCheck', 'timestamp'])
      }
    })
  }, [])

  // Save history to localStorage when it changes
  useEffect(() => {
    localStorage.setItem('factChecker-history', JSON.stringify(history))
  }, [history])

  // Update graph data when history changes
  useEffect(() => {
    if (history.length > 0) {
      const newGraphData = graphBuilder.buildGraph(history)
      setGraphData(newGraphData)
    }
  }, [history, graphBuilder])

  const handleFactCheck = async () => {
    if (!inputValue.trim()) {
      setFactCheckState({
        isLoading: false,
        result: null,
        error: 'Please enter a claim to fact-check!'
      })
      return
    }

    if (!factChecker) {
      setFactCheckState({
        isLoading: false,
        result: null,
        error: 'AI service not available. Please check your API keys.'
      })
      return
    }

    setFactCheckState({
      isLoading: true,
      result: null,
      error: null
    })

    try {
      const result = await factChecker.checkFact(inputValue.trim(), mode === 'quick' ? true : false)
      setFactCheckState({
        isLoading: false,
        result,
        error: null
      })
      
      // Add to history if result is valid
      if (result) {
        const historyItem: HistoryItem = {
          id: Date.now().toString(),
          timestamp: Date.now(),
          claim: inputValue.trim(),
          result
        }
        setHistory(prev => [historyItem, ...prev].slice(0, 100)) // Keep last 100 items
      }
    } catch (error) {
      setFactCheckState({
        isLoading: false,
        result: null,
        error: error instanceof Error ? error.message : 'An unknown error occurred'
      })
    }
  }

  // remove separate quick handler; single handler respects selected mode

  const handleClear = () => {
    setInputValue('')
    setFactCheckState({
      isLoading: false,
      result: null,
      error: null
    })
  }

  const handleViewDetail = (item: HistoryItem) => {
    setSelectedHistoryItem(item)
    setCurrentView('detail')
  }

  const handleViewDetailedAnalysis = (result: FactCheckResult) => {
    setDetailedAnalysisClaim(inputValue)
    setDetailedAnalysisResult(result)
    setCurrentView('detailed-analysis')
  }

  // Update body class when view changes
  useEffect(() => {
    if (currentView === 'knowledge-graph') {
      document.body.classList.add('fullscreen')
      document.documentElement.classList.add('fullscreen')
    } else {
      document.body.classList.remove('fullscreen')
      document.documentElement.classList.remove('fullscreen')
    }
  }, [currentView])

  return (
    <div className={`${currentView === 'knowledge-graph' ? 'w-screen h-screen' : 'w-full h-full'} bg-white text-slate-900 flex flex-col overflow-hidden`}>
      {/* Shared Content Loader - Modal Overlay */}
      {showSharedContent && (
        <SharedContentLoader 
          onClose={() => {
            setShowSharedContent(false);
            // Clear URL parameters
            window.history.replaceState({}, '', window.location.pathname);
          }} 
        />
      )}

      {/* Fixed Header */}
      {currentView !== 'main' && (
        <FixedHeader 
          currentView={currentView}
          onBack={() => {
            if (currentView === 'detail') {
              setCurrentView('history')
            } else if (currentView === 'detailed-analysis') {
              setCurrentView('main')
            } else if (currentView === 'knowledge-graph') {
              setCurrentView('main')
            } else {
              setCurrentView('main')
            }
          }}
        />
      )}

      {/* Scrollable Content */}
      <div className={`flex-1 w-full ${currentView === 'knowledge-graph' ? 'overflow-hidden' : 'overflow-y-auto'}`}>
        {currentView === 'main' ? (
          <div className="w-full p-4 pb-6">
            <Header 
              title="Fact Checker"
              subtitle={geminiChecker ? "AI-powered verification using Gemini" : "AI-powered verification"}
              historyCount={history.length}
              onHistoryClick={() => setCurrentView('history')}
              onKnowledgeGraphClick={() => setCurrentView('knowledge-graph')}
              showKnowledgeGraph={history.length > 0}
            />

            {/* Voice Chat Button */}
            {geminiChecker && (
              <div className="mb-4">
                <button
                  onClick={async () => {
                    try {
                      // Get current tab info before opening voice chat
                      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
                      
                      // Pass tab ID via URL parameter so voice chat can access the page
                      const url = tab?.id 
                        ? chrome.runtime.getURL(`voicechat.html?tabId=${tab.id}`)
                        : chrome.runtime.getURL('voicechat.html');
                      
                      // Open voice chat in a new window (fixes microphone permission issues)
                      chrome.windows.create({
                        url,
                        type: 'popup',
                        width: 500,
                        height: 700
                      });
                    } catch (error) {
                      console.error('Failed to open voice chat:', error);
                    }
                  }}
                  className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-md transition-all duration-200 flex items-center justify-center gap-2"
                >
                  <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                    <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
                  </svg>
                  <span>Voice Chat with AI</span>
                  <span className="text-xs bg-white/20 px-2 py-0.5 rounded-full">New!</span>
                </button>
              </div>
            )}
            
            <ModeToggle 
              mode={mode}
              onModeChange={setMode}
            />

            <FactCheckInput 
              value={inputValue}
              onChange={setInputValue}
              isLoading={factCheckState.isLoading}
              mode={mode}
              onSubmit={handleFactCheck}
            />

            {factCheckState.error && (
              <ErrorDisplay error={factCheckState.error} />
            )}

            {factCheckState.result && (
              <FactCheckResultDisplay 
                result={factCheckState.result}
                claim={inputValue}
                onClear={handleClear}
                onViewDetails={handleViewDetailedAnalysis}
              />
            )}
          </div>
      ) : currentView === 'history' ? (
        <HistoryListView 
          history={history}
          onViewDetail={handleViewDetail}
        />
      ) : currentView === 'detail' ? (
        /* Detail Page */
        selectedHistoryItem && (
          <HistoryDetailView item={selectedHistoryItem} />
        )
      ) : currentView === 'detailed-analysis' ? (
        /* Detailed Analysis Page */
        detailedAnalysisResult && (
          <div className="p-4">
            <DetailedAnalysisView 
              claim={detailedAnalysisClaim} 
              initialResult={detailedAnalysisResult} 
            />
          </div>
        )
      ) : currentView === 'knowledge-graph' ? (
        /* Knowledge Graph View */
        <div className="w-full h-full">
          <KnowledgeGraph data={graphData} />
        </div>
      ) : null}
      </div>
    </div>
  )
}

export default App
