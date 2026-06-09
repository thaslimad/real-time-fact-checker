// Background service worker for context menu and API calls
import { PerplexityFactChecker } from './utils/factChecker';
import { GeminiFactChecker } from './utils/geminiChecker';

let factChecker: GeminiFactChecker | PerplexityFactChecker | null = null;

// Initialize fact checker - prefer Gemini over Perplexity
try {
  factChecker = new GeminiFactChecker();
  console.log('Using Gemini fact checker');
} catch (error) {
  console.log('Gemini not available, trying Perplexity...');
  try {
    factChecker = new PerplexityFactChecker();
    console.log('Using Perplexity fact checker');
  } catch (fallbackError) {
    console.error('Failed to initialize any fact checker:', fallbackError);
  }
}

// Create context menu
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'factcheck-selection',
    title: 'Fact-check selection',
    contexts: ['selection']
  });
  
  chrome.contextMenus.create({
    id: 'scan-page',
    title: 'Scan page for claims',
    contexts: ['page']
  });
});

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab?.id) return;
  
  if (info.menuItemId === 'factcheck-selection' && info.selectionText) {
    // Store the selected text in storage for popup to retrieve
    await chrome.storage.local.set({ 
      pendingFactCheck: info.selectionText,
      timestamp: Date.now()
    });
    
    // Open the extension popup in a new window
    // Get current window to calculate center position
    const currentWindow = await chrome.windows.getCurrent();
    const width = 400;
    const height = 600;
    
    // Calculate center position based on current window, or use defaults
    const left = currentWindow.left !== undefined && currentWindow.width !== undefined
      ? Math.round(currentWindow.left + (currentWindow.width - width) / 2)
      : 100;
    const top = currentWindow.top !== undefined && currentWindow.height !== undefined
      ? Math.round(currentWindow.top + (currentWindow.height - height) / 2)
      : 100;
    
    chrome.windows.create({
      url: chrome.runtime.getURL('index.html'),
      type: 'popup',
      width: width,
      height: height,
      left: left,
      top: top
    });
  } else if (info.menuItemId === 'scan-page') {
    // Check if content script is already loaded by sending a ping first
    try {
      const response = await chrome.tabs.sendMessage(tab.id, { action: 'ping' });
      if (response?.pong) {
        // Script already loaded, just scan
        await chrome.tabs.sendMessage(tab.id, { action: 'scanPage' });
        return;
      }
    } catch {
      // Script not loaded, continue to injection
    }
    
    // Inject content script if not already loaded
    try {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ['content.js']
      });
      
      // Wait a moment for script to initialize
      await new Promise(resolve => setTimeout(resolve, 300));
      
      // Now send the scan message
      await chrome.tabs.sendMessage(tab.id, { action: 'scanPage' });
    } catch (error: any) {
      console.error('Error with page scan:', error);
      
      // If error mentions "already", try sending message anyway
      if (error.message?.includes('already') || error.message?.includes('Identifier')) {
        try {
          await chrome.tabs.sendMessage(tab.id, { action: 'scanPage' });
        } catch (msgError) {
          console.error('Failed to send message:', msgError);
        }
      }
    }
  }
});

// Handle keyboard shortcuts
chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'factcheck-selection') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) return;
    
    // Get the selected text from the page
    try {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.getSelection()?.toString().trim() || ''
      });
      
      const selectedText = results[0]?.result || '';
      
      if (selectedText) {
        // Store the selected text for popup
        await chrome.storage.local.set({ 
          pendingFactCheck: selectedText,
          timestamp: Date.now()
        });
        
        // Open popup in a small window
        const currentWindow = await chrome.windows.getCurrent();
        const width = 400;
        const height = 600;
        
        // Calculate center position based on current window, or use defaults
        const left = currentWindow.left !== undefined && currentWindow.width !== undefined
          ? Math.round(currentWindow.left + (currentWindow.width - width) / 2)
          : 100;
        const top = currentWindow.top !== undefined && currentWindow.height !== undefined
          ? Math.round(currentWindow.top + (currentWindow.height - height) / 2)
          : 100;
        
        chrome.windows.create({
          url: chrome.runtime.getURL('index.html'),
          type: 'popup',
          width: width,
          height: height,
          left: left,
          top: top
        });
      }
    } catch (error: any) {
      console.error('Error with keyboard shortcut:', error);
    }
  }
});

// Handle messages from content script and popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.action === 'checkFact') {
    checkFactAsync(message.claim, message.mode === 'deep')
      .then(result => sendResponse({ result }))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Keep channel open for async response
  } else if (message.action === 'scanPageForClaims') {
    // AI-powered page scanning
    scanPageWithAI(message.pageText, message.pageUrl)
      .then(claims => sendResponse({ claims }))
      .catch(error => sendResponse({ error: error.message }));
    return true; // Keep channel open for async response
  } else if (message.action === 'openFullPage') {
    const url = chrome.runtime.getURL(`fullpage.html?claim=${encodeURIComponent(message.claim)}`);
    chrome.tabs.create({ url });
    sendResponse({ success: true });
    return false;
  }
});

async function checkFactAsync(claim: string, isDeepCheck: boolean = false) {
  if (!factChecker) {
    throw new Error('Fact checker not initialized');
  }
  return await factChecker.checkFact(claim, !isDeepCheck);
}

async function analyzePageContent(content: string, url: string) {
  if (!factChecker) {
    throw new Error('Fact checker not initialized');
  }
  
  // Create a special prompt for page analysis
  const analysisPrompt = `Analyze the following webpage content and identify any false, misleading, or questionable claims. For each claim found, provide:
1. The exact text of the claim (keep it concise, 10-50 words)
2. A brief reason why it's questionable

Webpage URL: ${url}

Content:
${content}

Return your response as a JSON array of objects with this format:
[
  {"text": "exact claim text", "reason": "why it's questionable"},
  ...
]

If no questionable claims are found, return an empty array: []

Focus on factual claims that can be verified, not opinions or subjective statements.`;

  try {
    const result = await factChecker.checkFact(analysisPrompt, false);
    
    // Try to parse the response as JSON array of claims
    let claims: Array<{text: string, reason: string}> = [];
    
    // Look for JSON in the response
    const jsonMatch = result.reasoning.match(/\[[\s\S]*\]/);
    if (jsonMatch) {
      try {
        claims = JSON.parse(jsonMatch[0]);
      } catch {
        // If parsing fails, try to extract from summary or reasoning
        console.log('Failed to parse JSON, using alternative extraction');
      }
    }
    
    // If no claims found in JSON, try to extract from text
    if (claims.length === 0 && result.summary.toLowerCase().includes('claim')) {
      // The AI found claims but didn't format them properly
      // Return a generic indicator
      claims = [{
        text: 'Multiple questionable claims detected',
        reason: result.summary
      }];
    }
    
    return claims;
  } catch (error) {
    console.error('Error analyzing page:', error);
    throw error;
  }
}

async function scanPageWithAI(pageText: string, pageUrl: string) {
  if (!factChecker) {
    throw new Error('Fact checker not initialized');
  }
  
  console.log('Background: Scanning page with AI...');
  
  // Create a prompt to ask Perplexity to find false/questionable claims
  const prompt = `Analyze the following webpage content and identify ALL false, misleading, or questionable claims. For each claim found, provide:
1. The exact text of the claim (quote it precisely as it appears)
2. Why it's false/misleading/questionable
3. Classification: "false", "misleading", or "questionable"

Webpage URL: ${pageUrl}

Content:
${pageText}

Respond ONLY with a JSON array in this exact format:
[
  {
    "text": "exact claim text from page",
    "credibility": "false|misleading|questionable",
    "reasoning": "brief explanation why"
  }
]

If no questionable claims found, return empty array: []`;

  try {
    // Use deep check mode for thorough analysis
    const result = await factChecker.checkFact(prompt, false);
    
    console.log('Background: AI scan result:', result);
    
    // Try to extract JSON from the response
    let claims = [];
    try {
      // Look for JSON array in the response
      const jsonMatch = result.reasoning.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        claims = JSON.parse(jsonMatch[0]);
      } else {
        // Try the summary field
        const summaryMatch = result.summary.match(/\[[\s\S]*\]/);
        if (summaryMatch) {
          claims = JSON.parse(summaryMatch[0]);
        }
      }
    } catch (parseError) {
      console.error('Failed to parse claims JSON:', parseError);
      // Return empty array if parsing fails
      claims = [];
    }
    
    console.log('Background: Extracted claims:', claims);
    return claims;
    
  } catch (error) {
    console.error('Error scanning page with AI:', error);
    throw error;
  }
}
