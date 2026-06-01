'use client';

import { useState, useRef, useEffect } from 'react';

interface WorkflowNode {
  id: string;
  type: 'input' | 'prompt' | 'llm' | 'output';
  x: number;
  y: number;
  properties: Record<string, any>;
  dynamicHandles: string[];
}

interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  targetHandle: string;
}

interface TelemetryData {
  duration_ms: number;
  token_estimate: number;
  payload_preview: string;
}

const WELCOME_MESSAGE = "FlowForge ready. Drag elements freely, drag wires between handles to map execution parameters, and evaluate your AI workflow.";

export default function InteractiveCanvasUI() {
  const [nodes, setNodes] = useState<WorkflowNode[]>([]);
  const [edges, setEdges] = useState<WorkflowEdge[]>([]);
  const [activeTrace, setActiveTrace] = useState<Record<string, any>>({});
  const [activeTelemetry, setActiveTelemetry] = useState<Record<string, TelemetryData>>({});
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null);
  
  // Infrastructure States
  const [isCompiling, setIsCompiling] = useState(false);
  const [compilationError, setCompilationError] = useState('');
  const [isMounted, setIsMounted] = useState(false);

  // --- CORE DRAG & DRAG-WIRE GLOBAL STATE ANCHORS ---
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [wireSource, setWireSource] = useState<{ nodeId: string; handle: string } | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const canvasRef = useRef<HTMLDivElement>(null);

  // --- INITIAL WORKING SURFACE LAYOUT ---
  useEffect(() => {
    setIsMounted(true);
    setNodes([
      { id: 'Alpha_Input', type: 'input', x: 60, y: 150, properties: { value: 'Write an advanced quicksort utility block.' }, dynamicHandles: [] },
      { id: 'Beta_Prompt', type: 'prompt', x: 420, y: 100, properties: { template: 'Code Requirement: {{req}}\nLanguage: {{lang}}\n\nProvide commented logic.', lang: 'Python' }, dynamicHandles: ['req', 'lang'] },
      { id: 'Gamma_Inference', type: 'llm', x: 780, y: 180, properties: { temperature: 0.2 }, dynamicHandles: ['input'] },
      { id: 'Delta_Output', type: 'output', x: 1120, y: 220, properties: {}, dynamicHandles: ['input'] }
    ]);

    setEdges([
      { id: 'e1', source: 'Alpha_Input', target: 'Beta_Prompt', targetHandle: 'req' },
      { id: 'e2', source: 'Beta_Prompt', target: 'Gamma_Inference', targetHandle: 'input' },
      { id: 'e3', source: 'Gamma_Inference', target: 'Delta_Output', targetHandle: 'input' }
    ]);
  }, []);

  // --- GLOBAL WINDOW MOUSE EVENT LISTENER ATTACHMENTS (ANTI-BUG STRATEGY) ---
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!canvasRef.current) return;
      const rect = canvasRef.current.getBoundingClientRect();
      const currentX = e.clientX - rect.left;
      const currentY = e.clientY - rect.top;

      if (draggingNodeId) {
        setNodes(prev => prev.map(node => {
          if (node.id === draggingNodeId) {
            return { ...node, x: currentX - dragOffset.x, y: currentY - dragOffset.y };
          }
          return node;
        }));
      }

      if (wireSource) {
        setMousePos({ x: currentX, y: currentY });
      }
    };

    const handleGlobalMouseUp = () => {
      setDraggingNodeId(null);
      setWireSource(null);
    };

    if (draggingNodeId || wireSource) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('mouseup', handleGlobalMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleGlobalMouseMove);
      window.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [draggingNodeId, wireSource, dragOffset]);

  // --- CORE DRAG INTERCEPTIONS (LIMITED TO HEADER ACCESS) ---
  const handleHeaderMouseDown = (e: React.MouseEvent, node: WorkflowNode) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedNode(node);
    setDraggingNodeId(node.id);
    
    if (canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const nodeMouseX = e.clientX - rect.left - node.x;
      const nodeMouseY = e.clientY - rect.top - node.y;
      setDragOffset({ x: nodeMouseX, y: nodeMouseY });
    }
  };

  const handleOutputPortMouseDown = (e: React.MouseEvent, nodeId: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    setWireSource({ nodeId, handle: 'output' });
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  const handleInputPortMouseUp = (e: React.MouseEvent, targetNodeId: string, handleName: string) => {
    e.stopPropagation();
    if (wireSource && wireSource.nodeId !== targetNodeId) {
      const edgeId = `wire_link_${Math.random().toString(36).substr(2, 5)}`;
      
      const isSocketOccupied = edges.some(edge => edge.target === targetNodeId && edge.targetHandle === handleName);
      if (isSocketOccupied) {
        setCompilationError(`Wire collision: Input slot handle port [${handleName}] already occupied.`);
        setWireSource(null);
        return;
      }

      setEdges(prev => [...prev, { id: edgeId, source: wireSource.nodeId, target: targetNodeId, targetHandle: handleName }]);
      setCompilationError('');
    }
    setWireSource(null);
  };

  // --- COMPONENT ATTRIBUTE CORE UPDATES ---
  const compilePromptHandleStrings = (nodeId: string, text: string) => {
    const variableTokens = text.match(/{{\s*([\w]+)\s*}}/g) || [];
    const sanitizedKeys = Array.from(new Set(variableTokens.map(t => t.replace(/[{{\s*}}\s*]/g, ''))));
    
    setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, properties: { ...n.properties, template: text }, dynamicHandles: sanitizedKeys } : n));
  };

  const updateNodeProperty = (nodeId: string, key: string, val: any) => {
    setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, properties: { ...n.properties, [key]: val } } : n));
  };

  const spawnBlockComponent = (type: 'input' | 'prompt' | 'llm' | 'output') => {
    const id = `${type.toUpperCase()}_${Math.random().toString(36).substr(2, 4)}`;
    const freshNode: WorkflowNode = {
      id,
      type,
      x: 150 + Math.random() * 150,
      y: 150 + Math.random() * 150,
      properties: type === 'prompt' ? { template: 'Evaluate {{text}} matrix.' } : type === 'llm' ? { temperature: 0.3 } : {},
      dynamicHandles: type === 'prompt' ? ['text'] : type === 'input' ? [] : ['input']
    };
    setNodes([...nodes, freshNode]);
  };

  const purgeGraphWorkspace = () => {
    setEdges([]);
    setNodes([]);
    setActiveTrace({});
    setActiveTelemetry({});
    setCompilationError('');
    setSelectedNode(null);
  };

  // --- API ROUTER CORES ---
  const processFlowGraphCompilation = async () => {
    setIsCompiling(true);
    setCompilationError('');
    const payload = {
      nodes: nodes.map(n => ({ id: n.id, type: n.type, properties: n.properties })),
      edges: edges.map(e => ({ id: e.id, source: e.source, target: e.target, targetHandle: e.targetHandle }))
    };

    try {
      const res = await fetch('http://localhost:8000/v1/pipeline/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (res.ok && data.results) {
        setActiveTrace(data.results.trace);
        setActiveTelemetry(data.results.telemetry);
      } else {
        setCompilationError(data.detail || 'Compilation engine processing fault.');
      }
    } catch (err) {
      setCompilationError('handshake dropped: Ensure execution API server main.py is live.');
    } finally {
      setIsCompiling(false);
    }
  };

  const removeEdge = (edgeId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setEdges(prev => prev.filter(edge => edge.id !== edgeId));
  };

  if (!isMounted) return <div className="h-screen bg-[#0b0b0c]" />;

  return (
    <div className="h-screen w-screen bg-[#0b0b0c] text-zinc-200 flex flex-col font-sans overflow-hidden select-none">
      
      {/* HEADER CONTROL SHELF */}
      <header className="h-16 border-b border-zinc-800/80 bg-[#111113] flex items-center justify-between px-6 z-20 shadow-md shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.5)] animate-pulse" />
          <span className="text-xs font-bold tracking-widest uppercase text-zinc-100">FlowForge // Unified Flow Substrate</span>
        </div>
        
        <div className="flex items-center gap-1.5 bg-[#171719] px-2 py-1 rounded-xl border border-zinc-800/80">
          <button onClick={() => spawnBlockComponent('input')} className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 px-2.5 py-1 rounded-lg hover:bg-zinc-800/60 transition-all">⊕ Input</button>
          <button onClick={() => spawnBlockComponent('prompt')} className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 px-2.5 py-1 rounded-lg hover:bg-zinc-800/60 transition-all">⊕ Prompt</button>
          <button onClick={() => spawnBlockComponent('llm')} className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 px-2.5 py-1 rounded-lg hover:bg-zinc-800/60 transition-all">⊕ Inference</button>
          <button onClick={() => spawnBlockComponent('output')} className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 px-2.5 py-1 rounded-lg hover:bg-zinc-800/60 transition-all">⊕ Output</button>
        </div>

        <div className="flex items-center gap-3">
          <button onClick={purgeGraphWorkspace} className="text-xs text-zinc-400 bg-zinc-900 border border-zinc-800/80 px-3.5 py-2 rounded-xl hover:bg-zinc-800 transition-all font-medium">Clear Canvas</button>
          <button 
            onClick={processFlowGraphCompilation} 
            disabled={isCompiling}
            className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white px-5 py-2 rounded-xl font-semibold transition-all shadow-md active:scale-95 flex items-center gap-2"
          >
            {isCompiling ? "Compiling..." : "▶ Run Flow Graph"}
          </button>
        </div>
      </header>

      {compilationError && (
        <div className="bg-red-950/20 border-b border-red-900/60 px-6 py-2 text-xs text-red-400 font-mono flex items-center gap-2 z-20 shadow-inner">
          <span>❌ Graph Failure:</span> <span className="select-text font-medium">{compilationError}</span>
        </div>
      )}

      {/* CORE WORKSPACE SPLITTER */}
      <div className="flex-1 flex relative overflow-hidden">
        
        {/* VIEWPORT VECTOR INTERACTIVE CANVAS CONTAINER */}
        <div 
          ref={canvasRef}
          className="flex-1 relative bg-[#09090b] overflow-hidden bg-[radial-gradient(#222226_1px,transparent_1px)] [background-size:22px_22px]"
        >
          {/* MATH SVG WIRE LINK OVERLAY SUBSTRATE */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
            <defs>
              <linearGradient id="wire-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.7"/>
                <stop offset="100%" stopColor="#6366f1" stopOpacity="0.95"/>
              </linearGradient>
            </defs>

            {edges.map((edge) => {
              const srcNode = nodes.find(n => n.id === edge.source);
              const dstNode = nodes.find(n => n.id === edge.target);
              if (!srcNode || !dstNode) return null;

              // Node dimensions are defined as 300px width inside CSS configurations
              const x1 = srcNode.x + 300; 
              const y1 = srcNode.y + 162;  

              const handleIndex = dstNode.dynamicHandles.indexOf(edge.targetHandle);
              const targetSlotOffset = handleIndex >= 0 ? 88 + handleIndex * 37 : 88;
              const x2 = dstNode.x;
              const y2 = dstNode.y + (dstNode.type === 'llm' || dstNode.type === 'output' ? 82 : targetSlotOffset);

              const controlOffset = Math.abs(x2 - x1) * 0.5;
              const pathString = `M ${x1} ${y1} C ${x1 + controlOffset} ${y1}, ${x2 - controlOffset} ${y2}, ${x2} ${y2}`;

              return (
                <path 
                  key={edge.id} d={pathString} 
                  stroke="url(#wire-gradient)" strokeWidth="3" fill="none" 
                  className="drop-shadow-[0_2px_6px_rgba(99,102,241,0.25)] pointer-events-auto cursor-pointer hover:stroke-red-500 transition-colors"
                  onClick={(e) => removeEdge(edge.id, e)}
                  title="Click route link line to drop wire connection"
                />
              );
            })}

            {/* REAL TIME DYNAMIC DRAW WIRE HANDLER */}
            {wireSource && (() => {
              const srcNode = nodes.find(n => n.id === wireSource.nodeId);
              if (!srcNode) return null;
              const x1 = srcNode.x + 300;
              const y1 = srcNode.y + 162;
              const controlOffset = Math.abs(mousePos.x - x1) * 0.5;
              const livePath = `M ${x1} ${y1} C ${x1 + controlOffset} ${y1}, ${mousePos.x - controlOffset} ${mousePos.y}, ${mousePos.x} ${mousePos.y}`;
              return <path d={livePath} stroke="#a5b4fc" strokeWidth="2.5" strokeDasharray="5,5" fill="none" className="opacity-70" />;
            })()}
          </svg>

          {/* NODE POSITIONED ABSTRAC WORK PANELS CONTAINER */}
          <div className="absolute inset-0 w-full h-full pointer-events-none z-10">
            {nodes.map((node) => {
              const telemetry = activeTelemetry[node.id];
              const isSelected = selectedNode?.id === node.id;
              
              return (
                <div
                  key={node.id}
                  style={{ left: node.x, top: node.y }}
                  className={`absolute w-[300px] bg-[#121214] border rounded-2xl flex flex-col pointer-events-auto select-none transition-shadow duration-150 ${
                    isSelected 
                      ? 'border-indigo-500 ring-4 ring-indigo-500/5 shadow-2xl z-40' 
                      : telemetry ? 'border-emerald-500/40 shadow-md z-20' : 'border-zinc-800/90 shadow-xl hover:border-zinc-700/80 z-20'
                  }`}
                  onClick={(e) => { e.stopPropagation(); setSelectedNode(node); }}
                >
                  {/* DRAG HANDLE RIBBON (ISOLATED ACTION CHANNEL) */}
                  <div 
                    onMouseDown={(e) => handleHeaderMouseDown(e, node)}
                    className="px-4 py-3 bg-[#17171a] border-b border-zinc-800/80 flex items-center justify-between cursor-grab active:cursor-grabbing rounded-t-2xl select-none"
                  >
                    <div className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full ${node.type === 'llm' ? 'bg-indigo-400' : 'bg-zinc-500'}`} />
                      <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-zinc-400">{node.type} node</span>
                    </div>
                    <span className="text-[10px] font-mono text-zinc-600 truncate max-w-[110px]">{node.id}</span>
                  </div>

                  {/* ISOLATED COMPONENT CONTROLS SUBPANEL */}
                  <div className="p-4 flex-1 space-y-3 bg-[#101012]/40 select-none">
                    {node.type === 'input' && (
                      <textarea 
                        value={node.properties.value || ''}
                        onChange={(e) => updateNodeProperty(node.id, 'value', e.target.value)}
                        onMouseDown={(e) => e.stopPropagation()} // Stop bubbling drag routines
                        placeholder="Type raw payload string variables..."
                        className="w-full h-20 bg-[#09090b] border border-zinc-800 focus:border-zinc-700 rounded-xl p-2.5 text-xs font-mono text-zinc-300 outline-none transition-colors custom-scrollbar resize-none select-text"
                      />
                    )}

                    {node.type === 'prompt' && (
                      <div className="space-y-3">
                        <textarea 
                          value={node.properties.template || ''}
                          onChange={(e) => compilePromptHandleStrings(node.id, e.target.value)}
                          onMouseDown={(e) => e.stopPropagation()}
                          placeholder="Jinja framework wrapper e.g. {{variable}}"
                          className="w-full h-20 bg-[#09090b] border border-zinc-800 focus:border-zinc-700 rounded-xl p-2.5 text-xs font-mono text-zinc-300 outline-none transition-colors custom-scrollbar resize-none select-text"
                        />
                        
                        {node.dynamicHandles.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-zinc-800/50">
                            {node.dynamicHandles.map(handle => {
                              const isLinked = edges.some(e => e.target === node.id && e.targetHandle === handle);
                              return (
                                <div 
                                  key={handle}
                                  onMouseUp={(e) => handleInputPortMouseUp(e, node.id, handle)}
                                  className={`text-[10px] font-mono px-2 py-1.5 rounded-xl border relative transition-colors ${
                                    isLinked ? 'bg-indigo-950/20 border-indigo-900/60 text-indigo-300' : 'bg-[#09090b] border-zinc-800 text-zinc-400 hover:border-zinc-700'
                                  }`}
                                >
                                  <div className={`w-2 h-2 rounded-full border absolute -left-1 top-2.5 transition-colors ${isLinked ? 'bg-indigo-400 border-indigo-500' : 'bg-zinc-900 border-zinc-700'}`} />
                                  <span className="pl-1">📥 Input Handle: <b className="text-zinc-200 font-semibold">{handle}</b></span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {node.type === 'llm' && (
                      <div className="space-y-3 relative">
                        <div 
                          onMouseUp={(e) => handleInputPortMouseUp(e, node.id, 'input')}
                          className={`text-[10px] font-mono px-2 py-2 rounded-xl border text-center transition-all relative ${
                            edges.some(e => e.target === node.id && e.targetHandle === 'input')
                              ? 'bg-indigo-950/20 border-indigo-900/60 text-indigo-300' : 'bg-[#09090b] border-zinc-800 text-zinc-400 hover:border-zinc-700'
                          }`}
                        >
                          <div className="w-2 h-2 bg-zinc-900 border border-zinc-700 rounded-full absolute -left-1 top-3.5" />
                          📥 Connect Context Payload Wire
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-zinc-500">
                          <span>Temperature</span>
                          <span className="text-indigo-400 font-bold">{node.properties.temperature ?? 0.3}</span>
                        </div>
                        <input 
                          type="range" min="0" max="1" step="0.1" onMouseDown={(e) => e.stopPropagation()}
                          value={node.properties.temperature ?? 0.3}
                          onChange={(e) => updateNodeProperty(node.id, 'temperature', parseFloat(e.target.value))}
                          className="w-full h-1 bg-zinc-800 rounded-lg cursor-pointer accent-indigo-500 outline-none"
                        />
                      </div>
                    )}

                    {node.type === 'output' && (
                      <div className="space-y-3 relative">
                        <div 
                          onMouseUp={(e) => handleInputPortMouseUp(e, node.id, 'input')}
                          className={`text-[10px] font-mono px-2 py-2 rounded-xl border text-center transition-all relative ${
                            edges.some(e => e.target === node.id && e.targetHandle === 'input')
                              ? 'bg-indigo-950/20 border-indigo-900/60 text-indigo-300' : 'bg-[#09090b] border-zinc-800 text-zinc-400 hover:border-zinc-700'
                          }`}
                        >
                          <div className="w-2 h-2 bg-zinc-900 border border-zinc-700 rounded-full absolute -left-1 top-3.5" />
                          📥 Wire Target Terminal Node
                        </div>
                        {activeTrace[node.id] && (
                          <div className="space-y-1">
                            <div className="w-full h-20 overflow-y-auto bg-zinc-950 border border-zinc-900/60 rounded-xl p-2.5 text-[11px] font-mono text-emerald-400 whitespace-pre-wrap select-text custom-scrollbar">
                              {activeTrace[node.id].output}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {telemetry && (
                      <div className="pt-2 border-t border-zinc-800/40 flex items-center justify-between text-[10px] font-mono text-zinc-500">
                        <span className="text-emerald-500 font-semibold">⚡ {telemetry.duration_ms}ms</span>
                        <span>🎚️ {telemetry.token_estimate} tk</span>
                      </div>
                    )}
                  </div>

                  {/* INTERACTIVE SOURCE PORT OUTPUT HANDLE TRIGGER */}
                  {node.type !== 'output' && (
                    <div 
                      onMouseDown={(e) => handleOutputPortMouseDown(e, node.id)}
                      className="h-8 border-t border-zinc-800/80 bg-[#151517] hover:bg-[#1f1f23] text-zinc-400 hover:text-white flex items-center justify-center text-[10px] font-mono font-bold transition-all relative rounded-b-2xl"
                    >
                      <span>⚡ Outbound Interface Port</span>
                      <div className="w-2 h-2 bg-zinc-900 border border-zinc-700 rounded-full absolute -right-1 top-3" />
                    </div>
                  )}

                </div>
              );
            })}
          </div>
        </div>

        {/* METRICS DIAGNOSTICS INSPECTOR (RIGHT) */}
        <div className="w-[350px] bg-[#141416] border-l border-zinc-800/80 flex flex-col shrink-0 z-10 select-text shadow-2xl">
          <div className="p-4 border-b border-zinc-800 bg-[#111113] select-none">
            <h2 className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-2">
              <svg className="w-4 h-4 text-indigo-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 002 2h2a2 2 0 002-2z" /></svg>
              Telemetry Substrate Inspector
            </h2>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-[#141416]">
            {selectedNode ? (
              <div className="space-y-4">
                <div className="bg-[#0b0b0c] p-3 rounded-xl border border-zinc-800/60 select-none">
                  <div className="text-[9px] font-mono text-zinc-500 uppercase font-bold mb-0.5">Active Block Registry ID</div>
                  <div className="text-xs font-mono font-bold text-indigo-400">{selectedNode.id}</div>
                  <div className="text-[10px] font-mono text-zinc-400 mt-1 uppercase">Node Type Classification: <b className="text-zinc-200 font-medium">{selectedNode.type}</b></div>
                </div>

                {activeTelemetry[selectedNode.id] ? (
                  <>
                    <div className="grid grid-cols-2 gap-2 select-none">
                      <div className="bg-[#0b0b0c] p-3 rounded-xl border border-zinc-800/60">
                        <div className="text-[9px] font-mono text-zinc-500 uppercase font-bold">Execution Latency</div>
                        <div className="text-xs font-mono font-bold text-emerald-400 mt-0.5">{activeTelemetry[selectedNode.id].duration_ms} ms</div>
                      </div>
                      <div className="bg-[#0b0b0c] p-3 rounded-xl border border-zinc-800/60">
                        <div className="text-[9px] font-mono text-zinc-500 uppercase font-bold">Token Payload Mass</div>
                        <div className="text-xs font-mono font-bold text-blue-400 mt-0.5">~{activeTelemetry[selectedNode.id].token_estimate} tk</div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-zinc-500 uppercase font-bold select-none">Trace Variable Output Payload</label>
                      <div className="w-full min-h-[160px] max-h-[380px] overflow-y-auto bg-zinc-950 border border-zinc-900 rounded-xl p-3 text-xs font-mono text-zinc-300 whitespace-pre-wrap custom-scrollbar select-text leading-relaxed">
                        {activeTrace[selectedNode.id]?.output || "Null payload state sequence return."}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="bg-[#0b0b0c]/40 p-4 border border-zinc-800/40 rounded-xl text-center text-xs text-zinc-600 italic select-none">
                    Awaiting workflow graph compilation pipeline parameters to track data metrics.
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-600 select-none mt-24">
                <svg className="w-7 h-7 opacity-30 text-zinc-500 mb-2 animate-bounce" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5M7.188 2.239l.777 2.897M5.136 7.965l-2.898-.777M13.95 4.05l-2.122 2.122m-5.657 5.656l-2.12 2.122" /></svg>
                <div className="text-xs font-mono max-w-[220px]">Click or drag any computational element block canvas node object inside the field layout to inspect runtime vector payload traces.</div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}