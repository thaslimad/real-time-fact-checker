// Content script for page scanning and inline highlighting

// Inline types to avoid import issues
type CredibilityLevel = 'verified' | 'fake' | 'misleading' | 'partially-true' | 'partially-false' | 'unverified';

interface FactCheckResult {
  credibility: CredibilityLevel;
  confidence: number;
  summary: string;
  sources: string[];
  reasoning: string;
}

interface HighlightedClaim {
  id: string;
  text: string;
  element: HTMLElement;
  range: Range;
  result: FactCheckResult | null;
  isChecking: boolean;
}

class PageScanner {
  private highlights: Map<string, HighlightedClaim> = new Map();
  private tooltip: HTMLDivElement | null = null;
  private observer: MutationObserver | null = null;
  
  // Patterns that might indicate questionable claims
  private suspiciousPatterns = [
    /\d+%\s+of\s+(people|experts|scientists|doctors)/i,
    /studies\s+show|research\s+shows|scientists\s+say/i,
    /always|never|everyone|no one|all\s+\w+\s+are/i,
    /(cure|miracle|breakthrough|secret|hidden)/i,
    /\$\d+\s+(billion|million)\s+(?:made|earned|lost)/i,
    /(proven|guaranteed|certain)\s+to/i
  ];

  constructor() {
    console.log('FactCheck PageScanner: Initializing...');
    this.initialize();
  }

  private initialize() {
    console.log('FactCheck PageScanner: Setting up listeners...');
    // Create tooltip element
    this.createTooltip();
    
    // Listen for messages from popup/background
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      console.log('FactCheck PageScanner: Received message:', message);
      
      if (message.action === 'ping') {
        // Respond to ping to confirm script is loaded
        sendResponse({ pong: true });
      } else if (message.action === 'scanPage') {
        console.log('FactCheck PageScanner: Starting page scan...');
        this.scanPage();
        sendResponse({ success: true });
      } else if (message.action === 'checkSelection') {
        console.log('FactCheck PageScanner: Checking selection...');
        this.checkSelection();
        sendResponse({ success: true });
      } else if (message.action === 'clearHighlights') {
        console.log('FactCheck PageScanner: Clearing highlights...');
        this.clearAllHighlights();
        sendResponse({ success: true });
      } else if (message.action === 'getPageContext') {
        console.log('FactCheck PageScanner: Getting page context...');
        const context = this.getPageContext();
        sendResponse({ context });
      }
      
      // Always return true to indicate we'll send response (even if synchronously)
      return true;
    });

    console.log('FactCheck PageScanner: Listeners registered successfully');

    // Listen for keyboard shortcut
    document.addEventListener('keydown', (e) => {
      // Ctrl+Shift+F or Cmd+Shift+F
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'F') {
        e.preventDefault();
        this.checkSelection();
      }
    });

    // Monitor DOM changes
    this.observePageChanges();
  }

  private createTooltip() {
    this.tooltip = document.createElement('div');
    this.tooltip.id = 'factcheck-tooltip';
    this.tooltip.style.cssText = `
      position: absolute;
      z-index: 2147483647;
      background: white;
      border: 1px solid #e5e7eb;
      border-radius: 8px;
      padding: 12px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      max-width: 320px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 14px;
      line-height: 1.5;
      display: none;
      pointer-events: auto;
    `;
    document.body.appendChild(this.tooltip);
  }

  private observePageChanges() {
    this.observer = new MutationObserver(() => {
      // Re-apply highlights if DOM changes
      this.reapplyHighlights();
    });

    this.observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  private async scanPage() {
    console.log('FactCheck PageScanner: Starting intelligent page scan...');
    
    // Get all readable text from the page
    const pageText = this.extractPageText();
    console.log(`FactCheck PageScanner: Extracted ${pageText.length} characters of text`);
    
    if (pageText.length < 100) {
      alert('Not enough text content found on this page to scan.');
      return;
    }
    
    // Show scanning indicator
    this.showScanningIndicator();
    
    try {
      // Send to background script to analyze with Perplexity
      const response = await chrome.runtime.sendMessage({
        action: 'scanPageForClaims',
        pageText: pageText,
        pageUrl: window.location.href
      });
      
      this.hideScanningIndicator();
      
      if (response.error) {
        alert(`Error scanning page: ${response.error}`);
        return;
      }
      
      if (response.claims && response.claims.length > 0) {
        console.log(`FactCheck PageScanner: Found ${response.claims.length} claims to highlight`);
        
        // Highlight each claim found by AI
        response.claims.forEach((claim: any) => {
          this.highlightClaimText(claim.text, claim.credibility, claim.reasoning);
        });
        
        alert(`Found and highlighted ${response.claims.length} questionable claim(s) on this page!`);
      } else {
        alert('No questionable claims detected on this page by AI analysis.');
      }
      
    } catch (error) {
      this.hideScanningIndicator();
      console.error('FactCheck PageScanner: Error during page scan:', error);
      alert('Error scanning page. Please try again.');
    }
  }
  
  private extractPageText(): string {
    // Get main content text, excluding navigation, ads, etc.
    const excludeSelectors = [
      'script', 'style', 'nav', 'header', 'footer', 
      '[role="navigation"]', '[role="banner"]', '[role="complementary"]',
      '.ad', '.advertisement', '.sidebar', '.menu'
    ];
    
    // Clone body to avoid modifying actual page
    const bodyClone = document.body.cloneNode(true) as HTMLElement;
    
    // Remove excluded elements
    excludeSelectors.forEach(selector => {
      bodyClone.querySelectorAll(selector).forEach(el => el.remove());
    });
    
    // Get text content
    let text = bodyClone.innerText || bodyClone.textContent || '';
    
    // Clean up whitespace
    text = text.replace(/\s+/g, ' ').trim();
    
    // Limit to reasonable size (max 10000 chars for API)
    if (text.length > 10000) {
      text = text.substring(0, 10000);
    }
    
    return text;
  }

  private getPageContext() {
    // Extract page context for voice chat
    return {
      url: window.location.href,
      title: document.title,
      content: this.extractPageText()
    };
  }
  
  private showScanningIndicator() {
    const indicator = document.createElement('div');
    indicator.id = 'factcheck-scanning-indicator';
    indicator.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 2147483647;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      padding: 16px 24px;
      border-radius: 12px;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.2);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      font-size: 14px;
      font-weight: 600;
      display: flex;
      align-items: center;
      gap: 12px;
    `;
    
    indicator.innerHTML = `
      <div style="
        width: 20px;
        height: 20px;
        border: 3px solid rgba(255, 255, 255, 0.3);
        border-top-color: white;
        border-radius: 50%;
        animation: spin 1s linear infinite;
      "></div>
      <span>Scanning page with AI...</span>
      <style>
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      </style>
    `;
    
    document.body.appendChild(indicator);
  }
  
  private hideScanningIndicator() {
    const indicator = document.getElementById('factcheck-scanning-indicator');
    if (indicator) {
      indicator.remove();
    }
  }
  
  private highlightClaimText(claimText: string, credibility: string, reasoning: string) {
    // Find and highlight the claim text in the page
    const textNodes = this.getTextNodes(document.body);
    
    for (const node of textNodes) {
      const text = node.textContent || '';
      const index = text.toLowerCase().indexOf(claimText.toLowerCase());
      
      if (index !== -1) {
        try {
          this.highlightText(node, index, claimText.length, credibility, reasoning);
          break; // Only highlight first occurrence
        } catch (error) {
          console.error('Error highlighting claim:', error);
        }
      }
    }
  }

  private getTextNodes(element: Node): Text[] {
    const textNodes: Text[] = [];
    const walker = document.createTreeWalker(
      element,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          // Skip script, style, and other non-content elements
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          
          const tagName = parent.tagName.toLowerCase();
          if (['script', 'style', 'noscript', 'iframe'].includes(tagName)) {
            return NodeFilter.FILTER_REJECT;
          }
          
          // Skip if text is too short
          const text = node.textContent || '';
          if (text.trim().length < 10) {
            return NodeFilter.FILTER_REJECT;
          }
          
          return NodeFilter.FILTER_ACCEPT;
        }
      }
    );

    let node;
    while (node = walker.nextNode()) {
      textNodes.push(node as Text);
    }

    return textNodes;
  }

  private highlightText(textNode: Text, start: number, length: number, credibility?: string, reasoning?: string) {
    try {
      const range = document.createRange();
      range.setStart(textNode, start);
      range.setEnd(textNode, start + length);

      const span = document.createElement('span');
      span.className = 'factcheck-highlight';
      
      // Color based on credibility if provided
      const bgColor = credibility === 'false' ? '#fee2e2' : 
                      credibility === 'misleading' ? '#fed7aa' :
                      credibility === 'questionable' ? '#fef3c7' : '#fef3c7';
      
      span.style.cssText = `
        background-color: ${bgColor} !important;
        border-bottom: 2px dotted #f59e0b !important;
        cursor: help !important;
        position: relative !important;
      `;
      
      const id = `highlight-${Date.now()}-${Math.random()}`;
      span.dataset.highlightId = id;
      
      range.surroundContents(span);
      
      console.log(`FactCheck PageScanner: Highlighted text: "${span.textContent}"`);
      
      const claim: HighlightedClaim = {
        id,
        text: span.textContent || '',
        element: span,
        range,
        result: credibility && reasoning ? {
          credibility: credibility === 'false' ? 'fake' : 
                      credibility === 'misleading' ? 'misleading' : 'partially-false',
          confidence: 0.8,
          summary: reasoning,
          sources: [],
          reasoning: reasoning
        } : null,
        isChecking: false
      };
      
      this.highlights.set(id, claim);
      
      // Add hover events
      span.addEventListener('mouseenter', (e) => this.showTooltip(e, claim));
      span.addEventListener('mouseleave', () => this.hideTooltip());
      span.addEventListener('click', (e) => {
        e.preventDefault();
        this.checkClaim(claim);
      });
      
    } catch (error) {
      console.error('FactCheck PageScanner: Error highlighting text:', error);
    }
  }

  private async checkSelection() {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;
    
    const text = selection.toString().trim();
    if (text.length < 10) {
      alert('Please select at least 10 characters to fact-check.');
      return;
    }
    
    // Store the selected text for popup
    await chrome.storage.local.set({ 
      pendingFactCheck: text,
      timestamp: Date.now()
    });
    
    // Open popup in a small window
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
  }

  private async checkClaim(claim: HighlightedClaim) {
    if (claim.isChecking || claim.result) return;
    
    claim.isChecking = true;
    claim.element.style.backgroundColor = '#dbeafe';
    
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'checkFact',
        claim: claim.text
      });
      
      claim.result = response.result;
      claim.isChecking = false;
      
      // Update highlight color based on result
      this.updateHighlightColor(claim);
      
    } catch (error) {
      console.error('Error checking claim:', error);
      claim.isChecking = false;
      claim.element.style.backgroundColor = '#fee2e2';
    }
  }

  private updateHighlightColor(claim: HighlightedClaim) {
    if (!claim.result) return;
    
    const colors: Record<CredibilityLevel, string> = {
      'verified': '#d1fae5',
      'fake': '#fee2e2',
      'misleading': '#fed7aa',
      'partially-true': '#fef3c7',
      'partially-false': '#fed7aa',
      'unverified': '#f3f4f6'
    };
    
    claim.element.style.backgroundColor = colors[claim.result.credibility];
  }

  private showTooltip(event: MouseEvent, claim: HighlightedClaim) {
    if (!this.tooltip) return;
    
    const target = event.target as HTMLElement;
    const rect = target.getBoundingClientRect();
    
    // Position tooltip
    this.tooltip.style.left = `${rect.left + window.scrollX}px`;
    this.tooltip.style.top = `${rect.bottom + window.scrollY + 5}px`;
    
    // Set content
    if (claim.isChecking) {
      this.tooltip.innerHTML = `
        <div style="color: #6b7280;">
          <div style="font-weight: 600;">Checking claim...</div>
        </div>
      `;
    } else if (claim.result) {
      const verdictColors: Record<CredibilityLevel, string> = {
        'verified': '#10b981',
        'fake': '#ef4444',
        'misleading': '#f59e0b',
        'partially-true': '#eab308',
        'partially-false': '#f97316',
        'unverified': '#6b7280'
      };
      
      const verdictLabels: Record<CredibilityLevel, string> = {
        'verified': 'Verified ✓',
        'fake': 'False ✗',
        'misleading': 'Misleading ⚠️',
        'partially-true': 'Partially True ~',
        'partially-false': 'Partially False ~',
        'unverified': 'Unverified ?'
      };
      
      this.tooltip.innerHTML = `
        <div>
          <div style="display: flex; align-items: center; gap: 8px; margin-bottom: 8px;">
            <span style="
              background: ${verdictColors[claim.result.credibility]};
              color: white;
              padding: 2px 8px;
              border-radius: 4px;
              font-size: 12px;
              font-weight: 600;
            ">${verdictLabels[claim.result.credibility]}</span>
            <span style="color: #6b7280; font-size: 12px;">
              ${Math.round(claim.result.confidence * 100)}% confidence
            </span>
          </div>
          <div style="color: #374151; margin-bottom: 8px;">
            ${claim.result.summary}
          </div>
          <div style="font-size: 12px; color: #6b7280; border-top: 1px solid #e5e7eb; padding-top: 8px;">
            Click for detailed analysis
          </div>
        </div>
      `;
    } else {
      this.tooltip.innerHTML = `
        <div style="color: #6b7280;">
          <div style="font-weight: 600; margin-bottom: 4px;">Questionable Claim</div>
          <div style="font-size: 12px;">Click to fact-check this statement</div>
        </div>
      `;
    }
    
    this.tooltip.style.display = 'block';
  }

  private hideTooltip() {
    if (this.tooltip) {
      this.tooltip.style.display = 'none';
    }
  }

  private reapplyHighlights() {
    // Re-apply highlights after DOM changes
    // This is a simplified version - in production, you'd want more sophisticated handling
  }

  private clearAllHighlights() {
    this.highlights.forEach(claim => {
      if (claim.element.parentNode) {
        const parent = claim.element.parentNode;
        const text = document.createTextNode(claim.text);
        parent.replaceChild(text, claim.element);
      }
    });
    this.highlights.clear();
  }
}

// Initialize page scanner
console.log('FactCheck: Content script loading...');

// Prevent multiple injections
if ((window as any).__factCheckScanner) {
  console.log('FactCheck: Scanner already exists, skipping initialization');
} else {
  const scanner = new PageScanner();
  console.log('FactCheck: Content script loaded and scanner initialized!');
  
  // Export for debugging
  (window as any).__factCheckScanner = scanner;
}
