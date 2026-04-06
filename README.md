<p align="center">
  <img src="logo/logo.png" alt="ledengsploit" width="160"/>
  <h1 align="center">ledengsploit</h1>
</p>

An Interactive Pentest Pipeline made for penetration testers to use in their daily pentesting activities.

## How it works
The core idea is to have a central pipeline engine that can run various tools in a defined sequence. Each tool can take input data, process it, and produce output data that can be fed into the next tool in the pipeline. The system is designed to be flexible and extensible, allowing users to easily add new tools and define custom pipelines.

Pentester can create their own workspace and define pipelines for different stages of a pentest, such as reconnaissance, scanning, exploitation, and post-exploitation.

## Adding New Tools

To add a new tool to the pipeline, follow these simple steps:

1.  **Inherit from `BasePipelineTool`** (located in `core/tool.py`).
2.  **Define metadata** in `__init__`:
    - `tool_id`: Unique identifier (e.g., `core.recon.subfinder`).
    - `input_types`: List of data types it accepts (e.g., `["domain"]`).
    - `output_types`: List of data types it produces (e.g., `["subdomain"]`).
3.  **Implement `run()`**: This is where your logic goes. Use `self.get_inputs(type='...')` to fetch data and `self.add_result(dict)` to save it.

### Example Tool

```python
from core.tool import BasePipelineTool

class MyScanner(BasePipelineTool):
    def __init__(self):
        super().__init__(
            tool_id="core.scanner.example",
            description="Example scanner tool",
            input_mode="unrolled",        # Options: unrolled, chunked, merge_inputs
            input_types=["domain"],
            output_types=["subdomain", "ip"]
        )

    def run(self):
        # 1. Get standardized inputs (automatically filters types for you)
        domains = self.get_inputs(type="domain")
        
        for d in domains:
            # 2. Centralized Logging
            self.log(f"Scanning target: {d}")
            
            # 3. Your core logic here
            sub = f"api.{d}"
            ip = "1.2.3.4"
            
            # 4. Submit results
            self.add_result({
                "subdomain": sub,
                "ip": ip
            })

### Example Logging Methods

- `self.log(message)`: Standard tool progress (Yellow prefix).
- `self.log_error(message)`: Error notification (Red prefix).
- `self.log_warning(message)`: Warning notification (Yellow exclamation).
```

### Key Technical Concepts

-   **Strict Validation**: The system enforces a **"Key-Matches-Type"** schema. Every result dictionary submitted via `add_result` must use keys that are explicitly declared in your `output_types`.
-   **Orchestrator Stamping**: You never have to deal with UUIDs or parent references. The Orchestrator automatically "stamps" your results with the correct lineage ID of the input that produced them, ensuring the UI Graph maintains full connectivity.
-   **Universal Data Access**: `self.get_inputs(type='...')` abstractly handles whether data arrived as thousands of individual packets or a single large chunk, giving you a clean Python list every time.