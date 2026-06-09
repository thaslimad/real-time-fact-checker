import { useState, useEffect, useRef } from 'react';
import { VoiceInteraction } from '../utils/voiceInteraction';
import { GeminiFactChecker } from '../utils/geminiChecker';
import type { PageContext } from '../utils/geminiChecker';

interface VoiceChatProps {
  geminiChecker: GeminiFactChecker;
  onClose: () => void;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export function VoiceChat({ geminiChecker, onClose }: VoiceChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageContext, setPageContext] = useState<PageContext | null>(null);
  const [inputLevel, setInputLevel] = useState(0);
  const [holdRecording, setHoldRecording] = useState(false);
  
  const voiceInteractionRef = useRef<VoiceInteraction | null>(null);
  const currentAudioRef = useRef<HTMLAudioElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Initialize voice interaction
  useEffect(() => {
    try {
      voiceInteractionRef.current = new VoiceInteraction();
      voiceInteractionRef.current.setLevelCallback((level) => setInputLevel(level));
      
      // Load page context
      loadPageContext();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize voice interaction');
    }

    return () => {
      voiceInteractionRef.current?.cleanup();
      if (currentAudioRef.current) {
        currentAudioRef.current.pause();
      }
    };
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load page context from content script
  const loadPageContext = async () => {
    try {
      // Get tab ID from URL parameter (passed from main popup)
      const urlParams = new URLSearchParams(window.location.search);
      const tabIdParam = urlParams.get('tabId');
      const tabId = tabIdParam ? parseInt(tabIdParam) : null;

      let targetTab;
      if (tabId) {
        // Use the specific tab ID passed from the main popup
        console.log('Using tab ID from URL:', tabId);
        try {
          targetTab = await chrome.tabs.get(tabId);
        } catch (error) {
          console.error('Tab not found with ID:', tabId, error);
          // Tab might have been closed, fall back to active tab
          const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
          targetTab = tabs[0];
        }
      } else {
        // Fallback: try to get the most recently active tab (not the voice chat window)
        const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
        targetTab = tabs[0];
      }

      if (!targetTab?.id) {
        console.log('No target tab found');
        return;
      }

      console.log('Loading context from tab:', targetTab.id, targetTab.url);

      // Try to inject content script first
      try {
        await chrome.scripting.executeScript({
          target: { tabId: targetTab.id },
          files: ['content.js']
        });
        // Wait a bit for the script to initialize
        await new Promise(resolve => setTimeout(resolve, 300));
      } catch (injectError) {
        // Script might already be injected, which is fine
        console.log('Content script already injected or injection failed:', injectError);
      }

      const response = await chrome.tabs.sendMessage(targetTab.id, { action: 'getPageContext' });
      if (response?.context) {
        const context: PageContext = {
          url: response.context.url,
          title: response.context.title,
          content: response.context.content,
          timestamp: Date.now()
        };
        setPageContext(context);
        geminiChecker.setPageContext(context);
        console.log('Page context loaded successfully:', context.url);
      }
    } catch (err) {
      console.error('Failed to load page context:', err);
      // Set a minimal context with just the tab info
      try {
        const urlParams = new URLSearchParams(window.location.search);
        const tabIdParam = urlParams.get('tabId');
        const tabId = tabIdParam ? parseInt(tabIdParam) : null;
        
        if (tabId) {
          try {
            const tab = await chrome.tabs.get(tabId);
            const fallbackContext: PageContext = {
              url: tab.url || 'Unknown URL',
              title: tab.title || 'Unknown Page',
              content: 'Unable to extract page content. You can still ask general questions.',
              timestamp: Date.now()
            };
            setPageContext(fallbackContext);
            geminiChecker.setPageContext(fallbackContext);
            console.log('Using fallback context:', fallbackContext.url);
            return;
          } catch {
            // Tab might be closed
          }
        }
        
        // Last resort: no context
        console.log('Using voice chat without page context');
      } catch {
        console.log('Using voice chat without page context');
      }
    }
  };

  const addMessage = (role: 'user' | 'assistant', content: string) => {
    const message: Message = {
      id: Date.now().toString() + Math.random(),
      role,
      content,
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, message]);
  };

  const startRecording = async () => {
    if (!voiceInteractionRef.current) return;
    setError(null);
    try {
      await voiceInteractionRef.current.startRecording();
      setIsRecording(true);
    } catch (micError) {
      if (micError instanceof Error && micError.message.includes('microphone')) {
        setError('Microphone access denied. Please allow microphone permissions in your browser settings and try again.');
      } else {
        setError(micError instanceof Error ? micError.message : 'Failed to start recording');
      }
    }
  };

  const stopAndProcess = async () => {
    if (!voiceInteractionRef.current) return;
    setError(null);
    try {
      if (!isRecording) return;
      setIsRecording(false);
      setIsProcessing(true);
      const audioBlob = await voiceInteractionRef.current.stopRecording();
      const transcript = await voiceInteractionRef.current.transcribeAudio(audioBlob);
      if (!transcript.trim()) {
        setError('No speech detected. Please try again.');
        setIsProcessing(false);
        return;
      }
      const response = await geminiChecker.chat(transcript, true);
      addMessage('assistant', response);
      setIsSpeaking(true);
      const audio = await voiceInteractionRef.current.textToSpeech(response);
      currentAudioRef.current = audio;
      audio.onended = () => {
        setIsSpeaking(false);
        currentAudioRef.current = null;
      };
      await audio.play();
      setIsProcessing(false);
    } catch (err) {
      console.error('Voice interaction error:', err);
      let errorMsg = 'An error occurred';
      if (err instanceof Error) {
        if (err.message.includes('API key')) {
          errorMsg = 'API key error. Please check your GCP API key in .env file.';
        } else if (err.message.includes('microphone') || err.message.includes('permission')) {
          errorMsg = 'Microphone permission denied. Please allow microphone access in browser settings.';
        } else {
          errorMsg = err.message;
        }
      }
      setError(errorMsg);
      setIsRecording(false);
      setIsProcessing(false);
      setIsSpeaking(false);
    }
  };

  const handleVoiceToggle = async () => {
    if (isProcessing || isSpeaking) return;
    if (isRecording) {
      await stopAndProcess();
    } else {
      await startRecording();
    }
  };

  const handlePressStart = async () => {
    if (isProcessing || isSpeaking) return;
    setHoldRecording(true);
    if (!isRecording) await startRecording();
  };

  const handlePressEnd = async () => {
    if (!holdRecording) return;
    setHoldRecording(false);
    if (isRecording) await stopAndProcess();
  };

  const handleStopSpeaking = () => {
    if (currentAudioRef.current) {
      currentAudioRef.current.pause();
      currentAudioRef.current.currentTime = 0;
      setIsSpeaking(false);
    }
  };

  const handleClearConversation = () => {
    setMessages([]);
    geminiChecker.clearConversationHistory();
    addMessage('assistant', "All cleared! What's next?");
  };

  // Compute UI presentation values
  const lastAssistantMessage = [...messages].reverse().find(m => m.role === 'assistant') || null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-gradient-to-b from-gray-950 via-gray-900 to-gray-950 text-white">
      {/* Top bar */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="min-w-0">
          <p className="text-xs text-gray-400 truncate">{pageContext ? pageContext.title : 'Voice Assistant'}</p>
          <p className="text-[10px] text-gray-500 truncate">{pageContext?.url || ''}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadPageContext}
            disabled={isRecording || isProcessing}
            className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Refresh page context"
            title="Refresh context"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-300"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
      </div>

      {/* Center area: mic and states */}
      <div className="flex-1 flex flex-col items-center justify-center px-6">
        <div className="relative">
          {/* Pulsing rings */}
          <div className={`absolute inset-0 rounded-full ${isRecording ? 'animate-ping' : ''} bg-purple-500/20`} style={{ width: 160, height: 160 }}></div>
          <div className={`absolute inset-0 rounded-full ${isRecording ? 'animate-ping' : ''} bg-blue-500/10`} style={{ width: 220, height: 220, left: -30, top: -30 }}></div>

          {/* Mic button */}
          <button
            onClick={handleVoiceToggle}
            onMouseDown={handlePressStart}
            onMouseUp={handlePressEnd}
            onMouseLeave={handlePressEnd}
            onTouchStart={handlePressStart}
            onTouchEnd={handlePressEnd}
            disabled={isProcessing || isSpeaking}
            className={`relative h-28 w-28 rounded-full shadow-2xl transition-all flex items-center justify-center ${
              isRecording
                ? 'bg-red-500 hover:bg-red-600 scale-105'
                : 'bg-gradient-to-br from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700'
            } text-white disabled:opacity-50 disabled:cursor-not-allowed`}
            aria-label={isRecording ? 'Stop recording' : 'Start recording'}
            style={{ transform: isRecording ? `scale(${1.05 + inputLevel * 0.06})` : undefined }}
          >
            {isRecording ? (
              <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
                <rect x="6" y="6" width="12" height="12" rx="2" />
              </svg>
            ) : (
              <svg className="w-10 h-10" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
              </svg>
            )}
          </button>
        </div>

        {/* Waveform bars */}
        <div className="mt-4 h-8 flex items-end justify-center gap-1">
          {Array.from({ length: 12 }).map((_, i) => {
            const base = [6, 8, 12, 18, 22, 24, 24, 22, 18, 12, 8, 6][i];
            const height = Math.max(4, Math.min(28, base * (isRecording ? (0.4 + inputLevel * 1.2) : 0.4)));
            return (
              <div
                key={i}
                className={`w-1 rounded-sm ${isRecording ? 'bg-purple-400' : 'bg-gray-600'}`}
                style={{ height }}
              />
            );
          })}
        </div>

        {/* State label */}
        <div className="mt-6 h-6">
          {isRecording && (
            <div className="flex items-center gap-2 text-sm text-red-300">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
              <span>Listening…</span>
            </div>
          )}
          {!isRecording && isProcessing && (
            <div className="flex items-center gap-2 text-sm text-blue-300">
              <div className="flex space-x-1">
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                <div className="w-1.5 h-1.5 bg-blue-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
              </div>
              <span>Thinking…</span>
            </div>
          )}
          {isSpeaking && (
            <div className="flex items-center gap-2 text-sm text-green-300">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
              <span>Speaking…</span>
            </div>
          )}
          {!isRecording && !isProcessing && !isSpeaking && (
            <div className="text-sm text-gray-400">Tap the mic to talk</div>
          )}
        </div>

        {/* Stop speaking button when speaking */}
        {isSpeaking && (
          <button
            onClick={handleStopSpeaking}
            className="mt-4 px-3 py-1.5 rounded-full bg-white/5 hover:bg-white/10 text-gray-200 text-xs"
          >
            Stop voice
          </button>
        )}
      </div>

      {/* Response card (assistant only) */}
      <div className="px-4 pb-6">
        {(lastAssistantMessage || isProcessing) && (
          <div className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-lg p-4">
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-full bg-gradient-to-br from-purple-600 to-blue-600 flex items-center justify-center text-white">🤖</div>
              <div className="min-w-0 flex-1">
                {isProcessing && !lastAssistantMessage && (
                  <div className="flex items-center gap-2 text-sm text-gray-300">
                    <div className="flex space-x-1">
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                      <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                    </div>
                    <span>Formulating response…</span>
                  </div>
                )}
                {lastAssistantMessage && (
                  <p className="text-sm leading-relaxed text-gray-100 whitespace-pre-wrap">{lastAssistantMessage.content}</p>
                )}
              </div>
              <div className="flex flex-col gap-2">
                <button
                  onClick={handleClearConversation}
                  disabled={isRecording || isProcessing}
                  className="p-2 rounded-full bg-white/5 hover:bg-white/10 text-gray-300 disabled:opacity-40"
                  title="Clear conversation"
                  aria-label="Clear conversation"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Error toast */}
      {error && (
        <div className="px-4 pb-4">
          <div className="mx-auto max-w-2xl rounded-xl border border-red-500/20 bg-red-500/10 text-red-200 text-sm px-3 py-2">
            <div className="flex items-start gap-2">
              <span>⚠️</span>
              <span className="flex-1">{error}</span>
              <button onClick={() => setError(null)} className="text-red-300 hover:text-red-200">✕</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


