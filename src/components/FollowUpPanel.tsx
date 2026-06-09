// Follow-up questions component
import { useState } from 'react';
import type { FactCheckResult } from '../types/factCheck';
import { PerplexityFactChecker } from '../utils/factChecker';

interface FollowUpPanelProps {
  claim: string;
  result: FactCheckResult;
  followUpData: {
    why: string | null;
    counterEvidence: string | null;
    simplified: string | null;
  };
  onFollowUpUpdate: (data: any) => void;
}

export function FollowUpPanel({ claim, result, followUpData, onFollowUpUpdate }: FollowUpPanelProps) {
  const [loadingStates, setLoadingStates] = useState({
    why: false,
    counter: false,
    simplify: false
  });
  
  const handleFollowUp = async (type: 'why' | 'counter' | 'simplify') => {
    setLoadingStates(prev => ({ ...prev, [type]: true }));
    
    try {
      const checker = new PerplexityFactChecker();
      
      let prompt = '';
      if (type === 'why') {
        prompt = `Explain in detail WHY this claim is ${result.credibility}. Provide the reasoning and evidence behind this verdict: "${claim}"`;
      } else if (type === 'counter') {
        prompt = `Show counter-evidence or alternative perspectives to this claim: "${claim}". What are the opposing viewpoints?`;
      } else if (type === 'simplify') {
        prompt = `Explain this fact-check in simple terms that a 10-year-old could understand: "${claim}" is ${result.credibility}. Why?`;
      }
      
      const response = await checker.checkFact(prompt, false);
      
      onFollowUpUpdate({
        ...followUpData,
        [type === 'why' ? 'why' : type === 'counter' ? 'counterEvidence' : 'simplified']: response.reasoning || response.summary
      });
    } catch (error) {
      console.error('Follow-up error:', error);
      alert('Failed to get follow-up information. Please try again.');
    } finally {
      setLoadingStates(prev => ({ ...prev, [type]: false }));
    }
  };
  
  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Follow-up Questions</h3>
      
      <div className="space-y-4">
        {/* Why? */}
        <div className="border border-gray-200 rounded-lg p-4">
          <button
            onClick={() => handleFollowUp('why')}
            disabled={loadingStates.why}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {loadingStates.why ? 'Loading...' : 'Why is this the verdict?'}
          </button>
          
          {followUpData.why && (
            <div className="mt-3 text-gray-700 text-sm leading-relaxed pl-7">
              {followUpData.why}
            </div>
          )}
        </div>
        
        {/* Counter Evidence */}
        <div className="border border-gray-200 rounded-lg p-4">
          <button
            onClick={() => handleFollowUp('counter')}
            disabled={loadingStates.counter}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
            </svg>
            {loadingStates.counter ? 'Loading...' : 'Show counter-evidence'}
          </button>
          
          {followUpData.counterEvidence && (
            <div className="mt-3 text-gray-700 text-sm leading-relaxed pl-7">
              {followUpData.counterEvidence}
            </div>
          )}
        </div>
        
        {/* Simplify */}
        <div className="border border-gray-200 rounded-lg p-4">
          <button
            onClick={() => handleFollowUp('simplify')}
            disabled={loadingStates.simplify}
            className="flex items-center gap-2 text-blue-600 hover:text-blue-700 font-medium disabled:opacity-50"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
            {loadingStates.simplify ? 'Loading...' : 'Simplify explanation'}
          </button>
          
          {followUpData.simplified && (
            <div className="mt-3 text-gray-700 text-sm leading-relaxed pl-7">
              {followUpData.simplified}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
