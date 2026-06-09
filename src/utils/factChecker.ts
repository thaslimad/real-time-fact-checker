export interface FactCheckResult {
  credibility: 'verified' | 'fake' | 'misleading' | 'partially-true' | 'partially-false' | 'unverified';
  confidence: number;
  summary: string;
  sources: string[];
  reasoning: string;
  // Enhanced fields for detailed analysis
  detailedAnalysis?: string;
  truthExplanation?: string;
  relatedNews?: Array<{
    title: string;
    summary: string;
    source: string;
    url?: string;
  }>;
  educationalContext?: string;
  keyFacts?: string[];
}

export class PerplexityFactChecker {
  private apiKey: string;
  private baseUrl = 'https://api.perplexity.ai/chat/completions';

  constructor() {
    this.apiKey = import.meta.env.VITE_PERPLEXITY_API_KEY;
    if (!this.apiKey || this.apiKey === 'your_perplexity_api_key_here') {
      throw new Error('Perplexity API key not found. Please add VITE_PERPLEXITY_API_KEY to your .env file');
    }
  }

  /**
   * Get the appropriate model and prompt based on check type
   */
  private getModelConfig(isQuickCheck: boolean) {
    if (isQuickCheck) {
      return {
        model: 'sonar',
        maxTokens: 400, // Increased to prevent truncation
        prompt: `Quickly fact-check this claim and provide a brief assessment:`
      };
    } else {
      return {
        model: 'sonar-pro',
        maxTokens: 1000, // Increased to prevent truncation
        prompt: `Conduct a thorough fact-check of this claim with comprehensive analysis:`
      };
    }
  }

  /**
   * Get detailed analysis with educational content and related news
   */
  async getDetailedAnalysis(claim: string, initialResult: FactCheckResult): Promise<FactCheckResult> {
    try {
      console.log('Fetching detailed analysis...');
      
      const requestBody = {
        model: 'sonar-pro',
        messages: [
          {
            role: 'system',
            content: `You are an educational fact-checker. Provide comprehensive analysis with:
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

Be informative and educational, not just critical. Help users learn the truth.`
          },
          {
            role: 'user',
            content: `Provide detailed analysis for this claim: "${claim}"\n\nInitial verdict: ${initialResult.credibility}\nInitial reasoning: ${initialResult.reasoning}`
          }
        ],
        max_tokens: 2000,
        temperature: 0.2,
        top_p: 0.9
      };

      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices[0]?.message?.content;

      if (!content) {
        throw new Error('No response content received');
      }

      console.log('Raw detailed analysis response:', content);

      // Parse the detailed analysis
      let detailedData: any = {};
      try {
        // Clean the response - remove think tags, markdown formatting
        let cleanContent = content
          .replace(/<think>[\s\S]*?<\/think>/g, '') // Remove <think> tags and their content
          .replace(/```json\n?|\n?```/g, '') // Remove markdown code blocks
          .trim();
        
        // If no JSON found after cleaning, try to find it
        if (!cleanContent.startsWith('{')) {
          const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            cleanContent = jsonMatch[0];
          }
        }
        
        detailedData = JSON.parse(cleanContent);
      } catch (parseError) {
        // Try to extract JSON
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          detailedData = JSON.parse(jsonMatch[0]);
        } else {
          console.warn('Could not parse detailed analysis, using defaults');
          detailedData = {
            detailedAnalysis: content,
            truthExplanation: 'See detailed analysis above.',
            relatedNews: [],
            educationalContext: '',
            keyFacts: []
          };
        }
      }

      // Merge with initial result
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
      // Return original result if detailed analysis fails
      return initialResult;
    }
  }

  /**
   * Create a fallback result when parsing fails
   */
  private createFallbackResult(_content: string, errorMessage: string): FactCheckResult {
    return {
      credibility: 'unverified',
      confidence: 0.1,
      summary: 'Unable to verify this claim due to response parsing issues.',
      sources: [],
      reasoning: `Error occurred during response parsing: ${errorMessage}`
    };
  }

  /**
   * Validate and fix result structure
   */
  private validateAndFixResult(result: any): FactCheckResult {
    // Ensure all required fields exist
    if (!result.credibility) result.credibility = 'unverified';
    if (!result.summary) result.summary = 'No summary available';
    if (!result.reasoning) result.reasoning = 'No reasoning provided';
    if (!result.confidence) result.confidence = 0.1;
    if (!Array.isArray(result.sources)) result.sources = [];

    // Validate credibility value
    const validCredibilities = ['verified', 'fake', 'misleading', 'partially-true', 'partially-false', 'unverified'];
    if (!validCredibilities.includes(result.credibility)) {
      result.credibility = 'unverified';
    }

    // Ensure confidence is a number between 0 and 1
    if (typeof result.confidence !== 'number' || result.confidence < 0 || result.confidence > 1) {
      result.confidence = 0.1;
    }

    // Truncate fields if they're too long
    if (result.summary.length > 300) {
      result.summary = result.summary.substring(0, 297) + '...';
    }
    if (result.reasoning.length > 500) {
      result.reasoning = result.reasoning.substring(0, 497) + '...';
    }

    return result as FactCheckResult;
  }

  async checkFact(claim: string, isQuickCheck: boolean = false): Promise<FactCheckResult> {
    try {
      console.log(`Making API request to Perplexity (${isQuickCheck ? 'Quick' : 'Deep'} check)...`);
      
      // Get model configuration based on check type
      const config = this.getModelConfig(isQuickCheck);
      
      // Construct the user message content safely
      const userContent = 'Fact-check: "' + claim + '"';
      
      const requestBody = {
        model: config.model,
        messages: [
          {
            role: 'system',
            content: `You are an expert fact-checker. ${config.prompt}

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

Keep responses concise to avoid truncation. Confidence: 0.0-1.0.`
          },
          {
            role: 'user',
            content: userContent
          }
        ],
        max_tokens: config.maxTokens,
        temperature: 0.1,
        top_p: 0.9
      };

      console.log('Request body:', JSON.stringify(requestBody, null, 2));

      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody)
      });

      console.log('Response status:', response.status);
      console.log('Response headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error Response:', errorText);
        
        // Handle specific Perplexity API errors
        if (response.status === 400) {
          throw new Error(`Invalid request: Check if model '${config.model}' is available. Response: ${errorText}`);
        } else if (response.status === 401) {
          throw new Error('Authentication failed: Invalid API key');
        } else if (response.status === 429) {
          throw new Error('Rate limit exceeded: Too many requests');
        }
        
        throw new Error(`API request failed: ${response.status} ${response.statusText}. Response: ${errorText}`);
      }

      const data = await response.json();
      const content = data.choices[0]?.message?.content;

      if (!content) {
        throw new Error('No response content received');
      }

      console.log('Raw API response content:', content);

      // Try to parse JSON from the response
      let result: FactCheckResult;
      try {
        // Clean the response - remove think tags, markdown formatting
        let cleanContent = content
          .replace(/<think>[\s\S]*?<\/think>/g, '') // Remove <think> tags and their content
          .replace(/```json\n?|\n?```/g, '') // Remove markdown code blocks
          .trim();
        
        // If no JSON found after cleaning, try to find it
        if (!cleanContent.startsWith('{')) {
          const jsonMatch = cleanContent.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            cleanContent = jsonMatch[0];
          }
        }
        
        result = JSON.parse(cleanContent);
      } catch (parseError) {
        console.warn('Initial JSON parse failed, trying to extract and fix JSON:', parseError);
        
        // Try to extract and fix JSON from the response
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          let jsonStr = jsonMatch[0];
          
          // Try to fix common truncation issues
          if (!jsonStr.endsWith('}')) {
            console.log('JSON appears truncated, attempting to fix...');
            
            // Check if we're in the middle of a string value
            const lastQuoteIndex = jsonStr.lastIndexOf('"');
            const beforeLastQuote = jsonStr.substring(0, lastQuoteIndex);
            const afterLastQuote = jsonStr.substring(lastQuoteIndex + 1);
            
            // Count quotes to see if we're in an unclosed string
            const quoteCount = (beforeLastQuote.match(/"/g) || []).length;
            const isInString = quoteCount % 2 === 1;
            
            if (isInString && !afterLastQuote.includes('"')) {
              // Close the open string
              jsonStr += '"';
            }
            
            // Count braces to close JSON properly
            const openBraces = (jsonStr.match(/\{/g) || []).length;
            const closeBraces = (jsonStr.match(/\}/g) || []).length;
            const missingBraces = openBraces - closeBraces;
            
            // Add missing closing braces
            for (let i = 0; i < missingBraces; i++) {
              jsonStr += '}';
            }
            
            console.log('Fixed JSON:', jsonStr);
          }
          
          try {
            result = JSON.parse(jsonStr);
          } catch (extractError) {
            console.error('Failed to parse fixed JSON:', extractError);
            console.error('Attempted to parse:', jsonStr);
            
            // Last resort: create a fallback result based on what we can extract
            return this.createFallbackResult(content, 'Could not parse API response as valid JSON');
          }
        } else {
          console.error('No JSON found in response:', content);
          return this.createFallbackResult(content, 'No JSON structure found in API response');
        }
      }

      // Validate and fix the result structure
      result = this.validateAndFixResult(result);
      
      console.log('Successfully parsed result:', result);
      return result;
    } catch (error) {
      console.error('Fact-checking error:', error);
      
      // Provide more specific error messages
      let errorMessage = 'Unknown error occurred';
      if (error instanceof Error) {
        errorMessage = error.message;
        
        // Check for specific error types
        if (error.message.includes('401')) {
          errorMessage = 'Invalid API key. Please check your Perplexity API key.';
        } else if (error.message.includes('400')) {
          errorMessage = 'Invalid request format. The API request was malformed.';
        } else if (error.message.includes('429')) {
          errorMessage = 'Rate limit exceeded. Please try again later.';
        } else if (error.message.includes('500')) {
          errorMessage = 'Perplexity API server error. Please try again later.';
        }
      }
      
      // Return a fallback result with detailed error info
      return {
        credibility: 'unverified',
        confidence: 0.1,
        summary: 'Unable to verify this claim due to technical issues.',
        sources: [],
        reasoning: `Error occurred during fact-checking: ${errorMessage}`
      };
    }
  }
}