"""Endpoints bajo el prefijo /api para inferencia académica SENATI sin reentrenamiento."""
from __future__ import annotations

import io
from typing import Any, Dict, Optional

from fastapi import APIRouter, Body, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse

from app.schemas.prediction import (
    BatchPredictionResponse,
    BatchSampleRequest,
    HealthResponse,
    SinglePredictionRequest,
    SinglePredictionResponse,
)
from app.services.model_service import model_service

router = APIRouter(prefix="/api", tags=["SENATI Academic Prediction API"])


@router.get("/health", response_model=HealthResponse, summary="Estado del servicio y modelos cargados")
async def get_health() -> HealthResponse:
    """Devuelve el estado de la API y la lista de artefactos .joblib cargados en memoria."""
    loaded = model_service.get_loaded_model_keys()
    return HealthResponse(
        status="ok",
        service="senati-predict-app-api",
        models_loaded=loaded,
    )


@router.get("/models", summary="Catálogo comparativo de modelos entrenados y métricas CRISP-DM")
async def get_models() -> Dict[str, Any]:
    """Devuelve metrics_summary.json enriquecido con models_list y dataset_info."""
    return model_service.get_models_metadata()


@router.post(
    "/predict/single",
    response_model=SinglePredictionResponse,
    summary="Inferencia individual de estudiante/curso aplicando regla habilitante SENATI (> 80%)",
)
async def predict_single(
    payload: SinglePredictionRequest,
    model: Optional[str] = Query(default=None),
    model_name: Optional[str] = Query(default=None),
) -> SinglePredictionResponse:
    """Predice el rendimiento académico de un estudiante en un curso sin reentrenar."""
    chosen = model or model_name
    if chosen in ("xgboost", "decision_tree", "random_forest"):
        payload.model_key = chosen  # type: ignore[assignment]
    return model_service.predict_single(payload)


@router.post(
    "/predict/batch",
    response_model=BatchPredictionResponse,
    summary="Inferencia masiva por lote desde archivo CSV vectorizada",
)
async def predict_batch(
    file: UploadFile = File(..., description="Archivo CSV con registros de estudiantes/cursos"),
    model_key_form: Optional[str] = Form(default=None, alias="model_key"),
    model_form: Optional[str] = Form(default=None, alias="model"),
    model_name_form: Optional[str] = Form(default=None, alias="model_name"),
    model_key_query: Optional[str] = Query(default=None, alias="model_key"),
    model_query: Optional[str] = Query(default=None, alias="model"),
    model_name_query: Optional[str] = Query(default=None, alias="model_name"),
) -> BatchPredictionResponse:
    """Procesa un archivo CSV completo en bloque vectorizado aplicando limpieza ligera y regla > 80%."""
    selected_model = (
        model_key_form
        or model_form
        or model_name_form
        or model_key_query
        or model_query
        or model_name_query
        or "xgboost"
    )
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="El archivo CSV subido está vacío.")
    filename = file.filename or "lote.csv"
    return model_service.predict_batch_csv_bytes(
        content=content,
        model_key=selected_model,
        filename=filename,
    )


@router.get(
    "/predict/sample-csv",
    summary="Descarga de archivo CSV de muestra (muestra_lote_senati.csv)",
)
async def get_sample_csv(
    format: str = Query(default="csv", description="Formato de retorno: 'csv' (descarga) o 'json'"),
):
    """Devuelve como descarga CSV (text/csv) o JSON con filas el archivo data/processed/muestra_lote_senati.csv."""
    df_sample, sample_path = model_service.get_sample_dataframe(n_rows=50)

    if format.lower() == "json":
        return JSONResponse(
            content={
                "filename": "muestra_lote_senati.csv",
                "total_records": len(df_sample),
                "columns": list(df_sample.columns),
                "rows": df_sample.to_dict(orient="records"),
            }
        )

    if sample_path.exists() and sample_path.name == "muestra_lote_senati.csv":
        return FileResponse(
            path=str(sample_path),
            media_type="text/csv",
            filename="muestra_lote_senati.csv",
        )

    csv_buffer = io.StringIO()
    df_sample.to_csv(csv_buffer, index=False)
    csv_bytes = csv_buffer.getvalue().encode("utf-8")
    return StreamingResponse(
        io.BytesIO(csv_bytes),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="muestra_lote_senati.csv"'},
    )


@router.post(
    "/predict/batch-sample",
    response_model=BatchPredictionResponse,
    summary="Ejecuta la predicción por lote directamente sobre muestra_lote_senati.csv",
)
async def predict_batch_sample(
    model_key: Optional[str] = Query(default=None, description="Modelo a utilizar"),
    model: Optional[str] = Query(default=None),
    model_name: Optional[str] = Query(default=None),
    payload: Optional[BatchSampleRequest] = Body(default=None),
) -> BatchPredictionResponse:
    """Evalúa directamente el lote de muestra oficial sin requerir subida manual de archivo."""
    selected_model = (
        model_key
        or model
        or model_name
        or (payload.model_key if payload else None)
        or "xgboost"
    )
    df_sample, _ = model_service.get_sample_dataframe(n_rows=50)
    return model_service.predict_batch_dataframe(
        df_raw=df_sample,
        model_key=selected_model,
        filename="muestra_lote_senati.csv",
    )
