# backend/main.py
import json
import re
import time
import httpx
from pydantic import BaseModel
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

app = FastAPI(title="FlowForge Core Engine - Production Edition")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

LITELLM_API_BASE = "http://aifacility:4000/v1/chat/completions"
LITELLM_API_KEY = "shiv1234"
DEFAULT_MODEL = "qwen-3.5"

# --- DATA TRANSFER OBJECTS ---
class NodeData(BaseModel):
    id: str
    type: str
    properties: Dict[str, Any]

class EdgeData(BaseModel):
    id: str
    source: str
    target: str
    sourceHandle: Optional[str] = "output"
    targetHandle: Optional[str] = "input"

class GraphPayload(BaseModel):
    nodes: List[NodeData]
    edges: List[EdgeData]

# --- HELPER METRIC UTILITIES ---
def estimate_tokens(text: str) -> int:
    """Provides a conservative character-to-token count approximation."""
    if not text:
        return 0
    return max(1, p_count := len(text) // 4 if len(text) > 4 else 1)

# --- KAHN'S TOPOLOGICAL ALGORITHM COMPILER ---
def sort_graph_topologically(nodes: List[NodeData], edges: List[EdgeData]) -> List[str]:
    adj_list = {n.id: [] for n in nodes}
    in_degree = {n.id: 0 for n in nodes}
    
    for edge in edges:
        if edge.source in adj_list and edge.target in adj_list:
            adj_list[edge.source].append(edge.target)
            in_degree[edge.target] += 1
            
    # Locate roots (Nodes with zero incoming data wires)
    queue = [node_id for node_id, degree in in_degree.items() if degree == 0]
    execution_order = []
    
    while queue:
        current = queue.pop(0)
        execution_order.append(current)
        
        for neighbor in adj_list[current]:
            in_degree[neighbor] -= 1
            if in_degree[neighbor] == 0:
                queue.append(neighbor)
                
    if len(execution_order) != len(nodes):
        raise ValueError("Graph validation failed: Circular feedback loop (cycle) detected inside flow configurations.")
        
    return execution_order

# --- PIPELINE ENGINE PIPELINE SUBSTRATE ---
async def compile_and_run_dag(nodes: List[NodeData], edges: List[EdgeData]) -> Dict[str, Any]:
    node_map = {n.id: n for n in nodes}
    execution_sequence = sort_graph_topologically(nodes, edges)
    
    # Global node memory matrices
    runtime_memory = {}
    node_telemetry = {}
    
    # Map input socket routings
    wire_routing = {n.id: {} for n in nodes}
    for edge in edges:
        wire_routing[edge.target][edge.targetHandle] = (edge.source, edge.sourceHandle)

    for node_id in execution_sequence:
        start_time = time.perf_counter()
        node = node_map[node_id]
        props = node.properties
        routers = wire_routing[node_id]
        
        # Assemble incoming wire variables
        incoming_inputs = {}
        for input_socket, (source_id, source_socket) in routers.items():
            if source_id in runtime_memory:
                incoming_inputs[input_socket] = runtime_memory[source_id].get(source_socket, "")

        computed_output = ""

        # --- EVALUATE INDIVIDUAL ATOMIC NODE ENGINE BLOCKS ---
        if node.type == "input":
            computed_output = str(props.get("value", ""))
            runtime_memory[node_id] = {"output": computed_output}
            
        elif node.type == "prompt":
            template_text = str(props.get("template", ""))
            # Extract variables dynamically using regex matching
            found_vars = re.findall(r"{{\s*([\w]+)\s*}}", template_text)
            
            compiled_result = template_text
            for var in found_vars:
                # Prioritize data wires over static properties fields
                bound_val = incoming_inputs.get(var, props.get(var, f"[{var}]"))
                compiled_result = compiled_result.replace("{{" + var + "}}", str(bound_val))
                
            computed_output = compiled_result
            runtime_memory[node_id] = {"output": computed_output}
            
        elif node.type == "llm":
            prompt_payload = incoming_inputs.get("input", props.get("input", ""))
            if not prompt_payload:
                prompt_payload = "Execute blank default workflow step trace."
                
            temperature = float(props.get("temperature", 0.3))
            
            try:
                async with httpx.AsyncClient() as client:
                    response = await client.post(
                        LITELLM_API_BASE,
                        headers={"Authorization": f"Bearer {LITELLM_API_KEY}", "Content-Type": "application/json"},
                        json={
                            "model": DEFAULT_MODEL,
                            "messages": [{"role": "user", "content": str(prompt_payload)}],
                            "temperature": temperature
                        },
                        timeout=45.0
                    )
                
                if response.status_code != 200:
                    raise Exception(f"Upstream model gateway error status code: {response.status_code}")
                    
                data = response.json()
                computed_output = data["choices"][0]["message"]["content"]
            except Exception as raw_err:
                computed_output = f"⚠️ [LLM Execution Aborted]: {str(raw_err)}"
                
            runtime_memory[node_id] = {"output": computed_output}
            
        elif node.type == "output":
            computed_output = str(incoming_inputs.get("input", props.get("value", "")))
            runtime_memory[node_id] = {"output": computed_output}

        # Calculate exact node runtime and storage footprint telemetry data matrices
        duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
        node_telemetry[node_id] = {
            "duration_ms": duration_ms,
            "token_estimate": estimate_tokens(computed_output),
            "payload_preview": computed_output[:120] + "..." if len(computed_output) > 120 else computed_output
        }

    return {"trace": runtime_memory, "telemetry": node_telemetry}

# --- PRIMARY ROUTER CORES ---
@app.post("/v1/pipeline/run")
async def process_graph_execution(payload: GraphPayload):
    if not payload.nodes:
        return JSONResponse(status_code=400, content={"detail": "Compilation failed: Active target flow chart configuration empty."})
    try:
        execution_matrix = await compile_and_run_dag(payload.nodes, payload.edges)
        return {"status": "success", "results": execution_matrix}
    except ValueError as val_err:
        return JSONResponse(status_code=400, content={"detail": str(val_err)})
    except Exception as exc_err:
        return JSONResponse(status_code=500, content={"detail": f"Internal runtime crash: {str(exc_err)}"})

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)