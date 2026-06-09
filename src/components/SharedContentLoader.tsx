import { useEffect, useState } from 'react';
import { ShareUtils } from '../utils/shareUtils';
import type { ShareableFactCheck, ShareableKnowledgeGraph } from '../utils/shareUtils';
import { FactCheckResultDisplay } from './FactCheckResultDisplay';
import { KnowledgeGraph } from './KnowledgeGraph';

interface SharedContentLoaderProps {
  onClose: () => void;
}

export function SharedContentLoader({ onClose }: SharedContentLoaderProps) {
  const [contentType, setContentType] = useState<'fact' | 'graph' | null>(null);
  const [factCheckData, setFactCheckData] = useState<ShareableFactCheck | null>(null);
  const [graphData, setGraphData] = useState<ShareableKnowledgeGraph | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Parse URL parameters
    const urlParams = new URLSearchParams(window.location.search);
    const shareType = urlParams.get('share');
    const shareData = urlParams.get('data');

    if (!shareType || !shareData) {
      return;
    }

    try {
      const decoded = ShareUtils.decodeFromBase64(shareData);
      
      if (shareType === 'fact') {
        setContentType('fact');
        setFactCheckData(decoded as ShareableFactCheck);
      } else if (shareType === 'graph') {
        setContentType('graph');
        setGraphData(decoded as ShareableKnowledgeGraph);
      }
    } catch (err) {
      console.error('Failed to load shared content:', err);
      setError('Failed to load shared content. The link may be corrupted or invalid.');
    }
  }, []);

  if (!contentType) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-600 to-purple-600 text-white px-6 py-4 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold">Shared Content</h1>
          <p className="text-sm text-blue-100">
            {contentType === 'fact' ? 'Fact Check Result' : 'Knowledge Graph'}
          </p>
        </div>
        <button
          onClick={onClose}
          className="bg-white/20 hover:bg-white/30 p-2 rounded-lg transition-colors"
          title="Close shared content"
          aria-label="Close"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Content */}
      {error ? (
        <div className="p-6">
          <div className="bg-red-50 border border-red-200 rounded-lg p-4 text-red-800">
            <div className="flex items-start gap-3">
              <svg className="w-6 h-6 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <h3 className="font-semibold mb-1">Error Loading Shared Content</h3>
                <p className="text-sm">{error}</p>
              </div>
            </div>
          </div>
        </div>
      ) : contentType === 'fact' && factCheckData ? (
        <div className="p-6 overflow-y-auto h-[calc(100vh-80px)]">
          <div className="max-w-4xl mx-auto">
            {/* Shared Info Banner */}
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <svg className="w-6 h-6 flex-shrink-0 text-blue-600 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                </svg>
                <div className="text-sm text-blue-800">
                  <div className="font-semibold mb-1">Shared Fact Check Result</div>
                  <div className="text-xs text-blue-700">
                    Shared on {new Date(factCheckData.timestamp).toLocaleString()}
                  </div>
                </div>
              </div>
            </div>

            {/* Fact Check Display */}
            <FactCheckResultDisplay 
              result={factCheckData.result}
              claim={factCheckData.claim}
              onClear={() => {}}
              onViewDetails={() => {}}
            />
          </div>
        </div>
      ) : contentType === 'graph' && graphData ? (
        <div className="w-full h-[calc(100vh-80px)]">
          {/* Summary Banner */}
          <div className="absolute top-20 left-1/2 transform -translate-x-1/2 z-10 bg-white/90 backdrop-blur-md rounded-lg shadow-lg p-4 max-w-md">
            <div className="text-sm">
              <div className="font-semibold mb-2 text-gray-900">Shared Knowledge Graph</div>
              <div className="grid grid-cols-2 gap-2 text-xs text-gray-700">
                <div>
                  <span className="font-medium">Facts:</span> {graphData.summary.totalNodes}
                </div>
                <div>
                  <span className="font-medium">Links:</span> {graphData.summary.totalEdges}
                </div>
                <div>
                  <span className="font-medium">✓ Verified:</span> {graphData.summary.verifiedCount}
                </div>
                <div>
                  <span className="font-medium">✗ False:</span> {graphData.summary.fakeCount}
                </div>
              </div>
              <div className="text-xs text-gray-500 mt-2">
                Shared on {new Date(graphData.timestamp).toLocaleString()}
              </div>
            </div>
          </div>

          {/* Knowledge Graph */}
          <KnowledgeGraph data={graphData.data} />
        </div>
      ) : null}
    </div>
  );
}
