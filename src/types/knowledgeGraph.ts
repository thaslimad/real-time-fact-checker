export interface GraphNode {
  id: string;
  label: string;
  type: 'question' | 'topic' | 'fact';
  credibility?: string;
  timestamp: number;
  claim: string;
  x?: number;
  y?: number;
  z?: number;
}

export interface GraphEdge {
  source: string;
  target: string;
  weight: number;
  relationship: 'related' | 'contradicts' | 'supports' | 'similar';
}

export interface KnowledgeGraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}
