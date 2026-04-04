from fastapi import FastAPI
import api.routes as routes_module
from api.routes import router
from core.container import Container

app = FastAPI(title="Interactive Pentest Pipeline API")

container = Container()
container.wire(modules=[routes_module])
app.container = container

app.include_router(router)


@app.get("/")
def home():
    return {"status": "ok", "message": "Interactive Pentest Pipeline API is running"}
