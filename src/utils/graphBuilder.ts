import type { GraphNode, GraphEdge, KnowledgeGraphData } from '../types/knowledgeGraph';
import type { FactCheckResult } from '../types/factCheck';

interface HistoryItem {
  id: string;
  timestamp: number;
  claim: string;
  result: FactCheckResult | null;
}

export class KnowledgeGraphBuilder {
  private nodes: Map<string, GraphNode> = new Map();
  private edges: GraphEdge[] = [];

  buildGraph(history: HistoryItem[]): KnowledgeGraphData {
    this.nodes.clear();
    this.edges = [];

    // Create nodes from history
    history.forEach((item, index) => {
      const node: GraphNode = {
        id: item.id,
        label: this.truncateText(item.claim, 50),
        type: 'question',
        credibility: item.result?.credibility,
        timestamp: item.timestamp,
        claim: item.claim,
        // Position nodes in a spiral pattern with more spacing
        x: Math.cos(index * 0.5) * (8 + index * 0.5),
        y: Math.sin(index * 0.5) * (8 + index * 0.5),
        z: index * 0.8 - (history.length * 0.4)
      };
      this.nodes.set(item.id, node);

      // Extract topics/keywords and create topic nodes
      if (item.result?.keyFacts) {
        item.result.keyFacts.forEach((fact, factIndex) => {
          const topicId = `topic-${this.hashString(fact)}`;
          if (!this.nodes.has(topicId)) {
            const topicNode: GraphNode = {
              id: topicId,
              label: this.truncateText(fact, 30),
              type: 'topic',
              timestamp: item.timestamp,
              claim: fact,
              x: Math.cos((index + factIndex) * 0.7) * 5,
              y: Math.sin((index + factIndex) * 0.7) * 5,
              z: index * 0.8 - (history.length * 0.4) + (factIndex * 0.3)
            };
            this.nodes.set(topicId, topicNode);
          }

          // Create edge between question and topic
          this.edges.push({
            source: item.id,
            target: topicId,
            weight: 0.8,
            relationship: 'related'
          });
        });
      }
    });

    // Find relationships between questions
    const historyArray = Array.from(this.nodes.values()).filter(n => n.type === 'question');
    for (let i = 0; i < historyArray.length; i++) {
      for (let j = i + 1; j < historyArray.length; j++) {
        const similarity = this.calculateSimilarity(
          historyArray[i].claim,
          historyArray[j].claim
        );

        if (similarity > 0.3) {
          const relationship = this.determineRelationship(
            historyArray[i],
            historyArray[j],
            similarity
          );
          
          this.edges.push({
            source: historyArray[i].id,
            target: historyArray[j].id,
            weight: similarity,
            relationship
          });
        }
      }
    }

    return {
      nodes: Array.from(this.nodes.values()),
      edges: this.edges
    };
  }

  private truncateText(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  }

  private hashString(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  private calculateSimilarity(text1: string, text2: string): number {
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return intersection.size / union.size;
  }

  private determineRelationship(
    node1: GraphNode,
    node2: GraphNode,
    similarity: number
  ): 'related' | 'contradicts' | 'supports' | 'similar' {
    if (similarity > 0.7) return 'similar';
    
    // Check if credibilities contradict
    if (node1.credibility && node2.credibility) {
      const contradictory = 
        (node1.credibility === 'verified' && node2.credibility === 'fake') ||
        (node1.credibility === 'fake' && node2.credibility === 'verified');
      
      if (contradictory) return 'contradicts';
      
      const supportive = node1.credibility === node2.credibility;
      if (supportive && similarity > 0.5) return 'supports';
    }
    
    return 'related';
  }
}
