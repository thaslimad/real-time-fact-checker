// Full-page detailed results view
import { useState, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { PerplexityFactChecker } from './utils/factChecker';
import type { FactCheckResult } from './types/factCheck';
import { FactCheckResultDisplay } from './components/FactCheckResultDisplay';
import { ExportSharePanel } from './components/ExportSharePanel';
import { FollowUpPanel } from './components/FollowUpPanel';
import { DetailedAnalysisView } from './components/DetailedAnalysisView';
import { KnowledgeGraph } from './components/KnowledgeGraph';
import { KnowledgeGraphBuilder } from './utils/graphBuilder';
import type { KnowledgeGraphData } from './types/knowledgeGraph';

interface HistoryItem {
  id: string;
  timestamp: number;
  claim: string;
  result: FactCheckResult | null;
}

function FullPageApp() {
  const [claim, setClaim] = useState<string>('');
  const [result, setResult] = useState<FactCheckResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'quick' | 'deep'>('deep');
  const [followUpData, setFollowUpData] = useState<{
    why: string | null;
    counterEvidence: string | null;
    simplified: string | null;
  }>({
    why: null,
    counterEvidence: null,
    simplified: null
  });
  const [view, setView] = useState<'factcheck' | 'knowledge-graph'>('factcheck');
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [graphData, setGraphData] = useState<KnowledgeGraphData>({ nodes: [], edges: [] });
  
  const graphBuilder = useMemo(() => new KnowledgeGraphBuilder(), []);
  
  useEffect(() => {
    // Get view type from URL
    const params = new URLSearchParams(window.location.search);
    const viewParam = params.get('view');
    
    if (viewParam === 'knowledge-graph') {
      setView('knowledge-graph');
      // Load history from localStorage
      const savedHistory = localStorage.getItem('factChecker-history');
      if (savedHistory) {
        try {
          const parsedHistory = JSON.parse(savedHistory);
          setHistory(parsedHistory);
          const newGraphData = graphBuilder.buildGraph(parsedHistory);
          setGraphData(newGraphData);
        } catch (error) {
          console.error('Failed to parse history:', error);
        }
      }
      return;
    }
    
    // Original factcheck view logic
    const claimParam = params.get('claim');
    const resultParam = params.get('result');
    
    if (claimParam) {
      setClaim(claimParam);
      
      // Check if we have a pre-existing result
      if (resultParam) {
        try {
          const parsedResult = JSON.parse(decodeURIComponent(resultParam));
          setResult(parsedResult);
        } catch (e) {
          // If result parsing fails, do a fresh check
          checkFact(claimParam);
        }
      } else {
        checkFact(claimParam);
      }
    }
  }, []);
  
  const checkFact = async (claimText: string) => {
    setIsLoading(true);
    setError(null);
    setResult(null);
    setFollowUpData({ why: null, counterEvidence: null, simplified: null });
    
    try {
      const checker = new PerplexityFactChecker();
      const factResult = await checker.checkFact(claimText, mode === 'quick');
      setResult(factResult);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleNewCheck = () => {
    const newClaim = prompt('Enter a claim to fact-check:');
    if (newClaim) {
      setClaim(newClaim);
      checkFact(newClaim);
    }
  };
  
  if (view === 'knowledge-graph') {
    return (
      <div className="w-screen h-screen bg-slate-900">
        {/* Header */}
        <header className="bg-slate-800 border-b border-slate-700 sticky top-0 z-20 shadow-lg">
          <div className="px-6 py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <h1 className="text-2xl font-bold text-white">Knowledge Graph</h1>
                <span className="text-sm text-slate-400">3D Visualization of Your Fact-Checks</span>
              </div>
              <button
                onClick={() => window.close()}
                className="px-4 py-2 bg-slate-700 text-white rounded-lg hover:bg-slate-600 transition-colors text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        </header>
        
        {/* Knowledge Graph */}
        <div className="w-full" style={{ height: 'calc(100vh - 73px)' }}>
          {graphData.nodes.length > 0 ? (
            <KnowledgeGraph data={graphData} />
          ) : (
            <div className="flex items-center justify-center h-full">
              <div className="text-center text-white">
                <div className="text-6xl mb-4">📊</div>
                <h2 className="text-2xl font-bold mb-2">No Data Available</h2>
                <p className="text-slate-400">Start fact-checking to build your knowledge graph!</p>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <h1 className="text-2xl font-bold text-gray-900">Fact Check Results</h1>
              <button
                onClick={handleNewCheck}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                New Check
              </button>
            </div>
            
            <div className="flex items-center gap-3">
              <label className="text-sm text-gray-600">Mode:</label>
              <div className="flex bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => setMode('quick')}
                  className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                    mode === 'quick'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Quick
                </button>
                <button
                  onClick={() => setMode('deep')}
                  className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                    mode === 'deep'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Deep
                </button>
              </div>
            </div>
          </div>
        </div>
      </header>
      
      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* Claim Display */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 mb-6">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-2">
            Claim Being Checked
          </h2>
          <p className="text-xl text-gray-900 leading-relaxed">
            {claim || 'No claim provided'}
          </p>
        </div>
        
        {/* Loading State */}
        {isLoading && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-4 border-blue-500 border-t-transparent mb-4"></div>
            <p className="text-gray-600">Analyzing claim...</p>
          </div>
        )}
        
        {/* Error State */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 mb-6">
            <h3 className="text-red-800 font-semibold mb-2">Error</h3>
            <p className="text-red-700">{error}</p>
          </div>
        )}
        
        {/* Results */}
        {result && (
          <div className="space-y-6">
            {/* Main Result */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <FactCheckResultDisplay result={result} onClear={() => {}} fullPage claim={claim} />
            </div>
            
            {/* Detailed Analysis View */}
            <DetailedAnalysisView claim={claim} initialResult={result} />
            
            {/* Follow-up Panel */}
            <FollowUpPanel
              claim={claim}
              result={result}
              followUpData={followUpData}
              onFollowUpUpdate={setFollowUpData}
            />
            
            {/* Export/Share Panel */}
            <ExportSharePanel
              claim={claim}
              result={result}
              followUpData={followUpData}
            />
          </div>
        )}
      </main>
    </div>
  );
}

// Mount app
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(<FullPageApp />);
}
