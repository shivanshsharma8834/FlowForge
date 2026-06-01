# FlowForge // Deterministic AI Workflow Orchestration Engine

FlowForge is a high-performance, visual node-based AI pipeline orchestration platform that compiles, validates, and executes complex asynchronous LLM applications. Moving away from unpredictable black-box vector frameworks, FlowForge introduces a **Human-in-the-Loop, Deterministic DAG (Directed Acyclic Graph) Execution Engine** that gives developers absolute structural control over context ingestion, prompt formatting chains, and multi-model inference pipelines.

The architecture strictly decouples the visual presentation layer from the core data processing substrate, implementing sub-millisecond graph compilation, runtime loop prevention, and granular node-by-node token/latency profiling.

---

## ⚡ Core Technical Features

### 1. Deterministic DAG Execution Engine & Cycle Prevention
* **Topological Compilations:** The backend interprets complex user layouts as a rigorous Directed Acyclic Graph (DAG), executing nodes sequentially based on their topological sorting dependencies.
* **Kahn’s Algorithm Ring-Fencing:** To ensure absolute runtime stability and eliminate endless loops, the engine executes Kahn's Algorithm during graph compilation. Any circular feedback loops are intercepted before execution, safely aborting the runtime context and emitting a precise structural cycle trace.

### 2. Live AST Regular Expression Socket Compilation
* **Dynamic Handle Generation:** The application actively evaluates user input inside Jinja-style prompt template containers (`{{variable_name}}`) using a live Abstract Syntax Tree (AST) regex parsing loop. 
* **State-Synchronized Ports:** When a variable is typed, the frontend runtime engine dynamically mounts a matching interactive data-wire socket port onto the component card frame on the fly, preventing data type mismatches before transmission.

### 3. Isolated Coordinate-Isolated Drag Workspace
* **Event-Bubble Isolation:** Built on a zero-config, native pointer interaction architecture (`onMouseDown`, `onMouseMove`, `onMouseUp`), dragging operations are strictly bounded to the node header ribbons. This completely prevents text selections, sliders, and form inputs from firing erratic layout mutations.
* **Global Layout Syncing:** Window-level mouse boundary listeners prevent "stuck nodes" or dropped wire vector trails when cursors quickly exit the active drawing canvas.

### 4. Asynchronous Pipeline Memory Substrate & Telemetry
* **Centralized Execution Memory:** Upstream node return values are bounded to an isolated dictionary mapping variables by unique hash IDs. Downstream blocks fetch values out of memory strictly along the calculated SVG cubic Bezier path wire parameters.
* **Micro-Profiling Telemetry Node:** Every block calculates its execution footprint in real-time, mapping exact CPU processing speed latency (in milliseconds) and character-to-token volume allocations into a dedicated sidebar inspector.

---

## 🏗️ Architectural Topology (High-Level Design)

FlowForge enforces a clean, unidirectional separation of concerns across a multi-pane responsive canvas substrate:
