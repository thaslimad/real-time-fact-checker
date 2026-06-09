import type { FactCheckResult } from '../types/factCheck';
import type { KnowledgeGraphData } from '../types/knowledgeGraph';

export interface ShareableFactCheck {
  claim: string;
  result: FactCheckResult;
  timestamp: number;
}

export interface ShareableKnowledgeGraph {
  data: KnowledgeGraphData;
  timestamp: number;
  summary: {
    totalNodes: number;
    totalEdges: number;
    verifiedCount: number;
    fakeCount: number;
    misleadingCount: number;
  };
}

export class ShareUtils {
  private static readonly STORAGE_PREFIX = 'shared_';
  
  /**
   * Generate a unique shareable ID
   */
  static generateShareId(): string {
    return `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }
  
  /**
   * Encode data to base64 for URL sharing
   */
  static encodeToBase64(data: any): string {
    const jsonString = JSON.stringify(data);
    return btoa(encodeURIComponent(jsonString));
  }
  
  /**
   * Decode base64 data from URL
   */
  static decodeFromBase64(encoded: string): any {
    try {
      const jsonString = decodeURIComponent(atob(encoded));
      return JSON.parse(jsonString);
    } catch (error) {
      console.error('Failed to decode shared data:', error);
      return null;
    }
  }
  
  /**
   * Create a shareable URL for fact-check result
   */
  static createFactCheckShareUrl(claim: string, result: FactCheckResult): string {
    const shareData: ShareableFactCheck = {
      claim,
      result,
      timestamp: Date.now()
    };
    
    const encoded = this.encodeToBase64(shareData);
    // Use location.origin instead of window.location to avoid including current params
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?share=fact&data=${encoded}`;
  }
  
  /**
   * Create a shareable URL for knowledge graph
   */
  static createKnowledgeGraphShareUrl(data: KnowledgeGraphData): string {
    const summary = {
      totalNodes: data.nodes.length,
      totalEdges: data.edges.length,
      verifiedCount: data.nodes.filter(n => n.credibility === 'verified').length,
      fakeCount: data.nodes.filter(n => n.credibility === 'fake').length,
      misleadingCount: data.nodes.filter(n => n.credibility === 'misleading').length
    };
    
    const shareData: ShareableKnowledgeGraph = {
      data,
      timestamp: Date.now(),
      summary
    };
    
    const encoded = this.encodeToBase64(shareData);
    // Use location.origin instead of window.location to avoid including current params
    const baseUrl = window.location.origin + window.location.pathname;
    return `${baseUrl}?share=graph&data=${encoded}`;
  }
  
  /**
   * Store shared data in localStorage for QR code access
   */
  static storeSharedData(shareId: string, data: any): void {
    const key = this.STORAGE_PREFIX + shareId;
    localStorage.setItem(key, JSON.stringify({
      data,
      timestamp: Date.now(),
      expires: Date.now() + (7 * 24 * 60 * 60 * 1000) // 7 days
    }));
  }
  
  /**
   * Retrieve shared data from localStorage
   */
  static retrieveSharedData(shareId: string): any | null {
    const key = this.STORAGE_PREFIX + shareId;
    const stored = localStorage.getItem(key);
    
    if (!stored) return null;
    
    try {
      const parsed = JSON.parse(stored);
      
      // Check if expired
      if (parsed.expires && Date.now() > parsed.expires) {
        localStorage.removeItem(key);
        return null;
      }
      
      return parsed.data;
    } catch (error) {
      console.error('Failed to retrieve shared data:', error);
      return null;
    }
  }
  
  /**
   * Generate a shareable image/screenshot description for social media
   */
  static generateSocialMediaText(claim: string, result: FactCheckResult): string {
    const verdict = result.credibility.toUpperCase();
    const confidence = Math.round(result.confidence * 100);
    
    return `🔍 FACT CHECK RESULT

Claim: "${claim}"

Verdict: ${verdict}
Confidence: ${confidence}%

${result.summary}

#FactCheck #AIFactChecker #TruthMatters`;
  }
  
  /**
   * Generate a CSV export of fact-check history
   */
  static generateHistoryCSV(history: Array<{ claim: string; result: FactCheckResult; timestamp: number }>): string {
    const headers = ['Timestamp', 'Claim', 'Verdict', 'Confidence', 'Summary'];
    const rows = history.map(item => [
      new Date(item.timestamp).toISOString(),
      `"${item.claim.replace(/"/g, '""')}"`,
      item.result.credibility,
      (item.result.confidence * 100).toFixed(2),
      `"${item.result.summary.replace(/"/g, '""')}"`
    ]);
    
    return [headers, ...rows].map(row => row.join(',')).join('\n');
  }
  
  /**
   * Generate a PNG data URL for knowledge graph (requires canvas)
   */
  static async captureKnowledgeGraphImage(canvas: HTMLCanvasElement): Promise<string> {
    return canvas.toDataURL('image/png');
  }
  
  /**
   * Copy text to clipboard
   */
  static async copyToClipboard(text: string): Promise<boolean> {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
      return false;
    }
  }
  
  /**
   * Download file
   */
  static downloadFile(content: string, filename: string, mimeType: string): void {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }
  
  /**
   * Generate QR code data URL (using a simple QR code generation)
   */
  static async generateQRCode(url: string): Promise<string> {
    // Using a public QR code API
    return `https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(url)}`;
  }
}
