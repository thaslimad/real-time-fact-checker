export type CredibilityLevel = 'verified' | 'fake' | 'misleading' | 'partially-true' | 'partially-false' | 'unverified';

export interface FactCheckResult {
  credibility: CredibilityLevel;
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

export interface FactCheckState {
  isLoading: boolean;
  result: FactCheckResult | null;
  error: string | null;
}

export const CREDIBILITY_COLORS: Record<CredibilityLevel, string> = {
  'verified': 'bg-green-500',
  'fake': 'bg-red-500',
  'misleading': 'bg-orange-500',
  'partially-true': 'bg-yellow-500',
  'partially-false': 'bg-amber-600',
  'unverified': 'bg-gray-500'
};

export const CREDIBILITY_LABELS: Record<CredibilityLevel, string> = {
  'verified': 'Verified ✓',
  'fake': 'False ✗',
  'misleading': 'Misleading ⚠️',
  'partially-true': 'Partially True ~',
  'partially-false': 'Partially False ~',
  'unverified': 'Unverified ?'
};