from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import api.routes as routes_module
from api.routes import router
from core.container import Container

app = FastAPI(title="Interactive Pentest Pipeline API")

# Add CORS support for UI development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

container = Container()
container.wire(modules=[routes_module])
app.container = container

app.include_router(router)


@app.get("/")
def home():
    return {"status": "ok", "message": "Interactive Pentest Pipeline API is running"}
