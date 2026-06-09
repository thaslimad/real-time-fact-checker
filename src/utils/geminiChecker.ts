import type { FactCheckResult } from '../types/factCheck';

export interface GeminiMessage {
  role: 'user' | 'model';
  parts: Array<{ text: string }>;
}

export interface PageContext {
  url: string;
  title: string;
  content: string;
  timestamp: number;
}

export class GeminiFactChecker {
  private apiKey: string;
  private baseUrl = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp:generateContent';
  private conversationHistory: GeminiMessage[] = [];
  private pageContext: PageContext | null = null;

  constructor() {
    this.apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    if (!this.apiKey || this.apiKey === 'your_gemini_api_key_here') {
      throw new Error('Gemini API key not found. Please add VITE_GEMINI_API_KEY to your .env file');
    }
  }

  /**
   * Set the current page context for voice queries
   */
  setPageContext(context: PageContext) {
    this.pageContext = context;
    console.log('Page context updated:', context.url);
  }

  /**
   * Clear page context
   */
  clearPageContext() {
    this.pageContext = null;
  }

  /**
   * Get page context
   */
  getPageContext(): PageContext | null {
    return this.pageContext;
  }

  /**
   * Clear conversation history
   */
  clearConversationHistory() {
    this.conversationHistory = [];
  }

  /**
   * Add message to conversation history
   */
  private addToHistory(message: GeminiMessage) {
    this.conversationHistory.push(message);
    // Keep only last 20 messages to avoid token limits
    if (this.conversationHistory.length > 20) {
      this.conversationHistory = this.conversationHistory.slice(-20);
    }
  }

  /**
   * Chat with context - for voice interactions
   */
  async chat(userMessage: string, includePageContext: boolean = true): Promise<string> {
    try {
      console.log('Gemini chat request:', userMessage);

      // Build the prompt with page context if available
      let contextualMessage = userMessage;
      let systemInstruction = '';
      
      if (includePageContext && this.pageContext) {
        systemInstruction = `You are a friendly, conversational AI assistant helping someone understand a webpage. 

Current page context:
- URL: ${this.pageContext.url}
- Title: ${this.pageContext.title}
- Content snippet: ${this.pageContext.content.substring(0, 2000)}...

Instructions for your responses:
- Keep responses SHORT (2-4 sentences max)
- Be conversational and friendly, like talking to a friend
- Use casual language ("Hey", "So", "Actually", etc.)
- Be direct and conclusive - no wishy-washy language
- If fact-checking, clearly say if something is TRUE, FALSE, or UNCLEAR
- Skip unnecessary details unless specifically asked
- Use contractions (it's, don't, can't)
- Sound natural, not robotic`;
      } else {
        systemInstruction = `You are a friendly, conversational AI assistant. 

Instructions for your responses:
- Keep responses SHORT (2-4 sentences max)
- Be conversational and friendly, like talking to a friend
- Use casual language ("Hey", "So", "Actually", etc.)
- Be direct and conclusive - no wishy-washy language
- Skip unnecessary details unless specifically asked
- Use contractions (it's, don't, can't)
- Sound natural, not robotic`;
      }

      // Add system instruction as first message if history is empty
      if (this.conversationHistory.length === 0) {
        this.addToHistory({
          role: 'user',
          parts: [{ text: systemInstruction }]
        });
        this.addToHistory({
          role: 'model',
          parts: [{ text: 'Got it! I\'ll keep my responses short, friendly, and to the point. What would you like to know?' }]
        });
      }

      // Add user message to history
      this.addToHistory({
        role: 'user',
        parts: [{ text: userMessage }]
      });

      const requestBody = {
        contents: this.conversationHistory,
        systemInstruction: {
          parts: [{ text: systemInstruction }]
        },
        generationConfig: {
          temperature: 0.8,
          topK: 40,
          topP: 0.95,
          maxOutputTokens: 250, // Shorter responses
        },
        safetySettings: [
          {
            category: 'HARM_CATEGORY_HARASSMENT',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          },
          {
            category: 'HARM_CATEGORY_HATE_SPEECH',
            threshold: 'BLOCK_MEDIUM_AND_ABOVE'
          }
        ]
      };

      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini API Error:', errorText);
        throw new Error(`Gemini API request failed: ${response.status}`);
      }

      const data = await response.json();
      const modelResponse = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!modelResponse) {
        throw new Error('No response from Gemini');
      }

      // Add model response to history
      this.addToHistory({
        role: 'model',
        parts: [{ text: modelResponse }]
      });

      console.log('Gemini response:', modelResponse);
      return modelResponse;
    } catch (error) {
      console.error('Gemini chat error:', error);
      throw error;
    }
  }

  /**
   * Fact check with structured output
   */
  async checkFact(claim: string, isQuickCheck: boolean = false): Promise<FactCheckResult> {
    try {
      console.log(`Making Gemini API request (${isQuickCheck ? 'Quick' : 'Deep'} check)...`);

      const systemPrompt = isQuickCheck
        ? 'You are an expert fact-checker. Quickly fact-check this claim and provide a brief assessment.'
        : 'You are an expert fact-checker. Conduct a thorough fact-check of this claim with comprehensive analysis.';

      const requestBody = {
        contents: [{
          role: 'user',
          parts: [{
            text: `${systemPrompt}

CRITICAL: Respond ONLY with valid JSON in this exact format:
{
  "credibility": "verified|fake|misleading|partially-true|partially-false|unverified",
  "confidence": 0.85,
  "summary": "Brief factual summary (max 200 chars)",
  "sources": ["source1", "source2"],
  "reasoning": "Clear explanation (max 300 chars)"
}

Credibility types:
- verified: Completely accurate
- fake: Completely false
- misleading: Deceptive presentation
- partially-true: Mixed accuracy
- partially-false: Mixed inaccuracy
- unverified: Insufficient evidence

Fact-check: "${claim}"`
          }]
        }],
        generationConfig: {
          temperature: 0.1,
          topK: 1,
          topP: 0.9,
          maxOutputTokens: isQuickCheck ? 400 : 1000,
        }
      };

      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('Gemini API Error:', errorText);
        throw new Error(`Gemini API request failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!content) {
        throw new Error('No response content received');
      }

      console.log('Raw Gemini response:', content);

      // Parse JSON from response
      let result: FactCheckResult;
      try {
        let cleanContent = content
          .replace(/```json\n?|\n?```/g, '')
          .trim();

        if (!cleanContent.startsWith('{')) {
          const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            cleanContent = jsonMatch[0];
          }
        }

        result = JSON.parse(cleanContent);
      } catch (parseError) {
        console.warn('JSON parse failed, trying to extract:', parseError);
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          result = JSON.parse(jsonMatch[0]);
        } else {
          return this.createFallbackResult('Could not parse response');
        }
      }

      return this.validateAndFixResult(result);
    } catch (error) {
      console.error('Fact-checking error:', error);
      return this.createFallbackResult(error instanceof Error ? error.message : 'Unknown error');
    }
  }

  /**
   * Get detailed analysis with educational content
   */
  async getDetailedAnalysis(claim: string, initialResult: FactCheckResult): Promise<FactCheckResult> {
    try {
      console.log('Fetching detailed analysis from Gemini...');

      const requestBody = {
        contents: [{
          role: 'user',
          parts: [{
            text: `You are an educational fact-checker. Provide comprehensive analysis with:
1. Detailed explanation of what's true/false
2. Educational context to help users understand the topic
3. Related news articles or events
4. Key facts everyone should know about this topic

Respond ONLY with valid JSON in this exact format:
{
  "detailedAnalysis": "Comprehensive analysis (500-800 chars)",
  "truthExplanation": "Clear explanation of the actual truth (300-500 chars)",
  "relatedNews": [
    {
      "title": "News title",
      "summary": "Brief summary",
      "source": "Source name",
      "url": "URL if available"
    }
  ],
  "educationalContext": "Background information to understand this topic (400-600 chars)",
  "keyFacts": ["Important fact 1", "Important fact 2", "Important fact 3"]
}

Provide detailed analysis for this claim: "${claim}"

Initial verdict: ${initialResult.credibility}
Initial reasoning: ${initialResult.reasoning}`
          }]
        }],
        generationConfig: {
          temperature: 0.2,
          topK: 40,
          topP: 0.9,
          maxOutputTokens: 2000,
        }
      };

      const response = await fetch(`${this.baseUrl}?key=${this.apiKey}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!content) {
        throw new Error('No response content received');
      }

      console.log('Raw detailed analysis response:', content);

      let detailedData: any = {};
      try {
        let cleanContent = content
          .replace(/```json\n?|\n?```/g, '')
          .trim();

        if (!cleanContent.startsWith('{')) {
          const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            cleanContent = jsonMatch[0];
          }
        }

        detailedData = JSON.parse(cleanContent);
      } catch (parseError) {
        console.warn('Could not parse detailed analysis, using defaults');
        detailedData = {
          detailedAnalysis: content,
          truthExplanation: 'See detailed analysis above.',
          relatedNews: [],
          educationalContext: '',
          keyFacts: []
        };
      }

      return {
        ...initialResult,
        detailedAnalysis: detailedData.detailedAnalysis || '',
        truthExplanation: detailedData.truthExplanation || '',
        relatedNews: Array.isArray(detailedData.relatedNews) ? detailedData.relatedNews : [],
        educationalContext: detailedData.educationalContext || '',
        keyFacts: Array.isArray(detailedData.keyFacts) ? detailedData.keyFacts : []
      };
    } catch (error) {
      console.error('Error fetching detailed analysis:', error);
      return initialResult;
    }
  }

  private createFallbackResult(errorMessage: string): FactCheckResult {
    return {
      credibility: 'unverified',
      confidence: 0.1,
      summary: 'Unable to verify this claim due to technical issues.',
      sources: [],
      reasoning: `Error: ${errorMessage}`
    };
  }

  private validateAndFixResult(result: any): FactCheckResult {
    if (!result.credibility) result.credibility = 'unverified';
    if (!result.summary) result.summary = 'No summary available';
    if (!result.reasoning) result.reasoning = 'No reasoning provided';
    if (!result.confidence) result.confidence = 0.1;
    if (!Array.isArray(result.sources)) result.sources = [];

    const validCredibilities = ['verified', 'fake', 'misleading', 'partially-true', 'partially-false', 'unverified'];
    if (!validCredibilities.includes(result.credibility)) {
      result.credibility = 'unverified';
    }

    if (typeof result.confidence !== 'number' || result.confidence < 0 || result.confidence > 1) {
      result.confidence = 0.1;
    }

    if (result.summary.length > 300) {
      result.summary = result.summary.substring(0, 297) + '...';
    }
    if (result.reasoning.length > 500) {
      result.reasoning = result.reasoning.substring(0, 497) + '...';
    }

    return result as FactCheckResult;
  }
}


