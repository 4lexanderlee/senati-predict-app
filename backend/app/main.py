"""Aplicación principal FastAPI para senati-predict-app (Inferencia Académica SENATI)."""
from __future__ import annotations

from contextlib import asynccontextmanager
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.routes.api import router as api_router
from app.services.model_service import model_service


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    """Carga una sola vez en memoria los artefactos .joblib y metrics_summary.json al arranque."""
    model_service.load_all()
    yield


app = FastAPI(
    title="SENATI Academic Performance Prediction API",
    description=(
        "API REST de inferencia multiclase (Bajo, Medio, Alto) basada en CRISP-DM "
        "y artefactos .joblib preentrenados (XGBoost, Árbol de Decisión, Random Forest) "
        "sin reentrenamiento en tiempo de consulta."
    ),
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.get("/", tags=["Root"])
async def root():
    """Punto de entrada informativo de la API."""
    return {
        "service": "senati-predict-app-api",
        "status": "ok",
        "docs": "/docs",
        "health": "/api/health",
        "models": "/api/models",
    }
