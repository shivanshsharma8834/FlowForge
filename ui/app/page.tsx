// ui/app/page.tsx
'use client';

import { useState, useEffect } from 'react';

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

interface TelemetryPayload {
  duration_ms: number;
  token_estimate: number;
  payload_preview: string;
}

export default function FlowForgeWorkstation() {
  const [nodes, setNodes] = useState<WorkflowNode[]>([]);
  const [edges, setEdges] = useState<WorkflowEdge[]>([]);
  const [activeTrace, setActiveTrace] = useState<Record<string, any>>({});
  const [activeTelemetry, setActiveTelemetry] = useState<Record<string, TelemetryPayload>>({});
  const [selectedNode, setSelectedNode] = useState<WorkflowNode | null>(null);
  
  // Interface Operation Locks
  const [isCompiling, setIsCompiling] = useState(false);
  const [compilationError, setCompilationError] = useState('');
  const [isMounted, setIsMounted] = useState(false);
  
  // Interactive Wiring Memory Anchors
  const [linkingSourceNodeId, setLinkingSourceNodeId] = useState<string | null>(null);

  // --- INITIAL WORKING SPACE BLUEPRINT TOPOLOGY ---
  useEffect(() => {
    setIsMounted(true);
    setNodes([
      { id: 'Alpha_Input', type: 'input', x: 50, y: 160, properties: { value: 'Write a program that handles complex JSON data merges.' }, dynamicHandles: [] },
      { id: 'Beta_Template', type: 'prompt', x: 400, y: 120, properties: { template: 'Task: {{task}}\nLanguage: {{language}}\n\nGenerate clean, error-free code block.', language: 'TypeScript' }, dynamicHandles: ['task', 'language'] },
      { id: 'Gamma_Inference', type: 'llm', x: 760, y: 180, properties: { temperature: 0.2 }, dynamicHandles: ['input'] },
      { id: 'Delta_Terminal', type: 'output', x: 1120, y: 220, properties: {}, dynamicHandles: ['input'] }
    ]);

    setEdges([
      { id: 'wire_1', source: 'Alpha_Input', target: 'Beta_Template', targetHandle: 'task' },
      { id: 'wire_2', source: 'Beta_Template', target: 'Gamma_Inference', targetHandle: 'input' },
      { id: 'wire_3', source: 'Gamma_Inference', target: 'Delta_Terminal', targetHandle: 'input' }
    ]);
  }, []);

  // --- DYNAMIC TARGET HANDLE EXTRACTION LOOP ---
  const scanAndCompilePromptHandles = (nodeId: string, currentTemplateText: string) => {
    // Regex parsing loop scanning for variable brackets
    const matches = currentTemplateText.match(/{{\s*([\w]+)\s*}}/g) || [];
    const sanitizedVariables = Array.from(new Set(matches.map(m => m.replace(/[{{\s*}}\s*]/g, ''))));
    
    setNodes(prev => prev.map(n => {
      if (n.id === nodeId) {
        return { ...n, properties: { ...n.properties, template: currentTemplateText }, dynamicHandles: sanitizedVariables };
      }
      return n;
    }));
  };

  const updateGenericProperty = (nodeId: string, propertyKey: string, payloadValue: any) => {
    setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, properties: { ...n.properties, [propertyKey]: payloadValue } } : n));
  };

  // --- NODE NODE INTERACTIVE SPARK WIRE SYSTEM ---
  const triggerConnectionWire = (nodeId: string, targetHandleName: string = 'input') => {
    if (!linkingSourceNodeId) {
      // Step A: Lock onto source coordinate origin
      setLinkingSourceNodeId(nodeId);
    } else {
      // Step B: Connect terminal slot destination parameter safely
      if (linkingSourceNodeId === nodeId) return; // Prevent loop collisions
      
      const uniqueEdgeId = `wire_link_${Math.random().toString(36).substr(2, 5)}`;
      const redundantCheck = edges.some(e => e.target === nodeId && e.targetHandle === targetHandleName);
      
      if (redundantCheck) {
        setCompilationError('Handle mapping constraint fault: Target wire node parameter slot full.');
        setLinkingSourceNodeId(null);
        return;
      }

      setEdges(prev => [...prev, { id: uniqueEdgeId, source: linkingSourceNodeId, target: nodeId, targetHandle: targetHandleName }]);
      setLinkingSourceNodeId(null);
      setCompilationError('');
    }
  };

  // --- SPAWN NEW COMPONENT HOOKS ---
  const instantiateNewNode = (nodeType: 'input' | 'prompt' | 'llm' | 'output') => {
    const freshId = `${nodeType.toUpperCase()}_${Math.random().toString(36).substr(2, 4)}`;
    const starterProperties = nodeType === 'prompt' ? { template: 'Write code for {{logic}}' } : nodeType === 'llm' ? { temperature: 0.3 } : {};
    const defaultHandles = nodeType === 'prompt' ? ['logic'] : nodeType === 'input' ? [] : ['input'];
    
    const newNode: WorkflowNode = {
      id: freshId,
      type: nodeType,
      x: 120 + Math.random() * 200,
      y: 180 + Math.random() * 200,
      properties: starterProperties,
      dynamicHandles: defaultHandles
    };
    
    setNodes([...nodes, newNode]);
  };

  const purgeGraphWorkspace = () => {
    setEdges([]);
    setActiveTrace({});
    setActiveTelemetry({});
    setCompilationError('');
    setSelectedNode(null);
  };

  // --- DAG ENGINE GRAPH COMPILER ORCHESTRATOR ---
  const executeVisualGraphArchitecture = async () => {
    setIsCompiling(true);
    setCompilationError('');
    
    const executionPayload = {
      nodes: nodes.map(n => ({ id: n.id, type: n.type, properties: n.properties })),
      edges: edges.map(e => ({ id: e.id, source: e.source, target: e.target, targetHandle: e.targetHandle }))
    };

    try {
      const response = await fetch('http://localhost:8000/v1/pipeline/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(executionPayload)
      });
      
      const payloadData = await response.json();
      
      if (response.ok && payloadData.results) {
        setActiveTrace(payloadData.results.trace);
        setActiveTelemetry(payloadData.results.telemetry);
      } else {
        setCompilationError(payloadData.detail || 'Graph compiler network trace faulted.');
      }
    } catch (err) {
      setCompilationError('Connection framework mapping timeout: Execution server down.');
    } finally {
      setIsCompiling(false);
    }
  };

  if (!isMounted) return <div className="h-screen w-screen bg-[#0b0b0c]" />;

  return (
    <div className="h-screen w-screen bg-[#0b0b0c] text-zinc-200 flex flex-col font-sans overflow-hidden antialiased select-none">
      
      {/* 🛠️ COMPILER CONTROL SUBSTRATE HEADER */}
      <header className="h-16 border-b border-zinc-800/80 bg-[#111113] flex items-center justify-between px-6 shrink-0 z-20 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 rounded-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)] animate-pulse" />
          <span className="text-[13px] font-bold tracking-widest uppercase text-zinc-100">FlowForge // Linear DAG Compiler</span>
        </div>
        
        {/* Graph Asset Control Nodes Panel */}
        <div className="flex items-center gap-2 bg-[#18181b] p-1 rounded-xl border border-zinc-800">
          <button onClick={() => instantiateNewNode('input')} className="px-2.5 py-1 text-[11px] font-medium rounded-lg hover:bg-zinc-800 text-zinc-300 transition-colors">+ Input</button>
          <button onClick={() => instantiateNewNode('prompt')} className="px-2.5 py-1 text-[11px] font-medium rounded-lg hover:bg-zinc-800 text-zinc-300 transition-colors">+ Prompt</button>
          <button onClick={() => instantiateNewNode('llm')} className="px-2.5 py-1 text-[11px] font-medium rounded-lg hover:bg-zinc-800 text-zinc-300 transition-colors">+ Inference</button>
          <button onClick={() => instantiateNewNode('output')} className="px-2.5 py-1 text-[11px] font-medium rounded-lg hover:bg-zinc-800 text-zinc-300 transition-colors">+ Output</button>
        </div>
        
        <div className="flex items-center gap-3">
          <button onClick={purgeGraphWorkspace} className="text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-400 px-4 py-2 rounded-xl border border-zinc-800 transition-all font-medium">
            Reset Matrix
          </button>
          <button 
            onClick={executeVisualGraphArchitecture} 
            disabled={isCompiling}
            className="text-xs bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-800 text-white px-5 py-2 rounded-xl font-semibold transition-all shadow-md active:scale-95 flex items-center gap-2"
          >
            {isCompiling ? "Compiling Topologies..." : "▶ Compile & Execute"}
          </button>
        </div>
      </header>

      {/* REACTION SYSTEM CRITICAL EXCEPTION BANNER */}
      {compilationError && (
        <div className="bg-red-950/40 border-b border-red-900/60 px-6 py-2.5 text-xs text-red-400 font-mono flex items-center gap-2 z-20 shadow-inner animate-slide-in">
          <span>❌</span> <span className="font-semibold select-text">{compilationError}</span>
        </div>
      )}

      {/* TWO-PANE FLOW WORKSPACE CONTAINER */}
      <div className="flex-1 flex relative overflow-hidden">
        
        {/* 1. VISUAL DEVELOPMENT WORKSPACE CANVAS */}
        <div className="flex-1 bg-[#0d0d0f] relative overflow-auto p-12 custom-scrollbar">
          
          {/* Wire Construction Port Alert Floating Substrate */}
          {linkingSourceNodeId && (
            <div className="absolute top-4 left-4 bg-amber-950/30 text-amber-400 border border-amber-900/60 font-mono text-[11px] px-3 py-1.5 rounded-xl shadow-md animate-pulse z-30">
              ⚡ Linking Bus Active: Source point locked at [{linkingSourceNodeId}]. Select destination entry socket port.
            </div>
          )}

          <div className="flex flex-wrap gap-12 items-start relative pb-32">
            {nodes.map((node) => {
              const telemetry = activeTelemetry[node.id];
              const isSelected = selectedNode?.id === node.id;
              
              return (
                <div 
                  key={node.id}
                  onClick={() => setSelectedNode(node)}
                  className={`w-[300px] bg-[#141416] border rounded-2xl flex flex-col overflow-hidden transition-all duration-200 group relative cursor-pointer ${
                    isSelected ? 'ring-2 ring-indigo-500/40 border-indigo-500/80 shadow-indigo-950/30 scale-[1.01]' : telemetry ? 'border-emerald-500/40 shadow-emerald-950/5' : 'border-zinc-800 hover:border-zinc-700 shadow-xl'
                  }`}
                >
                  {/* Node Type Banner Frame */}
                  <div className="px-4 py-3 bg-[#19191e] border-b border-zinc-800/80 flex items-center justify-between select-none">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-400">{node.type} Block</span>
                    <span className="text-[10px] font-mono text-zinc-500 bg-zinc-900/80 px-2 py-0.5 rounded-md border border-zinc-800 truncate max-w-[120px]">{node.id}</span>
                  </div>

                  {/* Node Local Field State Elements Context Substrate */}
                  <div className="p-4 flex-1 space-y-3 bg-[#111113]/40">
                    
                    {node.type === 'input' && (
                      <div className="space-y-1">
                        <textarea 
                          value={node.properties.value || ''}
                          onChange={(e) => updateGenericProperty(node.id, 'value', e.target.value)}
                          placeholder="Type raw source context prompt string..."
                          className="w-full h-24 bg-[#0d0d0f] border border-zinc-800 focus:border-zinc-700 rounded-xl p-2.5 text-xs font-mono text-zinc-300 outline-none transition-colors custom-scrollbar resize-none"
                        />
                      </div>
                    )}

                    {node.type === 'prompt' && (
                      <div className="space-y-3">
                        <div className="space-y-1">
                          <label className="text-[9px] font-mono font-bold text-zinc-500 uppercase tracking-wider">Jinja Template Script</label>
                          <textarea 
                            value={node.properties.template || ''}
                            onChange={(e) => scanAndCompilePromptHandles(node.id, e.target.value)}
                            placeholder="Prompt with brackets e.g. {{variable}}"
                            className="w-full h-20 bg-[#0d0d0f] border border-zinc-800 focus:border-zinc-700 rounded-xl p-2.5 text-xs font-mono text-zinc-300 outline-none transition-colors custom-scrollbar resize-none"
                          />
                        </div>
                        
                        {/* Render Dynamic Sockets Input Arrays */}
                        {node.dynamicHandles.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-zinc-800/60">
                            <label className="text-[9px] font-mono font-bold text-zinc-500 uppercase tracking-wider block">Wired Input Targets</label>
                            {node.dynamicHandles.map(handle => {
                              const isWired = edges.some(e => e.target === node.id && e.targetHandle === handle);
                              return (
                                <div 
                                  key={handle}
                                  onClick={(e) => { e.stopPropagation(); triggerConnectionWire(node.id, handle); }}
                                  className={`text-[10px] font-mono px-2 py-1.5 rounded-lg border transition-all flex items-center justify-between ${
                                    isWired ? 'bg-indigo-950/20 border-indigo-900 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
                                  }`}
                                >
                                  <span>📥 slot: <b className="text-zinc-300">{handle}</b></span>
                                  <span className="text-[9px] uppercase font-bold text-indigo-500">{isWired ? "Connected" : "Wire In"}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {node.type === 'llm' && (
                      <div className="space-y-3">
                        <div className="flex justify-between items-center text-[10px] font-mono">
                          <span className="text-zinc-500 uppercase font-bold">Temperature</span>
                          <span className="text-indigo-400 font-bold bg-zinc-900 px-1.5 py-0.5 rounded border border-zinc-800">{node.properties.temperature ?? 0.3}</span>
                        </div>
                        <input 
                          type="range" min="0" max="1" step="0.1"
                          value={node.properties.temperature ?? 0.3}
                          onChange={(e) => updateGenericProperty(node.id, 'temperature', parseFloat(e.target.value))}
                          className="w-full h-1 bg-zinc-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus:outline-none"
                        />
                        <div 
                          onClick={(e) => { e.stopPropagation(); triggerConnectionWire(node.id, 'input'); }}
                          className={`text-[10px] font-mono px-2 py-1.5 rounded-lg border text-center transition-all cursor-pointer ${
                            edges.some(e => e.target === node.id && e.targetHandle === 'input')
                              ? 'bg-indigo-950/20 border-indigo-900 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                          }`}
                        >
                          📥 Wire Pipeline input
                        </div>
                      </div>
                    )}

                    {node.type === 'output' && (
                      <div className="space-y-3">
                        <div 
                          onClick={(e) => { e.stopPropagation(); triggerConnectionWire(node.id, 'input'); }}
                          className={`text-[10px] font-mono px-2 py-1.5 rounded-lg border text-center transition-all cursor-pointer ${
                            edges.some(e => e.target === node.id && e.targetHandle === 'input')
                              ? 'bg-indigo-950/20 border-indigo-900 text-indigo-300' : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:bg-zinc-800'
                          }`}
                        >
                          📥 Connect Output Stream Bus
                        </div>
                        {activeTrace[node.id] && (
                          <div className="space-y-1">
                            <label className="text-[9px] font-mono font-bold text-zinc-500 uppercase tracking-wider block">Terminus Log</label>
                            <div className="w-full h-20 overflow-y-auto bg-zinc-950 border border-zinc-900 rounded-xl p-2.5 text-[11px] font-mono text-emerald-400 whitespace-pre-wrap select-text custom-scrollbar">
                              {activeTrace[node.id].output}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Integrated Telemetry Micro-Badges */}
                    {telemetry && (
                      <div className="pt-2 border-t border-zinc-800/40 flex items-center justify-between text-[10px] font-mono text-zinc-500 select-none">
                        <span className="text-emerald-500 font-semibold">⚡ {telemetry.duration_ms}ms</span>
                        <span>🎚️ {telemetry.token_estimate} tokens</span>
                      </div>
                    )}

                  </div>

                  {/* Node Outer Port Bus Terminal Trigger Handle (Click to ignite link lines string payload) */}
                  {node.type !== 'output' && (
                    <div 
                      onClick={(e) => { e.stopPropagation(); triggerConnectionWire(node.id, 'source'); }}
                      className="h-8 border-t border-zinc-800/80 bg-[#161619] flex items-center justify-center text-[10px] font-mono font-bold text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition-colors select-none group-hover:bg-[#1a1a1f]"
                    >
                      ⚡ Outbound Handle Port
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. GRANULAR PAYLOAD TRACE INSPECTOR INSPECTOR SUBPANEL PANEL (RIGHT) */}
        <div className="w-[360px] bg-[#18181a] border-l border-zinc-800/80 flex flex-col shrink-0 select-text">
          <div className="p-4 border-b border-zinc-800 bg-[#141416]">
            <h2 className="text-[11px] font-bold text-zinc-400 uppercase tracking-widest flex items-center gap-1.5 select-none">
              <svg className="w-3.5 h-3.5 text-indigo-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>
              Step-by-Step Telemetry
            </h2>
          </div>
          
          <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
            {selectedNode ? (
              <div className="space-y-4">
                <div className="bg-[#111113] p-3 rounded-xl border border-zinc-800/60">
                  <div className="text-[10px] font-mono text-zinc-500 uppercase tracking-wider mb-1 select-none">Target Identifier</div>
                  <div className="text-xs font-mono font-bold text-indigo-400">{selectedNode.id}</div>
                  <div className="text-[10px] font-mono text-zinc-400 mt-1 uppercase select-none">Structural Type: <b className="text-zinc-300 font-normal">{selectedNode.type}</b></div>
                </div>

                {/* Computational Profiling Trace Fields */}
                {activeTelemetry[selectedNode.id] ? (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-[#111113] p-3 rounded-xl border border-zinc-800/60">
                        <div className="text-[9px] font-mono text-zinc-500 uppercase select-none">Compute Speed</div>
                        <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5">{activeTelemetry[selectedNode.id].duration_ms} ms</div>
                      </div>
                      <div className="bg-[#111113] p-3 rounded-xl border border-zinc-800/60">
                        <div className="text-[9px] font-mono text-zinc-500 uppercase select-none">Context Mass</div>
                        <div className="text-sm font-mono font-bold text-[#60a5fa] mt-0.5">~{activeTelemetry[selectedNode.id].token_estimate} tk</div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-zinc-500 uppercase font-semibold select-none">Evaluated Outbound String</label>
                      <div className="w-full min-h-[140px] max-h-[340px] overflow-y-auto bg-zinc-950 border border-zinc-900 rounded-xl p-3 text-xs font-mono text-zinc-300 whitespace-pre-wrap custom-scrollbar select-text leading-relaxed">
                        {activeTrace[selectedNode.id]?.output || "Null payload buffer execution sequence."}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="bg-[#111113]/50 p-4 border border-zinc-800/50 rounded-xl text-center text-xs text-zinc-500 italic select-none">
                    Awaiting compiler payload submission to generate telemetry matrices.
                  </div>
                )}
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-zinc-600 select-none space-y-2 mt-20">
                <svg className="w-8 h-8 opacity-25" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M15.042 9.152c.582.448 1.148.89 1.676 1.345m-1.676-1.345c-.58-.447-1.143-.883-1.666-1.325m1.666 1.325l.022.013m0 0l.02.012c2.261 1.407 4.14 3.322 5.46 5.577m-5.48-5.602l-.022-.013m0 0L12 4.152M12 4.152L7.334 7.728M12 4.152v15.696M7.334 7.728C6.186 8.623 5.044 9.544 3.918 10.496m3.416-2.768L3.918 10.496m0 0a24.234 24.234 0 00-1.664 1.353m1.664-1.353l.022.019c-1.402 1.221-2.482 2.748-3.14 4.463m3.118-4.482l-.022-.019" /></svg>
                <div className="text-xs">Click any active node box schematic inside the canvas to inspect real-time variable payloads.</div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}