"""Gestor singleton de carga e inferencia sin reentrenamiento para artefactos .joblib."""
from __future__ import annotations

import io
import json
import re
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import joblib
import numpy as np
import pandas as pd
from fastapi import HTTPException

from app.schemas.prediction import (
    AttendanceRuleInfo,
    BatchPredictResultItem,
    BatchPredictSummary,
    BatchPredictionResponse,
    PedagogicalRecommendation,
    ReferentialMetrics,
    SinglePredictionRequest,
    SinglePredictionResponse,
    normalize_antecedentes,
    normalize_condicion,
    normalize_estado_pago,
    normalize_jornada,
    normalize_medio_pago,
    normalize_modalidad,
    normalize_presion_financiera,
    normalize_turno,
    normalize_yes_no,
)

BASE_DIR = Path(__file__).resolve().parents[3]
MODELS_DIR = BASE_DIR / "models"
PROCESSED_DATA_DIR = BASE_DIR / "data" / "processed"
RAW_DATA_DIR = BASE_DIR / "data" / "raw"

MODEL_ARTIFACTS: Dict[str, Dict[str, str]] = {
    "xgboost": {
        "filename": "modelo_xgboost.joblib",
        "name": "XGBoost",
        "description": "Gradient Boosting optimizado para datos tabulares con alta sensibilidad en detección de riesgo académico temprano.",
    },
    "decision_tree": {
        "filename": "modelo_arbol_decision.joblib",
        "name": "Árbol de Decisión",
        "description": "Modelo jerárquico interpretable basado en particiones de reglas académicas, asistencia y seguimiento.",
    },
    "random_forest": {
        "filename": "modelo_random_forest.joblib",
        "name": "Random Forest",
        "description": "Ensamble bagging de múltiples árboles de decisión con reducción de varianza y estabilidad multiclase.",
    },
}

DEFAULT_NUM_COLS: List[str] = [
    "edad",
    "semestre",
    "prom_evaluaciones",
    "nota_entregables",
    "nota_empresa",
    "nota_actitudes",
    "nota_participacion",
    "examen_final_efectivo",
    "sesiones_programadas",
    "porcentaje_asistencia",
    "inasistencias_injustificadas",
    "inasistencias_justificadas",
    "tardanzas",
    "monto_total_ciclo",
    "porcentaje_descuento",
    "monto_cuota_programada",
    "monto_pagado",
    "dias_retraso",
]

DEFAULT_CAT_COLS: List[str] = [
    "condicion_alumno",
    "modalidad_formacion",
    "turno",
    "antecedentes_academicos",
    "trabaja_actualmente",
    "tipo_jornada_laboral",
    "cambio_turno_o_grupo",
    "tiene_descuento",
    "estado_pago",
    "matricula_pagada",
    "medio_pago",
    "presion_financiera_cuota",
]

DEFAULT_NUMERIC_VALUES: Dict[str, float] = {
    "edad": 20.0,
    "semestre": 3.0,
    "prom_evaluaciones": 13.5,
    "nota_entregables": 13.5,
    "nota_empresa": 14.0,
    "nota_actitudes": 15.0,
    "nota_participacion": 14.5,
    "nota_examen_final": 13.0,
    "examen_final_efectivo": 13.0,
    "sesiones_programadas": 20.0,
    "porcentaje_asistencia": 85.0,
    "inasistencias_injustificadas": 1.0,
    "inasistencias_justificadas": 1.0,
    "tardanzas": 1.0,
    "monto_total_ciclo": 2400.0,
    "porcentaje_descuento": 0.0,
    "monto_cuota_programada": 400.0,
    "monto_pagado": 400.0,
    "dias_retraso": 0.0,
}

DEFAULT_CATEGORICAL_VALUES: Dict[str, str] = {
    "condicion_alumno": "Regular",
    "modalidad_formacion": "Dual",
    "turno": "Mañana",
    "antecedentes_academicos": "Sin_observaciones",
    "trabaja_actualmente": "No",
    "tipo_jornada_laboral": "No_aplica",
    "cambio_turno_o_grupo": "No",
    "tiene_descuento": "No",
    "estado_pago": "Al_dia",
    "matricula_pagada": "Si",
    "medio_pago": "Banca_Movil",
    "presion_financiera_cuota": "Baja",
}

DEFAULT_INV_LABEL_MAP: Dict[int, str] = {0: "Bajo", 1: "Medio", 2: "Alto"}


class ModelService:
    """Gestor singleton de artefactos .joblib y métricas."""

    def __init__(self) -> None:
        self._bundles: Dict[str, Dict[str, Any]] = {}
        self._file_mtimes: Dict[str, float] = {}
        self._metrics_summary: Dict[str, Any] = {}
        self._metrics_mtime: float = 0.0

    def load_all(self) -> List[str]:
        """Carga o recarga en memoria los artefactos .joblib y metrics_summary.json si cambiaron en disco."""
        for model_key, meta in MODEL_ARTIFACTS.items():
            path = MODELS_DIR / meta["filename"]
            if path.exists():
                mtime = path.stat().st_mtime
                if model_key not in self._bundles or self._file_mtimes.get(model_key) != mtime:
                    loaded = joblib.load(path)
                    if isinstance(loaded, dict):
                        bundle = loaded
                    else:
                        bundle = {
                            "pipeline": loaded,
                            "model_name": meta["name"],
                            "num_cols": DEFAULT_NUM_COLS,
                            "cat_cols": DEFAULT_CAT_COLS,
                            "inv_label_map": DEFAULT_INV_LABEL_MAP,
                        }
                    self._bundles[model_key] = bundle
                    self._file_mtimes[model_key] = mtime

        metrics_path = MODELS_DIR / "metrics_summary.json"
        if metrics_path.exists():
            mtime = metrics_path.stat().st_mtime
            if not self._metrics_summary or self._metrics_mtime != mtime:
                with open(metrics_path, "r", encoding="utf-8") as f:
                    self._metrics_summary = json.load(f)
                self._metrics_mtime = mtime

        return list(self._bundles.keys())

    def get_loaded_model_keys(self) -> List[str]:
        self.load_all()
        ordered = [k for k in ("xgboost", "decision_tree", "random_forest") if k in self._bundles]
        return ordered

    def get_bundle(self, model_key: str) -> Dict[str, Any]:
        self.load_all()
        if model_key not in MODEL_ARTIFACTS:
            raise HTTPException(
                status_code=400,
                detail=f"Modelo '{model_key}' no soportado. Opciones válidas: {list(MODEL_ARTIFACTS.keys())}",
            )
        if model_key not in self._bundles:
            raise HTTPException(
                status_code=503,
                detail=(
                    f"El artefacto '{MODEL_ARTIFACTS[model_key]['filename']}' aún no se encuentra disponible en 'models/'. "
                    "Ejecute el entrenamiento previo para generar los artefactos .joblib."
                ),
            )
        return self._bundles[model_key]

    def get_models_metadata(self) -> Dict[str, Any]:
        """Devuelve metrics_summary.json enriquecido con models_list ordenada y dataset_info."""
        self.load_all()
        raw_summary = dict(self._metrics_summary) if self._metrics_summary else {}

        models_dict = raw_summary.get("models", {})
        models_list: List[Dict[str, Any]] = []

        for key in ("xgboost", "decision_tree", "random_forest"):
            meta = MODEL_ARTIFACTS[key]
            m_info = dict(models_dict.get(key, {}))
            if not m_info and key in self._bundles:
                b_metrics = self._bundles[key].get("metrics", {})
                if isinstance(b_metrics, dict):
                    m_info = dict(b_metrics)

            entry = {
                "model_key": key,
                "model_name": m_info.get("model_name", meta["name"]),
                "description": m_info.get("description", meta["description"]),
                "artifact": meta["filename"],
                "loaded": key in self._bundles,
                "accuracy": round(float(m_info.get("accuracy", 0.0)), 4),
                "precision_macro": round(float(m_info.get("precision_macro", 0.0)), 4),
                "recall_macro": round(float(m_info.get("recall_macro", 0.0)), 4),
                "recall_bajo": round(float(m_info.get("recall_bajo", 0.0)), 4),
                "f1_macro": round(float(m_info.get("f1_macro", 0.0)), 4),
                "f1_bajo": round(float(m_info.get("f1_bajo", 0.0)), 4),
                "confusion_matrix": m_info.get("confusion_matrix", [[0, 0, 0], [0, 0, 0], [0, 0, 0]]),
                "class_metrics": m_info.get("class_metrics", {}),
                "feature_importances": m_info.get("feature_importances", []),
            }
            models_list.append(entry)

        dataset_info = raw_summary.get(
            "dataset_info",
            {
                "total_records": 0,
                "train_records": 0,
                "test_records": 0,
                "num_features": len(DEFAULT_NUM_COLS) + len(DEFAULT_CAT_COLS),
                "numeric_features": DEFAULT_NUM_COLS,
                "categorical_features": DEFAULT_CAT_COLS,
                "target_classes": ["Bajo", "Medio", "Alto"],
                "attendance_threshold": 80.0,
                "note": "Datos académicos simulados bajo metodología CRISP-DM y reglas institucionales SENATI (escala vigesimal 0-20).",
            },
        )

        response = {
            **raw_summary,
            "models_list": models_list,
            "dataset_info": dataset_info,
            "available_models": self.get_loaded_model_keys(),
        }
        return response

    @staticmethod
    def _resolve_columns_and_label_map(bundle: Dict[str, Any]) -> Tuple[Any, List[str], List[str], Dict[int, str]]:
        pipeline = bundle.get("pipeline") or bundle.get("model")
        num_cols = list(bundle.get("num_cols") or bundle.get("numeric_features") or DEFAULT_NUM_COLS)
        cat_cols = list(bundle.get("cat_cols") or bundle.get("categorical_features") or DEFAULT_CAT_COLS)

        raw_inv = bundle.get("inv_label_map")
        inv_label_map: Dict[int, str] = {}
        if isinstance(raw_inv, dict):
            for k, v in raw_inv.items():
                try:
                    inv_label_map[int(k)] = str(v)
                except (ValueError, TypeError):
                    pass
        if not inv_label_map:
            raw_label_map = bundle.get("label_map")
            if isinstance(raw_label_map, dict):
                for k, v in raw_label_map.items():
                    try:
                        inv_label_map[int(v)] = str(k)
                    except (ValueError, TypeError):
                        pass
        if not inv_label_map:
            inv_label_map = dict(DEFAULT_INV_LABEL_MAP)

        return pipeline, num_cols, cat_cols, inv_label_map

    @staticmethod
    def _decode_prediction(raw_pred: Any, inv_label_map: Dict[int, str]) -> str:
        if isinstance(raw_pred, str) and raw_pred in ("Bajo", "Medio", "Alto"):
            return raw_pred
        try:
            idx = int(raw_pred)
            return inv_label_map.get(idx, "Medio")
        except (ValueError, TypeError):
            return str(raw_pred)

    @staticmethod
    def _build_probabilities_dict(
        proba_row: np.ndarray,
        pipeline: Any,
        inv_label_map: Dict[int, str],
    ) -> Dict[str, float]:
        classes = getattr(pipeline, "classes_", None)
        probs: Dict[str, float] = {"Bajo": 0.0, "Medio": 0.0, "Alto": 0.0}
        if classes is not None and len(classes) == len(proba_row):
            for cls_val, p in zip(classes, proba_row):
                label = ModelService._decode_prediction(cls_val, inv_label_map)
                if label in probs:
                    probs[label] = round(float(p), 4)
        else:
            for idx, p in enumerate(proba_row):
                label = inv_label_map.get(idx, f"Clase_{idx}")
                if label in probs:
                    probs[label] = round(float(p), 4)
        return probs

    @staticmethod
    def _identify_risk_factors(
        req: SinglePredictionRequest,
        enabled_for_final_exam: bool,
        examen_final_efectivo: float,
    ) -> List[str]:
        factors: List[str] = []
        if not enabled_for_final_exam:
            factors.append(
                f"Inhabilitación de examen final por asistencia insuficiente ({req.porcentaje_asistencia:.1f}% <= 80.0%); examen final efectivo = 0.0."
            )
        elif req.porcentaje_asistencia < 85.0:
            factors.append(
                f"Asistencia en zona límite ({req.porcentaje_asistencia:.1f}%), cercana al umbral crítico del 80%."
            )

        if req.nota_entregables < 11.0:
            factors.append(f"Promedio de entregables crítico ({req.nota_entregables:.1f}/20, peso 30% del curso).")
        elif req.nota_entregables < 13.0:
            factors.append(f"Promedio de entregables por reforzar ({req.nota_entregables:.1f}/20, peso 30% del curso).")

        if req.nota_empresa < 11.0:
            factors.append(f"Desempeño bajo en formación práctica en empresa ({req.nota_empresa:.1f}/20, peso 20%).")

        if req.prom_evaluaciones < 11.0:
            factors.append(f"Promedio de evaluaciones continuas bajo ({req.prom_evaluaciones:.1f}/20).")

        if enabled_for_final_exam and examen_final_efectivo < 11.0:
            factors.append(f"Nota de examen final baja ({examen_final_efectivo:.1f}/20, peso 30% del curso).")

        if req.inasistencias_injustificadas >= 3:
            factors.append(f"Acumulación de {req.inasistencias_injustificadas} inasistencias injustificadas.")

        if req.condicion_alumno == "Repitente":
            factors.append("Estudiante en condición de Repitente en el periodo actual.")

        if req.antecedentes_academicos in ("Curso_desaprobado_previo", "Historial_irregular", "Reingreso"):
            factors.append(f"Antecedente académico relevante: {req.antecedentes_academicos.replace('_', ' ')}.")

        if req.trabaja_actualmente == "Si" and req.tipo_jornada_laboral in ("Full_time", "Rotativo"):
            factors.append(f"Carga laboral exigente ({req.tipo_jornada_laboral.replace('_', ' ')}) simultánea a los estudios.")

        if req.estado_pago in ("Atraso_critico", "Pendiente") or req.dias_retraso >= 15:
            factors.append(
                f"Tensión financiera registrada (estado: {req.estado_pago.replace('_', ' ')}, {int(req.dias_retraso)} días de retraso)."
            )

        if not factors:
            factors.append("Sin factores de alerta crítica detectados; indicadores académicos y de asistencia saludables.")
        return factors

    @staticmethod
    def _build_pedagogical_recommendation(
        predicted_class: str,
        enabled_for_final_exam: bool,
        req: SinglePredictionRequest,
    ) -> PedagogicalRecommendation:
        if predicted_class == "Bajo":
            actions = [
                "Activar tutoría académica prioritaria con el instructor del curso para nivelación en entregables prácticos (30%) y formación en empresa (20%).",
            ]
            if not enabled_for_final_exam:
                actions.insert(
                    0,
                    "Intervención inmediata de Bienestar Estudiantil por asistencia <= 80% (inhabilitación de examen final según reglamento SENATI).",
                )
            else:
                actions.append(
                    "Establecer compromiso de asistencia continua para evitar caer por debajo del umbral habilitante del 80%."
                )
            if req.estado_pago in ("Atraso_critico", "Pendiente") or req.presion_financiera_cuota == "Alta":
                actions.append(
                    "Derivar a orientación socioeconómica para evaluar reprogramación de cuotas o apoyo financiero."
                )
            else:
                actions.append(
                    "Programar seguimiento semanal de avances de taller/laboratorio durante las próximas 3 sesiones."
                )
            return PedagogicalRecommendation(
                priority="Alta",
                title="Alerta Temprana: Intervención Pedagógica y Tutoría Prioritaria",
                summary=(
                    "El modelo estima alto riesgo de rendimiento Bajo en el curso. Se recomienda acompañamiento "
                    "preventivo inmediato enfocado en recuperación de entregables y control de asistencia."
                ),
                actions=actions,
            )

        if predicted_class == "Medio":
            actions = [
                "Reforzar la calidad de los entregables técnicos (30%) mediante retroalimentación guiada antes del cierre de unidad.",
                "Monitorear la asistencia regularmente para mantener un margen seguro sobre el 80% requerido para el examen final.",
                "Realizar repaso práctico de preparación para la evaluación final (30%) y coordinación con el monitor de empresa.",
            ]
            if not enabled_for_final_exam:
                actions.insert(
                    0,
                    "Regularizar control de asistencia: la asistencia actual (<= 80%) penaliza el examen final efectivo a 0.0.",
                )
            return PedagogicalRecommendation(
                priority="Media",
                title="Seguimiento Preventivo: Consolidación de Competencias Técnicas",
                summary=(
                    "El estudiante presenta un desempeño intermedio. Un refuerzo oportuno en entregables y "
                    "preparación de examen final permitirá asegurar la aprobación y escalar a nivel Alto."
                ),
                actions=actions,
            )

        return PedagogicalRecommendation(
            priority="Baja",
            title="Desempeño Destacado: Fortalecimiento y Aprendizaje Avanzado",
            summary=(
                "El estudiante proyecta un rendimiento Alto sostenido, con cumplimiento adecuado de asistencia "
                "habilitante y competencias prácticas."
            ),
            actions=[
                "Mantener el ritmo de asistencia (> 80%) y puntualidad en la entrega de proyectos técnicos.",
                "Promover su participación como par-monitor o líder de equipo en talleres de formación dual.",
                "Incentivar retos de innovación aplicada en su proyecto de curso o empresa patrocinadora.",
            ],
        )

    @staticmethod
    def _short_batch_recommendation(
        predicted_class: str,
        enabled_for_final_exam: bool,
        nota_entregables: float,
        estado_pago: str,
    ) -> str:
        if predicted_class == "Bajo":
            if not enabled_for_final_exam:
                return "Tutoría urgente: asistencia <= 80% inhabilita examen final (0.0). Intervenir asistencia y entregables."
            if nota_entregables < 11.0:
                return "Tutoría prioritaria: reforzar entregables prácticos (30%) y acompañamiento en taller/empresa."
            return "Alerta temprana: seguimiento personalizado en evaluaciones, examen final y asistencia."
        if predicted_class == "Medio":
            if not enabled_for_final_exam:
                return "Atención en asistencia (<= 80% anula examen final); reforzar entregables para sostener promedio."
            if estado_pago in ("Atraso_critico", "Pendiente"):
                return "Reforzar entregables prácticos y brindar orientación preventiva por atraso en cuotas."
            return "Reforzar entregables prácticos y seguimiento de evaluación final."
        return "Mantener desempeño destacado, continuidad de asistencia (> 80%) y liderazgo en taller dual."

    def predict_single(self, req: SinglePredictionRequest) -> SinglePredictionResponse:
        bundle = self.get_bundle(req.model_key)
        pipeline, num_cols, cat_cols, inv_label_map = self._resolve_columns_and_label_map(bundle)
        model_name = bundle.get("model_name") or MODEL_ARTIFACTS[req.model_key]["name"]

        # Regla habilitante SENATI: porcentaje_asistencia > 80.0
        enabled_for_final_exam = bool(req.porcentaje_asistencia > 80.0)
        examen_final_efectivo = float(req.nota_examen_final) if enabled_for_final_exam else 0.0

        if enabled_for_final_exam:
            rule_message = (
                f"Asistencia habilitante ({req.porcentaje_asistencia:.1f}% > 80%). "
                f"El estudiante rinde examen final y se computa su nota ({examen_final_efectivo:.2f})."
            )
        else:
            rule_message = (
                "Asistencia insuficiente (<= 80%). Por reglamento SENATI, el estudiante no habilita "
                "examen final y se computa como 0.0."
            )

        feature_dict: Dict[str, Any] = {
            "edad": float(req.edad),
            "semestre": int(req.semestre),
            "prom_evaluaciones": float(req.prom_evaluaciones),
            "nota_entregables": float(req.nota_entregables),
            "nota_empresa": float(req.nota_empresa),
            "nota_actitudes": float(req.nota_actitudes),
            "nota_participacion": float(req.nota_participacion),
            "nota_examen_final": float(req.nota_examen_final),
            "examen_final_efectivo": float(examen_final_efectivo),
            "sesiones_programadas": int(req.sesiones_programadas),
            "porcentaje_asistencia": float(req.porcentaje_asistencia),
            "inasistencias_injustificadas": int(req.inasistencias_injustificadas),
            "inasistencias_justificadas": int(req.inasistencias_justificadas),
            "tardanzas": int(req.tardanzas),
            "monto_total_ciclo": float(req.monto_total_ciclo),
            "porcentaje_descuento": float(req.porcentaje_descuento),
            "monto_cuota_programada": float(req.monto_cuota_programada),
            "monto_pagado": float(req.monto_pagado),
            "dias_retraso": float(req.dias_retraso),
            "condicion_alumno": req.condicion_alumno,
            "modalidad_formacion": req.modalidad_formacion,
            "turno": req.turno,
            "antecedentes_academicos": req.antecedentes_academicos,
            "trabaja_actualmente": req.trabaja_actualmente,
            "tipo_jornada_laboral": req.tipo_jornada_laboral,
            "cambio_turno_o_grupo": req.cambio_turno_o_grupo,
            "tiene_descuento": req.tiene_descuento,
            "estado_pago": req.estado_pago,
            "matricula_pagada": req.matricula_pagada,
            "medio_pago": req.medio_pago,
            "presion_financiera_cuota": req.presion_financiera_cuota,
        }

        expected_cols = num_cols + cat_cols
        row_ordered = {col: feature_dict.get(col, DEFAULT_NUMERIC_VALUES.get(col, DEFAULT_CATEGORICAL_VALUES.get(col))) for col in expected_cols}
        df_input = pd.DataFrame([row_ordered], columns=expected_cols)

        raw_pred = pipeline.predict(df_input)[0]
        predicted_class = self._decode_prediction(raw_pred, inv_label_map)

        proba_matrix = pipeline.predict_proba(df_input)
        probabilities = self._build_probabilities_dict(proba_matrix[0], pipeline, inv_label_map)
        confidence = round(float(max(probabilities.values())), 4) if probabilities else 0.0

        # Cálculo referencial informativo (nunca usado en X para evitar data leakage)
        nota_referencial = round(
            0.10 * req.prom_evaluaciones
            + 0.30 * req.nota_entregables
            + 0.20 * req.nota_empresa
            + 0.05 * req.nota_actitudes
            + 0.05 * req.nota_participacion
            + 0.30 * examen_final_efectivo,
            2,
        )

        risk_factors = self._identify_risk_factors(req, enabled_for_final_exam, examen_final_efectivo)
        pedagogical_rec = self._build_pedagogical_recommendation(predicted_class, enabled_for_final_exam, req)

        return SinglePredictionResponse(
            model_key=req.model_key,
            model_name=model_name,
            predicted_class=predicted_class,  # type: ignore[arg-type]
            probabilities=probabilities,
            confidence=confidence,
            attendance_rule=AttendanceRuleInfo(
                porcentaje_asistencia=round(float(req.porcentaje_asistencia), 2),
                threshold=80.0,
                enabled_for_final_exam=enabled_for_final_exam,
                nota_examen_final_original=round(float(req.nota_examen_final), 2),
                examen_final_efectivo=round(float(examen_final_efectivo), 2),
                rule_message=rule_message,
            ),
            referential_metrics=ReferentialMetrics(
                nota_referencial_curso=nota_referencial,
                ponderacion_detalle="Evaluaciones 10% + Entregables 30% + Empresa 20% + Actitudes 5% + Participación 5% + Examen Final Efectivo 30%",
                note="Cálculo referencial informativo (excluido de X para garantizar cero data leakage).",
            ),
            risk_factors=risk_factors,
            pedagogical_recommendation=pedagogical_rec,
        )

    @staticmethod
    def _clean_numeric_series(
        series: pd.Series,
        default_val: float,
        min_val: Optional[float] = None,
        max_val: Optional[float] = None,
    ) -> pd.Series:
        cleaned = (
            series.astype(str)
            .str.replace("S/", "", regex=False)
            .str.replace("s/", "", regex=False)
            .str.replace("%", "", regex=False)
            .str.replace(",", ".", regex=False)
            .str.strip()
        )
        num = pd.to_numeric(cleaned, errors="coerce").fillna(default_val)
        if min_val is not None or max_val is not None:
            num = num.clip(lower=min_val, upper=max_val)
        return num

    def _prepare_batch_dataframe(self, df_raw: pd.DataFrame) -> pd.DataFrame:
        if df_raw.empty:
            raise HTTPException(status_code=400, detail="El archivo CSV proporcionado no contiene filas.")

        df = df_raw.copy()
        df.columns = [str(c).strip() for c in df.columns]

        # Identificadores informativos
        n_rows = len(df)
        if "id_estudiante" in df.columns:
            df["id_estudiante"] = df["id_estudiante"].fillna("").astype(str).str.strip()
            df["id_estudiante"] = [
                val if val and val.lower() != "nan" else f"EST_{i + 1:05d}"
                for i, val in enumerate(df["id_estudiante"])
            ]
        else:
            df["id_estudiante"] = [f"EST_{i + 1:05d}" for i in range(n_rows)]

        for id_col, default_str in [
            ("periodo", "2026-2"),
            ("codigo_curso", "TI-303"),
            ("nombre_curso", "Curso Técnico SENATI"),
        ]:
            if id_col in df.columns:
                s = df[id_col].fillna(default_str).astype(str).str.strip()
                df[id_col] = s.replace({"": default_str, "nan": default_str, "None": default_str})
            else:
                df[id_col] = default_str

        # Limpieza numérica vectorizada con rangos SENATI
        numeric_bounds: Dict[str, Tuple[float, Optional[float], Optional[float]]] = {
            "edad": (DEFAULT_NUMERIC_VALUES["edad"], 15.0, 70.0),
            "semestre": (DEFAULT_NUMERIC_VALUES["semestre"], 1.0, 6.0),
            "prom_evaluaciones": (DEFAULT_NUMERIC_VALUES["prom_evaluaciones"], 0.0, 20.0),
            "nota_entregables": (DEFAULT_NUMERIC_VALUES["nota_entregables"], 0.0, 20.0),
            "nota_empresa": (DEFAULT_NUMERIC_VALUES["nota_empresa"], 0.0, 20.0),
            "nota_actitudes": (DEFAULT_NUMERIC_VALUES["nota_actitudes"], 0.0, 20.0),
            "nota_participacion": (DEFAULT_NUMERIC_VALUES["nota_participacion"], 0.0, 20.0),
            "nota_examen_final": (DEFAULT_NUMERIC_VALUES["nota_examen_final"], 0.0, 20.0),
            "sesiones_programadas": (DEFAULT_NUMERIC_VALUES["sesiones_programadas"], 1.0, 60.0),
            "porcentaje_asistencia": (DEFAULT_NUMERIC_VALUES["porcentaje_asistencia"], 0.0, 100.0),
            "inasistencias_injustificadas": (DEFAULT_NUMERIC_VALUES["inasistencias_injustificadas"], 0.0, 60.0),
            "inasistencias_justificadas": (DEFAULT_NUMERIC_VALUES["inasistencias_justificadas"], 0.0, 60.0),
            "tardanzas": (DEFAULT_NUMERIC_VALUES["tardanzas"], 0.0, 60.0),
            "monto_total_ciclo": (DEFAULT_NUMERIC_VALUES["monto_total_ciclo"], 0.0, None),
            "porcentaje_descuento": (DEFAULT_NUMERIC_VALUES["porcentaje_descuento"], 0.0, 100.0),
            "monto_cuota_programada": (DEFAULT_NUMERIC_VALUES["monto_cuota_programada"], 0.0, None),
            "monto_pagado": (DEFAULT_NUMERIC_VALUES["monto_pagado"], 0.0, None),
            "dias_retraso": (DEFAULT_NUMERIC_VALUES["dias_retraso"], 0.0, None),
        }

        if "nota_examen_final" not in df.columns and "examen_final_efectivo" in df.columns:
            df["nota_examen_final"] = df["examen_final_efectivo"]

        for col, (default_val, min_v, max_v) in numeric_bounds.items():
            if col in df.columns:
                df[col] = self._clean_numeric_series(df[col], default_val, min_v, max_v)
            else:
                df[col] = default_val

        # Regla habilitante SENATI vectorizada: porcentaje_asistencia > 80.0
        df["enabled_for_final_exam"] = df["porcentaje_asistencia"] > 80.0
        df["examen_final_efectivo"] = np.where(
            df["enabled_for_final_exam"],
            df["nota_examen_final"],
            0.0,
        )

        # Limpieza y normalización categórica
        cat_normalizers = {
            "condicion_alumno": normalize_condicion,
            "modalidad_formacion": normalize_modalidad,
            "turno": normalize_turno,
            "antecedentes_academicos": normalize_antecedentes,
            "trabaja_actualmente": normalize_yes_no,
            "tipo_jornada_laboral": normalize_jornada,
            "cambio_turno_o_grupo": normalize_yes_no,
            "tiene_descuento": normalize_yes_no,
            "estado_pago": normalize_estado_pago,
            "matricula_pagada": normalize_yes_no,
            "medio_pago": normalize_medio_pago,
            "presion_financiera_cuota": normalize_presion_financiera,
        }

        for col, norm_fn in cat_normalizers.items():
            default_cat = DEFAULT_CATEGORICAL_VALUES[col]
            if col in df.columns:
                df[col] = df[col].fillna(default_cat).astype(str).map(norm_fn)
            else:
                df[col] = default_cat

        # Coherencia laboral: si no trabaja, tipo_jornada_laboral = No_aplica
        df["tipo_jornada_laboral"] = np.where(
            df["trabaja_actualmente"] == "No",
            "No_aplica",
            np.where(df["tipo_jornada_laboral"] == "No_aplica", "Part_time", df["tipo_jornada_laboral"]),
        )

        return df

    def predict_batch_dataframe(
        self,
        df_raw: pd.DataFrame,
        model_key: str = "xgboost",
        filename: str = "lote.csv",
    ) -> BatchPredictionResponse:
        bundle = self.get_bundle(model_key)
        pipeline, num_cols, cat_cols, inv_label_map = self._resolve_columns_and_label_map(bundle)
        model_name = bundle.get("model_name") or MODEL_ARTIFACTS[model_key]["name"]

        df_clean = self._prepare_batch_dataframe(df_raw)
        expected_cols = num_cols + cat_cols

        for col in expected_cols:
            if col not in df_clean.columns:
                df_clean[col] = DEFAULT_NUMERIC_VALUES.get(col, DEFAULT_CATEGORICAL_VALUES.get(col, 0))

        df_features = df_clean[expected_cols]

        # Inferencia en bloque vectorizado (sin bucles lentos de .predict() fila por fila)
        raw_preds = pipeline.predict(df_features)
        proba_matrix = pipeline.predict_proba(df_features)

        total_records = len(df_clean)
        counts: Dict[str, int] = {"Bajo": 0, "Medio": 0, "Alto": 0}
        results: List[BatchPredictResultItem] = []

        for idx in range(total_records):
            pred_label = self._decode_prediction(raw_preds[idx], inv_label_map)
            if pred_label not in counts:
                pred_label = "Medio"
            counts[pred_label] += 1

            probs = self._build_probabilities_dict(proba_matrix[idx], pipeline, inv_label_map)
            confidence = round(float(max(probs.values())), 4) if probs else 0.0

            row = df_clean.iloc[idx]
            enabled_flag = bool(row["enabled_for_final_exam"])
            rec_text = self._short_batch_recommendation(
                predicted_class=pred_label,
                enabled_for_final_exam=enabled_flag,
                nota_entregables=float(row["nota_entregables"]),
                estado_pago=str(row["estado_pago"]),
            )

            results.append(
                BatchPredictResultItem(
                    row_index=idx + 1,
                    id_estudiante=str(row["id_estudiante"]),
                    periodo=str(row["periodo"]),
                    codigo_curso=str(row["codigo_curso"]),
                    nombre_curso=str(row["nombre_curso"]),
                    condicion_alumno=str(row["condicion_alumno"]),
                    modalidad_formacion=str(row["modalidad_formacion"]),
                    porcentaje_asistencia=round(float(row["porcentaje_asistencia"]), 2),
                    nota_examen_final=round(float(row["nota_examen_final"]), 2),
                    examen_final_efectivo=round(float(row["examen_final_efectivo"]), 2),
                    enabled_for_final_exam=enabled_flag,
                    estado_pago=str(row["estado_pago"]),
                    predicted_class=pred_label,  # type: ignore[arg-type]
                    probabilities=probs,
                    confidence=confidence,
                    recommendation=rec_text,
                )
            )

        percentages = {
            k: round((v / total_records) * 100.0, 2) if total_records > 0 else 0.0
            for k, v in counts.items()
        }
        disabled_count = int((~df_clean["enabled_for_final_exam"]).sum())
        disabled_pct = round((disabled_count / total_records) * 100.0, 2) if total_records > 0 else 0.0
        avg_attendance = round(float(df_clean["porcentaje_asistencia"].mean()), 2) if total_records > 0 else 0.0

        summary = BatchPredictSummary(
            counts=counts,
            percentages=percentages,
            disabled_final_exam_count=disabled_count,
            disabled_final_exam_pct=disabled_pct,
            avg_attendance=avg_attendance,
            high_risk_count=counts["Bajo"],
        )

        return BatchPredictionResponse(
            model_key=model_key,
            model_name=model_name,
            filename=filename,
            total_records=total_records,
            summary=summary,
            results=results,
        )

    def predict_batch_csv_bytes(
        self,
        content: bytes,
        model_key: str = "xgboost",
        filename: str = "lote.csv",
    ) -> BatchPredictionResponse:
        try:
            text = content.decode("utf-8-sig", errors="replace")
            df_raw = pd.read_csv(io.StringIO(text), sep=None, engine="python")
        except Exception as exc:
            raise HTTPException(
                status_code=400,
                detail=f"No se pudo leer el archivo CSV '{filename}': {exc}",
            ) from exc

        return self.predict_batch_dataframe(df_raw, model_key=model_key, filename=filename)

    def get_sample_dataframe(self, n_rows: int = 50) -> Tuple[pd.DataFrame, Path]:
        """Obtiene el dataframe de muestra desde data/processed/muestra_lote_senati.csv o genera uno limpio."""
        sample_path = PROCESSED_DATA_DIR / "muestra_lote_senati.csv"
        if sample_path.exists():
            df = pd.read_csv(sample_path)
            return df, sample_path

        consolidated_path = PROCESSED_DATA_DIR / "dataset_consolidado_senati.csv"
        if consolidated_path.exists():
            df = pd.read_csv(consolidated_path).head(n_rows)
            return df, consolidated_path

        # Fallback: genera 50 registros limpios combinando una muestra rápida o sintética sin tocar disco de otros agentes
        rng = np.random.default_rng(42)
        records: List[Dict[str, Any]] = []
        cursos = [
            ("TI-303", "Desarrollo Web Backend"),
            ("IA-610", "Formación Práctica en Empresa V"),
            ("TI-205", "Base de Datos Relacionales"),
            ("EG-102", "Física y Química"),
            ("IA-609", "Proyecto de Innovación Final"),
        ]
        for i in range(n_rows):
            cod, nom = cursos[i % len(cursos)]
            asistencia = round(float(rng.uniform(68.0, 98.0)), 1)
            nota_final = round(float(rng.uniform(8.0, 18.5)), 1)
            trabaja = "Si" if i % 3 == 0 else "No"
            jornada = "Part_time" if trabaja == "Si" else "No_aplica"
            records.append(
                {
                    "id_estudiante": f"EST_{i + 401:05d}",
                    "periodo": "2026-2",
                    "codigo_curso": cod,
                    "nombre_curso": nom,
                    "edad": int(rng.integers(18, 28)),
                    "semestre": int((i % 6) + 1),
                    "prom_evaluaciones": round(float(rng.uniform(9.0, 18.0)), 1),
                    "nota_entregables": round(float(rng.uniform(8.5, 18.5)), 1),
                    "nota_empresa": round(float(rng.uniform(10.0, 19.0)), 1),
                    "nota_actitudes": round(float(rng.uniform(12.0, 19.0)), 1),
                    "nota_participacion": round(float(rng.uniform(11.0, 19.0)), 1),
                    "nota_examen_final": nota_final,
                    "examen_final_efectivo": nota_final if asistencia > 80.0 else 0.0,
                    "sesiones_programadas": 20,
                    "porcentaje_asistencia": asistencia,
                    "inasistencias_injustificadas": int(0 if asistencia > 90 else rng.integers(1, 5)),
                    "inasistencias_justificadas": int(rng.integers(0, 3)),
                    "tardanzas": int(rng.integers(0, 4)),
                    "monto_total_ciclo": 2400.0,
                    "porcentaje_descuento": 0.0,
                    "monto_cuota_programada": 400.0,
                    "monto_pagado": 400.0,
                    "dias_retraso": int(0 if i % 4 != 0 else rng.integers(5, 25)),
                    "condicion_alumno": ["Regular", "Patrocinado", "Becado", "Repitente"][i % 4],
                    "modalidad_formacion": "Dual" if i % 5 != 0 else "Presencial / Taller",
                    "turno": "Mañana" if i % 2 == 0 else "Tarde",
                    "antecedentes_academicos": "Sin_observaciones" if i % 4 != 3 else "Curso_desaprobado_previo",
                    "trabaja_actualmente": trabaja,
                    "tipo_jornada_laboral": jornada,
                    "cambio_turno_o_grupo": "No",
                    "tiene_descuento": "No",
                    "estado_pago": "Al_dia" if i % 4 != 0 else "Atraso_leve",
                    "matricula_pagada": "Si",
                    "medio_pago": "Banca_Movil",
                    "presion_financiera_cuota": "Baja" if i % 4 != 0 else "Media",
                }
            )
        return pd.DataFrame(records), sample_path


model_service = ModelService()
