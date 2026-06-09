import { useEffect, useRef, useState, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Text, Html, Line } from '@react-three/drei';
import * as THREE from 'three';
import type { KnowledgeGraphData, GraphNode } from '../types/knowledgeGraph';
import { KnowledgeGraphSharePanel } from './KnowledgeGraphSharePanel';

interface NodeMeshProps {
  node: GraphNode;
  onClick: (node: GraphNode) => void;
  isSelected: boolean;
}

function NodeMesh({ node, onClick, isSelected }: NodeMeshProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  useFrame(() => {
    if (meshRef.current) {
      // Gentle floating animation
      meshRef.current.rotation.y += 0.01;
      if (isSelected) {
        meshRef.current.scale.setScalar(1.5 + Math.sin(Date.now() * 0.003) * 0.1);
      }
    }
  });

  const getColor = () => {
    if (isSelected) return '#FFD700';
    if (hovered) return '#87CEEB';
    
    switch (node.type) {
      case 'question':
        if (node.credibility === 'verified') return '#10b981';
        if (node.credibility === 'fake') return '#ef4444';
        if (node.credibility === 'misleading') return '#f97316';
        return '#3b82f6';
      case 'topic':
        return '#8b5cf6';
      case 'fact':
        return '#ec4899';
      default:
        return '#6b7280';
    }
  };

  const getGeometry = () => {
    switch (node.type) {
      case 'question':
        return <sphereGeometry args={[0.8, 32, 32]} />;
      case 'topic':
        return <boxGeometry args={[1.0, 1.0, 1.0]} />;
      case 'fact':
        return <octahedronGeometry args={[0.8, 0]} />;
      default:
        return <sphereGeometry args={[0.8, 32, 32]} />;
    }
  };

  return (
    <group position={[node.x || 0, node.y || 0, node.z || 0]}>
      <mesh
        ref={meshRef}
        onClick={() => onClick(node)}
        onPointerOver={() => setHovered(true)}
        onPointerOut={() => setHovered(false)}
      >
        {getGeometry()}
        <meshStandardMaterial
          color={getColor()}
          emissive={getColor()}
          emissiveIntensity={hovered ? 0.5 : 0.2}
          metalness={0.5}
          roughness={0.2}
        />
      </mesh>
      {(hovered || isSelected) && (
        <Html distanceFactor={10}>
          <div className="bg-slate-900 text-white px-4 py-3 rounded-lg shadow-xl text-sm max-w-md pointer-events-none">
            <div className="font-bold mb-2 text-base">{node.type.toUpperCase()}</div>
            <div className="leading-relaxed">{node.label}</div>
            {node.credibility && (
              <div className="mt-2 text-sm opacity-75">
                Status: {node.credibility}
              </div>
            )}
          </div>
        </Html>
      )}
    </group>
  );
}

interface EdgeLineProps {
  start: [number, number, number];
  end: [number, number, number];
  relationship: string;
}

function EdgeLine({ start, end, relationship }: EdgeLineProps) {
  const points = useMemo(() => [
    new THREE.Vector3(...start),
    new THREE.Vector3(...end)
  ], [start, end]);

  const getColor = () => {
    switch (relationship) {
      case 'similar': return '#60a5fa';
      case 'contradicts': return '#ef4444';
      case 'supports': return '#10b981';
      default: return '#94a3b8';
    }
  };

  return (
    <Line
      points={points}
      color={getColor()}
      lineWidth={relationship === 'similar' ? 3 : 2}
      transparent
      opacity={0.5}
    />
  );
}

function Scene({ data, onNodeClick, selectedNode }: { 
  data: KnowledgeGraphData; 
  onNodeClick: (node: GraphNode) => void;
  selectedNode: GraphNode | null;
}) {
  return (
    <>
      <ambientLight intensity={0.6} />
      <pointLight position={[10, 10, 10]} intensity={1.2} />
      <pointLight position={[-10, -10, -10]} intensity={0.7} />
      <pointLight position={[0, 10, 0]} intensity={0.5} />
      
      {/* Render edges */}
      {data.edges.map((edge, index) => {
        const sourceNode = data.nodes.find(n => n.id === edge.source);
        const targetNode = data.nodes.find(n => n.id === edge.target);
        
        if (!sourceNode || !targetNode) return null;
        
        return (
          <EdgeLine
            key={index}
            start={[sourceNode.x || 0, sourceNode.y || 0, sourceNode.z || 0]}
            end={[targetNode.x || 0, targetNode.y || 0, targetNode.z || 0]}
            relationship={edge.relationship}
          />
        );
      })}

      {/* Render nodes */}
      {data.nodes.map(node => (
        <NodeMesh
          key={node.id}
          node={node}
          onClick={onNodeClick}
          isSelected={selectedNode?.id === node.id}
        />
      ))}

      <OrbitControls
        enableDamping
        dampingFactor={0.05}
        rotateSpeed={0.5}
        zoomSpeed={0.8}
        minDistance={5}
        maxDistance={50}
      />
    </>
  );
}

interface KnowledgeGraphProps {
  data: KnowledgeGraphData;
}

export function KnowledgeGraph({ data }: KnowledgeGraphProps) {
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);
  const [showSharePanel, setShowSharePanel] = useState(false);

  return (
    <div className="w-full h-full relative">
      <Canvas
        camera={{ position: [20, 20, 20], fov: 60 }}
        className="bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950"
      >
        <Scene
          data={data}
          onNodeClick={setSelectedNode}
          selectedNode={selectedNode}
        />
      </Canvas>
      
      {/* Share Button - Top Right */}
      <div className="absolute top-3 right-3 flex flex-col items-end gap-3">
        <button
          onClick={() => setShowSharePanel(true)}
          className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg shadow-lg transition-colors flex items-center gap-2 text-sm font-medium"
          title="Share Knowledge Graph"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          Share
        </button>
        
        {/* Controls Help */}
        <div className="bg-white/10 backdrop-blur-md rounded-lg shadow-lg p-3 text-[10px] max-w-[160px]">
          <div className="font-bold mb-1.5 text-xs text-white">Controls</div>
          <div className="space-y-1 text-white">
            <div className="flex items-start gap-1">
              <span>🖱️</span>
              <span>Drag: Rotate</span>
            </div>
            <div className="flex items-start gap-1">
              <span>🖱️</span>
              <span>Right: Pan</span>
            </div>
            <div className="flex items-start gap-1">
              <span>🖱️</span>
              <span>Scroll: Zoom</span>
            </div>
            <div className="flex items-start gap-1">
              <span>🖱️</span>
              <span>Click: Select</span>
            </div>
          </div>
        </div>
      </div>
      
      {/* Info Panel - Made smaller and more transparent */}
      <div className="absolute top-3 left-3 bg-white/10 backdrop-blur-md rounded-lg shadow-lg p-3 max-w-[180px] text-xs">
        <h3 className="font-bold text-sm mb-2 text-white">Legend</h3>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-blue-500"></div>
            <span className="text-xs text-white">Questions</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 bg-purple-500"></div>
            <span className="text-xs text-white">Topics</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-green-500"></div>
            <span className="text-xs text-white">Verified</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500"></div>
            <span className="text-xs text-white">False</span>
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-white/30">
          <div className="text-[10px] text-white space-y-0.5">
            <div><span className="font-semibold">Nodes:</span> {data.nodes.length}</div>
            <div><span className="font-semibold">Links:</span> {data.edges.length}</div>
          </div>
        </div>
      </div>

      {/* Selected Node Details */}
      {selectedNode && (
        <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 bg-white/80 backdrop-blur-md rounded-lg shadow-xl p-4 max-w-xl w-[90%]">
          <div className="flex justify-between items-start mb-2">
            <h3 className="font-bold text-sm">Selected Node</h3>
            <button
              onClick={() => setSelectedNode(null)}
              className="text-slate-400 hover:text-slate-600 text-lg font-bold leading-none"
            >
              ✕
            </button>
          </div>
          <div className="text-xs space-y-1.5">
            <div><span className="font-semibold text-slate-600">Type:</span> <span className="text-slate-900 capitalize">{selectedNode.type}</span></div>
            <div><span className="font-semibold text-slate-600">Content:</span> <span className="text-slate-900">{selectedNode.claim}</span></div>
            {selectedNode.credibility && (
              <div><span className="font-semibold text-slate-600">Status:</span> <span className="text-slate-900 capitalize">{selectedNode.credibility}</span></div>
            )}
            <div><span className="font-semibold text-slate-600">Date:</span> <span className="text-slate-900">{new Date(selectedNode.timestamp).toLocaleString()}</span></div>
          </div>
        </div>
      )}

      {/* Share Panel */}
      {showSharePanel && (
        <KnowledgeGraphSharePanel 
          data={data} 
          onClose={() => setShowSharePanel(false)} 
        />
      )}
    </div>
  );
}
