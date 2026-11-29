# senati-predict-app

Aplicación de predicción supervisada multiclase del rendimiento académico (`Bajo`, `Medio`, `Alto`) para **SENATI** bajo la metodología **CRISP-DM**, desarrollada en Ubuntu Linux con entorno virtual Python (`.venv`), FastAPI, React + Vite + Tailwind CSS y coordinación de subagentes (`data-model-agent`, `backend-agent`, `frontend-agent`).

## Reglas de Dominio y Modelado (SENATI)
- **Ponderación del curso (escala vigesimal 0–20):** Evaluaciones (`10%`), promedio de entregables (`30%`), nota de empresa (`20%`), examen final (`30%`) y actitudes + participación (`10%`: `5%` y `5%`).
- **Condición habilitante de asistencia:** La asistencia debe ser `> 80%` para rendir el examen final; si es `<= 80%`, `examen_final_efectivo = 0.0`.
- **Cero fuga de datos (*data leakage*):** Ni el promedio ponderado final, ni la nota cruda del examen final sin regla de asistencia, ni variables derivadas del target (`nivel_rendimiento`, `alerta_tutoria`) ingresan como variables predictoras (`X`).
- **Inferencia desacoplada sin reentrenamiento:** Los 3 modelos (`XGBoost`, `Árbol de Decisión` y `Random Forest`) se entrenan mediante `scripts/train_models.py` y se exportan como `Pipeline` (`ColumnTransformer` + estimador) en `models/*.joblib`. El backend FastAPI los carga una sola vez en memoria (`lifespan`) e invoca `.predict()` / `.predict_proba()`.
- **Uso responsable:** Herramienta orientativa de alerta temprana y seguimiento pedagógico para tutores e instructores; nunca un mecanismo automático de sanción o exclusión.

## Estructura del Proyecto
- `.antigravity/context/project-context.md`: Contexto global del proyecto.
- `.antigravity/skills/`: Reglas CRISP-DM SENATI y contrato de inferencia `.joblib`.
- `.antigravity/agents/`: Definiciones de `data-model-agent`, `backend-agent` y `frontend-agent`.
- `data/raw/`: Fuentes de datos CSV originales (`estudiantes_condicion.csv`, `pagos_situacion_financiera.csv`, `evaluaciones_entregables.csv`, `asistencia_seguimiento.csv`).
- `data/processed/`: Dataset consolidado limpio (`dataset_senati_limpio.csv`) y lote muestra de prueba (`muestra_lote_senati.csv`).
- `scripts/train_models.py`: Pipeline reproducible CRISP-DM de limpieza, agregación financiera por `(id_estudiante, periodo)`, cruce relacional, entrenamiento y exportación.
- `models/`: Artefactos preentrenados (`modelo_xgboost.joblib`, `modelo_arbol_decision.joblib`, `modelo_random_forest.joblib`) y resumen comparativo (`metrics_summary.json`).
- `backend/`: API REST con FastAPI y Pydantic (`app/main.py`, `app/routes/api.py`, `app/services/model_service.py`, `app/schemas/prediction.py`).
- `frontend/`: Aplicación web institucional SENATI (React 18 + Vite + Tailwind CSS + Lucide Icons + Recharts).

## Ejecución en Ubuntu Linux

### 1. Pipeline de Datos y Entrenamiento (`data-model-agent`)
```bash
source .venv/bin/activate
python scripts/train_models.py
```

### 2. Servidor Backend FastAPI (`backend-agent`)
```bash
source .venv/bin/activate
cd backend
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### 3. Aplicación Web Frontend (`frontend-agent`)
```bash
cd frontend
npm install
npm run dev
```