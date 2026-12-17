import os
import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Ensure backend/ is on sys.path whether invoked from repo root (Vercel) or backend/
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database.db import init_db
from routers.shifts import router as shifts_router
from routers.weather import router as weather_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    # --- Server Startup ---
    try:
        init_db()
        print("[SUCCESS] Database connection successful and tables initialized!")
    except Exception as e:
        print("[ERROR] Database connection failed!")
        print(e)

    yield  # The server runs here...

    # --- Server Shutdown ---
    print("[SHUTDOWN] Server shutting down...")


# FastAPI app instance
app = FastAPI(title="Pookie Calendar API", lifespan=lifespan)

# Include API routers (supports both direct routes and /api prefixed routes for Vercel)
app.include_router(shifts_router)
app.include_router(shifts_router, prefix="/api")
app.include_router(weather_router)
app.include_router(weather_router, prefix="/api")

# CORS — allows local dev ports, Vercel frontend, and Render backend origins
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:5174",
    "http://127.0.0.1:5174",
    "http://localhost:3000",
    "https://jttou.vercel.app",
    "https://jttou.onrender.com",
]
frontend_url = os.getenv("FRONTEND_URL")
if frontend_url:
    origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https?://(localhost|127\.0\.0\.1)(:\d+)?|https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
@app.get("/api")
def read_root():
    return {"message": "Welcome to the Pookie Calendar API!"}


@app.get("/health")
@app.get("/api/health")
def health_check():
    return {"status": "healthy"}
