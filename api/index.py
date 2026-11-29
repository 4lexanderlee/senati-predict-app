"""Entrypoint Serverless ASGI de FastAPI para Vercel Functions."""
from __future__ import annotations

from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.main import app  # noqa: E402
from app.routes.api import router as api_router  # noqa: E402

# Soporta tanto rutas con prefijo /api/... como rutas reescritas sin prefijo
app.include_router(api_router, prefix="", include_in_schema=False)
