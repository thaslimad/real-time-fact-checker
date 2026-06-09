import { useState } from 'react';
import type { FactCheckResult } from '../types/factCheck';
import { PerplexityFactChecker } from '../utils/factChecker';
import { CREDIBILITY_LABELS } from '../types/factCheck';

interface DetailedAnalysisViewProps {
  claim: string;
  initialResult: FactCheckResult;
}

export function DetailedAnalysisView({ claim, initialResult }: DetailedAnalysisViewProps) {
  const [detailedResult, setDetailedResult] = useState<FactCheckResult>(initialResult);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasLoadedDetails, setHasLoadedDetails] = useState(false);
  
  // Follow-up questions state
  const [followUpData, setFollowUpData] = useState({
    why: null as string | null,
    counterEvidence: null as string | null,
    simplified: null as string | null
  });
  const [loadingFollowUp, setLoadingFollowUp] = useState({
    why: false,
    counter: false,
    simplify: false
  });
  
  // Custom question state
  const [customQuestion, setCustomQuestion] = useState('');
  const [customAnswers, setCustomAnswers] = useState<Array<{question: string, answer: string}>>([]);
  const [isLoadingCustom, setIsLoadingCustom] = useState(false);

  const loadDetailedAnalysis = async () => {
    if (hasLoadedDetails) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const checker = new PerplexityFactChecker();
      const detailed = await checker.getDetailedAnalysis(claim, initialResult);
      setDetailedResult(detailed);
      setHasLoadedDetails(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load detailed analysis');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFollowUp = async (type: 'why' | 'counter' | 'simplify') => {
    setLoadingFollowUp(prev => ({ ...prev, [type]: true }));
    
    try {
      const checker = new PerplexityFactChecker();
      
      let prompt = '';
      if (type === 'why') {
        prompt = `Explain in detail WHY this claim is ${initialResult.credibility}. Provide the reasoning and evidence behind this verdict: "${claim}"`;
      } else if (type === 'counter') {
        prompt = `Show counter-evidence or alternative perspectives to this claim: "${claim}". What are the opposing viewpoints?`;
      } else if (type === 'simplify') {
        prompt = `Explain this fact-check in simple terms that a 10-year-old could understand: "${claim}" is ${initialResult.credibility}. Why?`;
      }
      
      const response = await checker.checkFact(prompt, false);
      
      setFollowUpData(prev => ({
        ...prev,
        [type === 'why' ? 'why' : type === 'counter' ? 'counterEvidence' : 'simplified']: response.reasoning || response.summary
      }));
    } catch (error) {
      console.error('Follow-up error:', error);
    } finally {
      setLoadingFollowUp(prev => ({ ...prev, [type]: false }));
    }
  };

  const handleCustomQuestion = async () => {
    if (!customQuestion.trim()) return;
    
    setIsLoadingCustom(true);
    
    try {
      const checker = new PerplexityFactChecker();
      
      // Build context from all available information
      let context = `Original claim: "${claim}"\n`;
      context += `Verdict: ${initialResult.credibility}\n`;
      context += `Summary: ${initialResult.summary}\n`;
      
      if (detailedResult.truthExplanation) {
        context += `Truth: ${detailedResult.truthExplanation}\n`;
      }
      if (detailedResult.detailedAnalysis) {
        context += `Analysis: ${detailedResult.detailedAnalysis}\n`;
      }
      if (detailedResult.educationalContext) {
        context += `Context: ${detailedResult.educationalContext}\n`;
      }
      
      const prompt = `Based on the following fact-check analysis, please answer this question:\n\n${context}\n\nUser's Question: ${customQuestion}\n\nProvide a clear, informative answer that relates to the fact-check context above.`;
      
      const response = await checker.checkFact(prompt, false);
      
      setCustomAnswers(prev => [...prev, {
        question: customQuestion,
        answer: response.reasoning || response.summary
      }]);
      
      setCustomQuestion('');
    } catch (error) {
      console.error('Custom question error:', error);
      alert('Failed to get answer. Please try again.');
    } finally {
      setIsLoadingCustom(false);
    }
  };

  const copyToClipboard = async () => {
    const timestamp = new Date().toLocaleString();
    let text = `FACT-CHECK ANALYSIS REPORT\n`;
    text += `Generated: ${timestamp}\n`;
    text += `${'='.repeat(50)}\n\n`;
    
    text += `CLAIM:\n"${claim}"\n\n`;
    
    text += `VERDICT: ${CREDIBILITY_LABELS[initialResult.credibility]}\n`;
    text += `CONFIDENCE: ${Math.round(initialResult.confidence * 100)}%\n\n`;
    text += `${'='.repeat(50)}\n\n`;
    
    if (detailedResult.truthExplanation) {
      text += `✓ THE TRUTH:\n${detailedResult.truthExplanation}\n\n`;
    }
    
    if (detailedResult.detailedAnalysis) {
      text += `🔍 DETAILED ANALYSIS:\n${detailedResult.detailedAnalysis}\n\n`;
    }
    
    if (detailedResult.educationalContext) {
      text += `📖 EDUCATIONAL CONTEXT:\n${detailedResult.educationalContext}\n\n`;
    }
    
    if (detailedResult.keyFacts && detailedResult.keyFacts.length > 0) {
      text += `💡 KEY FACTS TO REMEMBER:\n`;
      detailedResult.keyFacts.forEach((fact, i) => {
        text += `${i + 1}. ${fact}\n`;
      });
      text += `\n`;
    }
    
    if (detailedResult.relatedNews && detailedResult.relatedNews.length > 0) {
      text += `📰 RELATED NEWS & ARTICLES:\n`;
      detailedResult.relatedNews.forEach((news, i) => {
        text += `${i + 1}. ${news.title}\n`;
        text += `   ${news.summary}\n`;
        text += `   Source: ${news.source}\n`;
        if (news.url) text += `   URL: ${news.url}\n`;
        text += `\n`;
      });
    }
    
    if (followUpData.why) {
      text += `❓ WHY IS THIS THE VERDICT?\n${followUpData.why}\n\n`;
    }
    
    if (followUpData.counterEvidence) {
      text += `🔄 COUNTER-EVIDENCE:\n${followUpData.counterEvidence}\n\n`;
    }
    
    if (followUpData.simplified) {
      text += `💡 SIMPLIFIED EXPLANATION:\n${followUpData.simplified}\n\n`;
    }
    
    if (customAnswers.length > 0) {
      text += `💬 YOUR QUESTIONS:\n`;
      customAnswers.forEach((qa, i) => {
        text += `\nQ${i + 1}: ${qa.question}\n`;
        text += `A${i + 1}: ${qa.answer}\n`;
      });
      text += `\n`;
    }
    
    if (initialResult.sources && initialResult.sources.length > 0) {
      text += `SOURCES:\n`;
      initialResult.sources.forEach((source, i) => {
        text += `${i + 1}. ${source}\n`;
      });
    }

    try {
      await navigator.clipboard.writeText(text);
      alert('Analysis copied to clipboard!');
    } catch (err) {
      console.error('Failed to copy:', err);
      alert('Failed to copy to clipboard');
    }
  };

  const downloadPDF = () => {
    const timestamp = new Date().toLocaleString();
    let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Fact-Check Analysis Report</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif;
      max-width: 800px;
      margin: 40px auto;
      padding: 20px;
      line-height: 1.6;
      color: #333;
    }
    .header {
      text-align: center;
      border-bottom: 3px solid #2563eb;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .header h1 {
      color: #2563eb;
      margin: 0 0 10px 0;
    }
    .timestamp {
      color: #666;
      font-size: 14px;
    }
    .claim-box {
      background: #f3f4f6;
      border-left: 4px solid #2563eb;
      padding: 15px 20px;
      margin: 20px 0;
      font-size: 16px;
    }
    .verdict {
      display: inline-block;
      padding: 8px 16px;
      border-radius: 20px;
      font-weight: bold;
      margin: 10px 0;
    }
    .verified { background: #10b981; color: white; }
    .fake { background: #ef4444; color: white; }
    .misleading { background: #f59e0b; color: white; }
    .partially-true { background: #eab308; color: white; }
    .partially-false { background: #f97316; color: white; }
    .unverified { background: #6b7280; color: white; }
    .section {
      margin: 30px 0;
      padding: 20px;
      border-radius: 8px;
    }
    .section-title {
      font-size: 20px;
      font-weight: bold;
      margin-bottom: 15px;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .truth-section { background: #d1fae5; border-left: 4px solid #10b981; }
    .analysis-section { background: #f9fafb; border-left: 4px solid #6b7280; }
    .context-section { background: #fae8ff; border-left: 4px solid #a855f7; }
    .facts-section { background: #fef3c7; border-left: 4px solid #eab308; }
    .news-section { background: #f9fafb; border-left: 4px solid #2563eb; }
    .followup-section { background: #dbeafe; border-left: 4px solid #3b82f6; }
    .key-fact {
      margin: 10px 0;
      padding: 10px;
      background: white;
      border-radius: 5px;
    }
    .news-item {
      margin: 15px 0;
      padding: 15px;
      background: white;
      border-radius: 5px;
    }
    .news-title {
      font-weight: bold;
      color: #2563eb;
      margin-bottom: 5px;
    }
    .news-source {
      font-size: 12px;
      color: #666;
      margin-top: 5px;
    }
    .sources {
      margin-top: 30px;
      padding: 20px;
      background: #f9fafb;
      border-radius: 8px;
    }
    ul { margin: 10px 0; padding-left: 20px; }
    li { margin: 8px 0; }
    @media print {
      body { margin: 0; padding: 20px; }
      .section { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>🔍 FACT-CHECK ANALYSIS REPORT</h1>
    <div class="timestamp">Generated: ${timestamp}</div>
  </div>

  <div class="claim-box">
    <strong>CLAIM:</strong><br>
    "${claim}"
  </div>

  <div>
    <span class="verdict ${initialResult.credibility}">${CREDIBILITY_LABELS[initialResult.credibility]}</span>
    <span style="margin-left: 15px; color: #666;">Confidence: ${Math.round(initialResult.confidence * 100)}%</span>
  </div>
`;

    if (detailedResult.truthExplanation) {
      html += `
  <div class="section truth-section">
    <div class="section-title">✓ THE TRUTH</div>
    <p>${detailedResult.truthExplanation}</p>
  </div>`;
    }

    if (detailedResult.detailedAnalysis) {
      html += `
  <div class="section analysis-section">
    <div class="section-title">🔍 DETAILED ANALYSIS</div>
    <p>${detailedResult.detailedAnalysis.replace(/\n/g, '<br>')}</p>
  </div>`;
    }

    if (detailedResult.educationalContext) {
      html += `
  <div class="section context-section">
    <div class="section-title">📖 EDUCATIONAL CONTEXT</div>
    <p>${detailedResult.educationalContext}</p>
  </div>`;
    }

    if (detailedResult.keyFacts && detailedResult.keyFacts.length > 0) {
      html += `
  <div class="section facts-section">
    <div class="section-title">💡 KEY FACTS TO REMEMBER</div>`;
      detailedResult.keyFacts.forEach((fact, i) => {
        html += `<div class="key-fact"><strong>${i + 1}.</strong> ${fact}</div>`;
      });
      html += `</div>`;
    }

    if (detailedResult.relatedNews && detailedResult.relatedNews.length > 0) {
      html += `
  <div class="section news-section">
    <div class="section-title">📰 RELATED NEWS & ARTICLES</div>`;
      detailedResult.relatedNews.forEach((news) => {
        html += `
    <div class="news-item">
      <div class="news-title">${news.title}</div>
      <p>${news.summary}</p>
      <div class="news-source">Source: ${news.source}${news.url ? ` | <a href="${news.url}">${news.url}</a>` : ''}</div>
    </div>`;
      });
      html += `</div>`;
    }

    if (followUpData.why) {
      html += `
  <div class="section followup-section">
    <div class="section-title">❓ WHY IS THIS THE VERDICT?</div>
    <p>${followUpData.why}</p>
  </div>`;
    }

    if (followUpData.counterEvidence) {
      html += `
  <div class="section followup-section">
    <div class="section-title">🔄 COUNTER-EVIDENCE</div>
    <p>${followUpData.counterEvidence}</p>
  </div>`;
    }

    if (followUpData.simplified) {
      html += `
  <div class="section followup-section">
    <div class="section-title">💡 SIMPLIFIED EXPLANATION</div>
    <p>${followUpData.simplified}</p>
  </div>`;
    }

    if (customAnswers.length > 0) {
      html += `
  <div class="section followup-section">
    <div class="section-title">💬 YOUR QUESTIONS</div>`;
      customAnswers.forEach((qa, i) => {
        html += `
    <div style="margin: 15px 0; padding: 15px; background: white; border-radius: 5px;">
      <div style="font-weight: bold; color: #2563eb; margin-bottom: 10px;">Q${i + 1}: ${qa.question}</div>
      <div>A${i + 1}: ${qa.answer}</div>
    </div>`;
      });
      html += `</div>`;
    }

    if (initialResult.sources && initialResult.sources.length > 0) {
      html += `
  <div class="sources">
    <h3>SOURCES:</h3>
    <ul>`;
      initialResult.sources.forEach((source) => {
        html += `<li><a href="${source}">${source}</a></li>`;
      });
      html += `</ul></div>`;
    }

    html += `
</body>
</html>`;

    // Create blob and download
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fact-check-analysis-${Date.now()}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    alert('Analysis downloaded! Open the HTML file and use your browser\'s "Print to PDF" feature to save as PDF.');
  };

  return (
    <div className="space-y-6">
      {/* Load Detailed Analysis Button */}
      {!hasLoadedDetails && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 text-center">
          <h3 className="text-sm font-semibold text-blue-900 mb-1.5">
            📚 Get Comprehensive Analysis
          </h3>
          <p className="text-xs text-blue-700 mb-3">
            Load detailed analysis including truth explanation, educational context, related news, and key facts
          </p>
          <button
            onClick={loadDetailedAnalysis}
            disabled={isLoading}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <span className="flex items-center gap-2 justify-center">
                <span className="inline-block animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent"></span>
                Loading...
              </span>
            ) : (
              'Load Detailed Analysis'
            )}
          </button>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-3">
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      {/* Detailed Content */}
      {hasLoadedDetails && (
        <div className="space-y-4">
          {/* Action Buttons */}
          <div className="flex gap-2">
            <button
              onClick={copyToClipboard}
              className="flex-1 px-3 py-2 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors text-sm font-medium flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copy
            </button>
            <button
              onClick={downloadPDF}
              className="flex-1 px-3 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium flex items-center justify-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Download
            </button>
          </div>

          {/* Truth Explanation Section */}
          {detailedResult.truthExplanation && (
            <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-lg p-4">
              <h3 className="text-sm font-bold text-green-900 mb-2 flex items-center gap-2">
                <span className="text-xl">✓</span>
                The Truth
              </h3>
              <p className="text-green-900 leading-relaxed text-[13px]">
                {detailedResult.truthExplanation}
              </p>
            </div>
          )}

          {/* Detailed Analysis Section */}
          {detailedResult.detailedAnalysis && (
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <h3 className="text-sm font-bold text-gray-900 mb-2 flex items-center gap-2">
                <span className="text-xl">🔍</span>
                Detailed Analysis
              </h3>
              <p className="text-gray-700 leading-relaxed text-[13px] whitespace-pre-wrap">
                {detailedResult.detailedAnalysis}
              </p>
            </div>
          )}

          {/* Educational Context Section */}
          {detailedResult.educationalContext && (
            <div className="bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
              <h3 className="text-sm font-bold text-purple-900 mb-2 flex items-center gap-2">
                <span className="text-xl">📖</span>
                Educational Context
              </h3>
              <p className="text-purple-900 leading-relaxed text-[13px]">
                {detailedResult.educationalContext}
              </p>
            </div>
          )}

          {/* Key Facts Section */}
          {detailedResult.keyFacts && detailedResult.keyFacts.length > 0 && (
            <div className="bg-gradient-to-br from-yellow-50 to-amber-50 border border-yellow-200 rounded-lg p-4">
              <h3 className="text-sm font-bold text-yellow-900 mb-3 flex items-center gap-2">
                <span className="text-xl">💡</span>
                Key Facts to Remember
              </h3>
              <ul className="space-y-2.5">
                {detailedResult.keyFacts.map((fact, index) => (
                  <li key={index} className="flex gap-2.5">
                    <span className="flex-shrink-0 w-5 h-5 bg-yellow-600 text-white rounded-full flex items-center justify-center text-xs font-bold">
                      {index + 1}
                    </span>
                    <span className="text-yellow-900 leading-relaxed flex-1 text-[13px]">{fact}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Related News Section */}
          {detailedResult.relatedNews && detailedResult.relatedNews.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-lg p-4">
              <h3 className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                <span className="text-xl">📰</span>
                Related News & Articles
              </h3>
              <div className="space-y-3">
                {detailedResult.relatedNews.map((news, index) => (
                  <div 
                    key={index} 
                    className="border border-gray-200 rounded-lg p-3 hover:shadow-md transition-shadow"
                  >
                    <h4 className="font-semibold text-gray-900 mb-1.5 text-[13px]">
                      {news.url ? (
                        <a 
                          href={news.url} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-800 hover:underline"
                        >
                          {news.title} →
                        </a>
                      ) : (
                        news.title
                      )}
                    </h4>
                    <p className="text-gray-700 text-xs mb-1.5">{news.summary}</p>
                    <p className="text-gray-500 text-[11px]">
                      <span className="font-medium">Source:</span> {news.source}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
      
      {/* Follow-up Questions Section */}
      <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-200 rounded-lg p-4">
        <h3 className="text-sm font-bold text-blue-900 mb-3 flex items-center gap-2">
          <span className="text-xl">❓</span>
          Follow-up Questions
        </h3>
        
        <div className="space-y-3">
          {/* Why? */}
          <div className="bg-white border border-blue-200 rounded-lg p-3">
            <button
              onClick={() => handleFollowUp('why')}
              disabled={loadingFollowUp.why}
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50 text-[13px]"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              {loadingFollowUp.why ? 'Loading...' : 'Why is this the verdict?'}
            </button>
            
            {followUpData.why && (
              <div className="mt-2 text-gray-700 text-[13px] leading-relaxed pl-6">
                {followUpData.why}
              </div>
            )}
          </div>
          
          {/* Counter Evidence */}
          <div className="bg-white border border-blue-200 rounded-lg p-3">
            <button
              onClick={() => handleFollowUp('counter')}
              disabled={loadingFollowUp.counter}
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50 text-[13px]"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
              {loadingFollowUp.counter ? 'Loading...' : 'Show counter-evidence'}
            </button>
            
            {followUpData.counterEvidence && (
              <div className="mt-2 text-gray-700 text-[13px] leading-relaxed pl-6">
                {followUpData.counterEvidence}
              </div>
            )}
          </div>
          
          {/* Simplify */}
          <div className="bg-white border border-blue-200 rounded-lg p-3">
            <button
              onClick={() => handleFollowUp('simplify')}
              disabled={loadingFollowUp.simplify}
              className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50 text-[13px]"
            >
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              {loadingFollowUp.simplify ? 'Loading...' : 'Simplify explanation'}
            </button>
            
            {followUpData.simplified && (
              <div className="mt-2 text-gray-700 text-[13px] leading-relaxed pl-6">
                {followUpData.simplified}
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Custom Questions Section - Ask Anything */}
      <div className="bg-gradient-to-br from-indigo-50 to-purple-50 border border-indigo-200 rounded-lg p-4">
        <h3 className="text-sm font-bold text-indigo-900 mb-2 flex items-center gap-2">
          <span className="text-xl">💬</span>
          Ask Your Own Question
        </h3>
        <p className="text-xs text-indigo-700 mb-3">
          Have more questions about this topic? Ask anything related to the analysis above.
        </p>
        
        <div className="space-y-3">
          {/* Input Area */}
          <div className="flex gap-2">
            <input
              type="text"
              value={customQuestion}
              onChange={(e) => setCustomQuestion(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCustomQuestion()}
              placeholder="e.g., Tell me more about the constitution..."
              className="flex-1 px-3 py-2 border border-indigo-300 rounded-lg text-[13px] focus:outline-none focus:ring-2 focus:ring-indigo-500"
              disabled={isLoadingCustom}
            />
            <button
              onClick={handleCustomQuestion}
              disabled={isLoadingCustom || !customQuestion.trim()}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-[13px] font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isLoadingCustom ? (
                <>
                  <span className="inline-block animate-spin rounded-full h-3 w-3 border-2 border-white border-t-transparent"></span>
                  <span>Asking...</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  <span>Ask</span>
                </>
              )}
            </button>
          </div>
          
          {/* Previous Q&A */}
          {customAnswers.length > 0 && (
            <div className="space-y-2 mt-3">
              <div className="text-xs font-semibold text-indigo-900 mb-2">Previous Questions:</div>
              {customAnswers.map((qa, index) => (
                <div key={index} className="bg-white border border-indigo-200 rounded-lg p-3">
                  <div className="font-semibold text-indigo-900 text-[13px] mb-1 flex items-start gap-2">
                    <span className="flex-shrink-0 mt-0.5">Q:</span>
                    <span className="flex-1">{qa.question}</span>
                  </div>
                  <div className="text-gray-700 text-[13px] leading-relaxed pl-5">
                    <span className="font-semibold">A:</span> {qa.answer}
                  </div>
                </div>
              ))}
            </div>
          )}
          
          {/* Suggested Questions */}
          {customAnswers.length === 0 && (
            <div className="mt-3">
              <div className="text-xs text-indigo-700 mb-2">💡 Example questions:</div>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setCustomQuestion('Can you explain this in more detail?')}
                  className="px-2 py-1 bg-white border border-indigo-200 rounded text-[11px] text-indigo-700 hover:bg-indigo-50 transition-colors"
                >
                  Explain in detail
                </button>
                <button
                  onClick={() => setCustomQuestion('What are the implications of this?')}
                  className="px-2 py-1 bg-white border border-indigo-200 rounded text-[11px] text-indigo-700 hover:bg-indigo-50 transition-colors"
                >
                  Implications?
                </button>
                <button
                  onClick={() => setCustomQuestion('Tell me more about the context')}
                  className="px-2 py-1 bg-white border border-indigo-200 rounded text-[11px] text-indigo-700 hover:bg-indigo-50 transition-colors"
                >
                  More context
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
