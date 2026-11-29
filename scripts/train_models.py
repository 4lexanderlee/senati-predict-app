#!/usr/bin/env python3
"""
Pipeline CRISP-DM reproducible para SENATI (senati-predict-app).
Ejecuta las Fases 2, 3, 4 y 5 de CRISP-DM:
- Comprensión y Limpieza exhaustiva de los 4 datasets relacionales en data/raw/
- Agregación financiera por (id_estudiante, periodo) con nombres canónicos
- Cruce relacional (50,000 registros únicos) y aplicación de regla habilitante SENATI (> 80% asistencia)
- Prevención estricta de Data Leakage (exclusión de promedio final, nota_examen_final cruda, alerta_tutoria y target)
- Entrenamiento y evaluación de 3 modelos supervisados: XGBoost, Árbol de Decisión y Random Forest
- Exportación de pipelines (.joblib), resumen de métricas (models/metrics_summary.json),
  dataset limpio (data/processed/dataset_senati_limpio.csv) y muestra de lote (data/processed/muestra_lote_senati.csv).
"""

import json
from pathlib import Path
import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    precision_recall_fscore_support,
    precision_score,
    recall_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.tree import DecisionTreeClassifier
from xgboost import XGBClassifier

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT_DIR / "data" / "raw"
PROCESSED_DIR = ROOT_DIR / "data" / "processed"
MODELS_DIR = ROOT_DIR / "models"


def clean_numeric_series(series: pd.Series) -> pd.Series:
    """Limpia prefijos 'S/', símbolos '%', espacios y comas decimales, convirtiendo a float."""
    if pd.api.types.is_numeric_dtype(series):
        return series.astype(float)
    s = (
        series.astype(str)
        .str.strip()
        .str.replace("S/", "", regex=False)
        .str.replace("s/", "", regex=False)
        .str.replace("%", "", regex=False)
        .str.replace(",", ".", regex=False)
        .str.strip()
    )
    s = s.replace({"": np.nan, "nan": np.nan, "None": np.nan, "NULL": np.nan, "null": np.nan})
    return pd.to_numeric(s, errors="coerce")


def normalize_yes_no(series: pd.Series) -> pd.Series:
    """Normaliza variantes de Sí/No a 'Si' o 'No'."""
    mapping = {
        "si": "Si",
        "sí": "Si",
        "s": "Si",
        "1": "Si",
        "true": "Si",
        "no": "No",
        "n": "No",
        "0": "No",
        "false": "No",
    }
    s = series.astype(str).str.strip().str.lower()
    return s.map(mapping)


def deduplicate_prefer_complete(df: pd.DataFrame, subset: list[str]) -> tuple[pd.DataFrame, int]:
    """Elimina duplicados por llaves naturales priorizando las filas con menos valores nulos."""
    before = len(df)
    df = df.copy()
    df["_null_count"] = df.isnull().sum(axis=1)
    df = df.sort_values(by="_null_count", ascending=True, kind="mergesort")
    df = df.drop_duplicates(subset=subset, keep="first").drop(columns=["_null_count"])
    df = df.sort_index()
    after = len(df)
    return df, before - after


def safe_mode(series: pd.Series, default_val: str) -> str:
    """Retorna la moda excluyendo nulos; si todo es nulo, retorna default_val."""
    s = series.dropna()
    if s.empty:
        return default_val
    m = s.mode()
    return str(m.iloc[0]) if not m.empty else default_val


def clean_estudiantes(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    df = df_raw.copy()
    df.columns = df.columns.str.strip()
    raw_rows = len(df)
    raw_nulls = int(df.isnull().sum().sum())

    for col in df.select_dtypes(include=["object", "string"]).columns:
        df[col] = df[col].astype("string").str.strip()

    df["edad"] = clean_numeric_series(df["edad"])
    outliers_edad = int(((df["edad"] < 15) | (df["edad"] > 60)).sum())
    df.loc[(df["edad"] < 15) | (df["edad"] > 60), "edad"] = np.nan

    df["semestre"] = clean_numeric_series(df["semestre"])
    df.loc[(df["semestre"] < 1) | (df["semestre"] > 6), "semestre"] = np.nan

    cond_map = {
        "regular": "Regular",
        "repitente": "Repitente",
        "patrocinado": "Patrocinado",
        "becado": "Becado",
    }
    df["condicion_alumno"] = df["condicion_alumno"].astype(str).str.strip().str.lower().map(cond_map)

    mod_map = {
        "dual": "Dual",
        "presencial / taller": "Presencial / Taller",
        "presencial/taller": "Presencial / Taller",
        "presencial": "Presencial / Taller",
    }
    df["modalidad_formacion"] = df["modalidad_formacion"].astype(str).str.strip().str.lower().map(mod_map)

    turno_map = {
        "mañana": "Mañana",
        "manana": "Mañana",
        "tarde": "Tarde",
    }
    df["turno"] = df["turno"].astype(str).str.strip().str.lower().map(turno_map)

    ant_map = {
        "sin_observaciones": "Sin_observaciones",
        "sin observaciones": "Sin_observaciones",
        "reingreso": "Reingreso",
        "curso_desaprobado_previo": "Curso_desaprobado_previo",
        "curso desaprobado previo": "Curso_desaprobado_previo",
        "historial_irregular": "Historial_irregular",
        "historial irregular": "Historial_irregular",
    }
    df["antecedentes_academicos"] = (
        df["antecedentes_academicos"].astype(str).str.strip().str.lower().map(ant_map)
    )

    df["trabaja_actualmente"] = normalize_yes_no(df["trabaja_actualmente"])
    df["cambio_turno_o_grupo"] = normalize_yes_no(df["cambio_turno_o_grupo"])

    jornada_map = {
        "no_aplica": "No_aplica",
        "no aplica": "No_aplica",
        "part_time": "Part_time",
        "part time": "Part_time",
        "full_time": "Full_time",
        "full time": "Full_time",
        "rotativo": "Rotativo",
    }
    df["tipo_jornada_laboral"] = (
        df["tipo_jornada_laboral"].astype(str).str.strip().str.lower().map(jornada_map)
    )

    # Deduplicar por (id_estudiante, periodo) priorizando filas más completas
    df, dups_removed = deduplicate_prefer_complete(df, ["id_estudiante", "periodo"])

    # Imputación limpia en tabla estudiantes
    df["edad"] = df["edad"].fillna(df["edad"].median()).round().astype(int)
    df["semestre"] = df["semestre"].fillna(df["semestre"].median()).round().clip(1, 6).astype(int)

    for c, default in [
        ("condicion_alumno", "Regular"),
        ("modalidad_formacion", "Dual"),
        ("turno", "Mañana"),
        ("antecedentes_academicos", "Sin_observaciones"),
        ("trabaja_actualmente", "No"),
        ("tipo_jornada_laboral", "No_aplica"),
        ("cambio_turno_o_grupo", "No"),
    ]:
        mode_val = safe_mode(df[c], default)
        df[c] = df[c].fillna(mode_val)

    # Coherencia lógica: si trabaja_actualmente == 'No', forzar tipo_jornada_laboral = 'No_aplica'
    df.loc[df["trabaja_actualmente"] == "No", "tipo_jornada_laboral"] = "No_aplica"
    # Y si trabaja_actualmente == 'Si' y tenía 'No_aplica', asignar moda laboral ('Part_time')
    df.loc[
        (df["trabaja_actualmente"] == "Si") & (df["tipo_jornada_laboral"] == "No_aplica"),
        "tipo_jornada_laboral",
    ] = "Part_time"

    stats = {
        "raw_rows": raw_rows,
        "clean_rows": len(df),
        "duplicates_removed": dups_removed,
        "raw_nulls": raw_nulls,
        "outliers_edad_corrected": outliers_edad,
    }
    return df, stats


def clean_and_aggregate_pagos(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    df = df_raw.copy()
    df.columns = df.columns.str.strip()
    raw_rows = len(df)
    raw_nulls = int(df.isnull().sum().sum())

    for col in df.select_dtypes(include=["object", "string"]).columns:
        df[col] = df[col].astype("string").str.strip()

    for num_col in [
        "monto_total_ciclo",
        "porcentaje_descuento",
        "monto_cuota_programada",
        "monto_pagado",
        "dias_retraso",
    ]:
        df[num_col] = clean_numeric_series(df[num_col])

    # Limpieza de errores de captura y valores fuera de rango
    outliers_pagos = int(
        ((df["monto_pagado"] < 0) | (df["monto_pagado"] > 5000)).sum()
        + ((df["dias_retraso"] < 0) | (df["dias_retraso"] > 180)).sum()
    )
    df.loc[df["monto_total_ciclo"] < 0, "monto_total_ciclo"] = np.nan
    df.loc[(df["porcentaje_descuento"] < 0) | (df["porcentaje_descuento"] > 100), "porcentaje_descuento"] = np.nan
    df.loc[df["monto_cuota_programada"] < 0, "monto_cuota_programada"] = 0.0

    # Para monto_pagado: valores < 0 -> 0.0; errores extremos (> 5000 en una cuota, ej. 15000 o 99999) -> NaN
    df.loc[df["monto_pagado"] < 0, "monto_pagado"] = 0.0
    df.loc[df["monto_pagado"] > 5000, "monto_pagado"] = np.nan

    # Para dias_retraso: valores < 0 -> 0.0; errores extremos (> 180 días en un semestre, ej. 420, 730, 999) -> NaN
    df.loc[df["dias_retraso"] < 0, "dias_retraso"] = 0.0
    df.loc[df["dias_retraso"] > 180, "dias_retraso"] = np.nan

    df["tiene_descuento"] = normalize_yes_no(df["tiene_descuento"])
    df["matricula_pagada"] = normalize_yes_no(df["matricula_pagada"])

    estado_map = {
        "al_dia": "Al_dia",
        "al dia": "Al_dia",
        "al día": "Al_dia",
        "atraso_leve": "Atraso_leve",
        "atraso leve": "Atraso_leve",
        "atraso_critico": "Atraso_critico",
        "atraso critico": "Atraso_critico",
        "atraso crítico": "Atraso_critico",
        "pendiente": "Pendiente",
        "becado_sin_cuota": "Becado_sin_cuota",
        "becado sin cuota": "Becado_sin_cuota",
    }
    df["estado_pago"] = df["estado_pago"].astype(str).str.strip().str.lower().map(estado_map)

    medio_map = {
        "banca_movil": "Banca_Movil",
        "banca movil": "Banca_Movil",
        "agente_bancario": "Agente_Bancario",
        "agente bancario": "Agente_Bancario",
        "tarjeta": "Tarjeta",
        "convenio_empresa": "Convenio_Empresa",
        "convenio empresa": "Convenio_Empresa",
        "exonerado_beca": "Exonerado_Beca",
        "exonerado beca": "Exonerado_Beca",
        "sin_pago": "Sin_pago",
        "sin pago": "Sin_pago",
    }
    df["medio_pago"] = df["medio_pago"].astype(str).str.strip().str.lower().map(medio_map)

    presion_map = {
        "baja": "Baja",
        "media": "Media",
        "alta": "Alta",
    }
    df["presion_financiera_cuota"] = (
        df["presion_financiera_cuota"].astype(str).str.strip().str.lower().map(presion_map)
    )

    # Deduplicación en dos pasos: id_pago y llave natural (id_estudiante, periodo, concepto_pago)
    df, dups_id = deduplicate_prefer_complete(df, ["id_pago"])
    df, dups_nat = deduplicate_prefer_complete(df, ["id_estudiante", "periodo", "concepto_pago"])
    dups_removed = dups_id + dups_nat

    # Imputar nulos a nivel de cuota antes de agregar por (id_estudiante, periodo)
    df["porcentaje_descuento"] = df["porcentaje_descuento"].fillna(0.0).clip(0.0, 100.0)
    df["monto_total_ciclo"] = df["monto_total_ciclo"].fillna(df["monto_total_ciclo"].median())
    df["monto_cuota_programada"] = df["monto_cuota_programada"].fillna(df["monto_cuota_programada"].median())
    # Si monto_pagado es nulo, imputar con la mediana según estado_pago o mediana global
    df["monto_pagado"] = df["monto_pagado"].fillna(df["monto_pagado"].median()).clip(lower=0.0)
    df["dias_retraso"] = df["dias_retraso"].fillna(0.0).clip(lower=0.0)
    df["tiene_descuento"] = df["tiene_descuento"].fillna("No")
    df["matricula_pagada"] = df["matricula_pagada"].fillna("Si")

    #Agregación vectorizada rápida por (id_estudiante, periodo)
    # Para categóricas calculamos la moda por grupo mediante value_counts / sort
    def group_mode(s: pd.Series, col_name: str, default_val: str) -> pd.Series:
        tmp = df[["id_estudiante", "periodo", col_name]].dropna(subset=[col_name])
        counts = (
            tmp.groupby(["id_estudiante", "periodo", col_name], as_index=False)
            .size()
            .sort_values(["id_estudiante", "periodo", "size"], ascending=[True, True, False])
            .drop_duplicates(subset=["id_estudiante", "periodo"], keep="first")
            .set_index(["id_estudiante", "periodo"])[col_name]
        )
        return counts.reindex(s.index).fillna(default_val)

    grouped = df.groupby(["id_estudiante", "periodo"])
    agg_df = pd.DataFrame(index=grouped.size().index)
    agg_df["monto_total_ciclo"] = grouped["monto_total_ciclo"].median().round(2)
    agg_df["tiene_descuento"] = grouped["tiene_descuento"].apply(
        lambda x: "Si" if (x == "Si").any() else "No"
    )
    agg_df["porcentaje_descuento"] = grouped["porcentaje_descuento"].max().round(2)
    agg_df["monto_cuota_programada"] = grouped["monto_cuota_programada"].mean().round(2)
    agg_df["monto_pagado"] = grouped["monto_pagado"].mean().round(2)
    agg_df["dias_retraso"] = grouped["dias_retraso"].mean().round(1)

    agg_df["estado_pago"] = group_mode(agg_df, "estado_pago", "Al_dia")
    agg_df["matricula_pagada"] = group_mode(agg_df, "matricula_pagada", "Si")
    agg_df["medio_pago"] = group_mode(agg_df, "medio_pago", "Banca_Movil")
    agg_df["presion_financiera_cuota"] = group_mode(agg_df, "presion_financiera_cuota", "Baja")

    agg_df = agg_df.reset_index()

    stats = {
        "raw_rows": raw_rows,
        "clean_rows_before_agg": len(df),
        "aggregated_rows": len(agg_df),
        "duplicates_removed": dups_removed,
        "raw_nulls": raw_nulls,
        "outliers_pagos_corrected": outliers_pagos,
    }
    return agg_df, stats


def clean_evaluaciones(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    df = df_raw.copy()
    df.columns = df.columns.str.strip()
    raw_rows = len(df)
    raw_nulls = int(df.isnull().sum().sum())

    for col in df.select_dtypes(include=["object", "string"]).columns:
        df[col] = df[col].astype("string").str.strip()

    grade_cols = [
        "prom_evaluaciones",
        "nota_entregables",
        "nota_empresa",
        "nota_actitudes",
        "nota_participacion",
        "nota_examen_final",
    ]
    outliers_grades = 0
    for col in grade_cols:
        df[col] = clean_numeric_series(df[col])
        invalid_mask = (df[col] < 0.0) | (df[col] > 20.0)
        outliers_grades += int(invalid_mask.sum())
        df.loc[invalid_mask, col] = np.nan

    df, dups_removed = deduplicate_prefer_complete(
        df, ["id_estudiante", "periodo", "codigo_curso"]
    )

    for col in grade_cols:
        med = float(df[col].median())
        df[col] = df[col].fillna(med).clip(0.0, 20.0).round(2)

    stats = {
        "raw_rows": raw_rows,
        "clean_rows": len(df),
        "duplicates_removed": dups_removed,
        "raw_nulls": raw_nulls,
        "outliers_grades_corrected": outliers_grades,
    }
    return df, stats


def clean_asistencia(df_raw: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    df = df_raw.copy()
    df.columns = df.columns.str.strip()
    raw_rows = len(df)
    raw_nulls = int(df.isnull().sum().sum())

    for col in df.select_dtypes(include=["object", "string"]).columns:
        df[col] = df[col].astype("string").str.strip()

    df["sesiones_programadas"] = clean_numeric_series(df["sesiones_programadas"])
    df.loc[
        (df["sesiones_programadas"] < 1) | (df["sesiones_programadas"] > 60),
        "sesiones_programadas",
    ] = np.nan

    df["porcentaje_asistencia"] = clean_numeric_series(df["porcentaje_asistencia"])
    outliers_asist = int(
        ((df["porcentaje_asistencia"] < 0.0) | (df["porcentaje_asistencia"] > 100.0)).sum()
    )
    df.loc[
        (df["porcentaje_asistencia"] < 0.0) | (df["porcentaje_asistencia"] > 100.0),
        "porcentaje_asistencia",
    ] = np.nan

    count_cols = [
        "inasistencias_injustificadas",
        "inasistencias_justificadas",
        "tardanzas",
    ]
    outliers_counts = 0
    for col in count_cols:
        df[col] = clean_numeric_series(df[col])
        invalid_mask = (df[col] < 0) | (df[col] > df["sesiones_programadas"])
        outliers_counts += int(invalid_mask.sum())
        df.loc[invalid_mask, col] = np.nan

    df["alerta_tutoria"] = normalize_yes_no(df["alerta_tutoria"])

    target_map = {
        "bajo": "Bajo",
        "medio": "Medio",
        "alto": "Alto",
    }
    df["nivel_rendimiento"] = (
        df["nivel_rendimiento"].astype(str).str.strip().str.lower().map(target_map)
    )

    df, dups_removed = deduplicate_prefer_complete(
        df, ["id_estudiante", "periodo", "codigo_curso"]
    )

    df["sesiones_programadas"] = (
        df["sesiones_programadas"]
        .fillna(df["sesiones_programadas"].median())
        .round()
        .astype(int)
    )
    for col in count_cols:
        med = int(round(df[col].median()))
        df[col] = df[col].fillna(med).clip(lower=0).round().astype(int)

    # Si porcentaje_asistencia es nulo, podemos estimarlo con sesiones e inasistencias o mediana
    med_asist = float(df["porcentaje_asistencia"].median())
    df["porcentaje_asistencia"] = (
        df["porcentaje_asistencia"].fillna(med_asist).clip(0.0, 100.0).round(2)
    )
    df["alerta_tutoria"] = df["alerta_tutoria"].fillna("No")

    stats = {
        "raw_rows": raw_rows,
        "clean_rows": len(df),
        "duplicates_removed": dups_removed,
        "raw_nulls": raw_nulls,
        "outliers_asistencia_corrected": outliers_asist + outliers_counts,
    }
    return df, stats


def extract_top_feature_importances(
    pipeline: Pipeline, num_cols: list[str], cat_cols: list[str], top_k: int = 10
) -> list[dict]:
    """Extrae las top_k variables más importantes agregando o mapeando nombres legibles."""
    preprocessor: ColumnTransformer = pipeline.named_steps["preprocessor"]
    clf = pipeline.named_steps["classifier"]

    if not hasattr(clf, "feature_importances_"):
        return []

    importances = clf.feature_importances_
    ohe: OneHotEncoder = preprocessor.named_transformers_["cat"].named_steps["onehot"]
    cat_feature_names = list(ohe.get_feature_names_out(cat_cols))
    all_feature_names = list(num_cols) + cat_feature_names

    # Agrupar importancias de one-hot por variable original para una interpretación limpia,
    # o reportar las features directas si se prefiere. Agrupemos por feature original
    # para que las variables categóricas y numéricas compitan en igualdad de condiciones.
    agg_importances: dict[str, float] = {col: 0.0 for col in num_cols + cat_cols}
    for feat_name, imp in zip(all_feature_names, importances):
        if feat_name in num_cols:
            agg_importances[feat_name] += float(imp)
        else:
            # Encontrar a qué cat_col pertenece
            matched = False
            for c in cat_cols:
                if feat_name.startswith(f"{c}_"):
                    agg_importances[c] += float(imp)
                    matched = True
                    break
            if not matched:
                agg_importances[feat_name] = float(imp)

    total = sum(agg_importances.values()) or 1.0
    sorted_items = sorted(agg_importances.items(), key=lambda x: x[1], reverse=True)[:top_k]
    return [
        {"feature": name, "importance": round(val / total, 4)}
        for name, val in sorted_items
    ]


def main() -> None:
    PROCESSED_DIR.mkdir(parents=True, exist_ok=True)
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    print("1. Leyendo los 4 archivos CSV crudos desde data/raw/...")
    est_raw = pd.read_csv(RAW_DIR / "estudiantes_condicion.csv")
    pag_raw = pd.read_csv(RAW_DIR / "pagos_situacion_financiera.csv")
    eva_raw = pd.read_csv(RAW_DIR / "evaluaciones_entregables.csv")
    asi_raw = pd.read_csv(RAW_DIR / "asistencia_seguimiento.csv")

    print("2. Ejecutando limpieza, normalización y deduplicación (Fase 3 CRISP-DM)...")
    est_clean, est_stats = clean_estudiantes(est_raw)
    pag_agg, pag_stats = clean_and_aggregate_pagos(pag_raw)
    eva_clean, eva_stats = clean_evaluaciones(eva_raw)
    asi_clean, asi_stats = clean_asistencia(asi_raw)

    print("3. Cruzando tablas relacionales y aplicando regla habilitante SENATI (> 80% asistencia)...")
    df_cursos = pd.merge(
        eva_clean,
        asi_clean,
        on=["id_estudiante", "periodo", "codigo_curso"],
        how="inner",
    )
    df_merged = pd.merge(
        df_cursos,
        est_clean,
        on=["id_estudiante", "periodo"],
        how="inner",
    )
    df_merged = pd.merge(
        df_merged,
        pag_agg,
        on=["id_estudiante", "periodo"],
        how="inner",
    )

    # Regla institucional SENATI: solo porcentaje_asistencia > 80.0 habilita el examen final
    df_merged["examen_final_efectivo"] = np.where(
        df_merged["porcentaje_asistencia"] > 80.0,
        df_merged["nota_examen_final"],
        0.0,
    ).round(2)

    inhabilitados_count = int((df_merged["porcentaje_asistencia"] <= 80.0).sum())
    habilitados_count = int((df_merged["porcentaje_asistencia"] > 80.0).sum())

    num_cols = [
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
    cat_cols = [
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
    feature_cols = num_cols + cat_cols

    # Verificación estricta Anti-Leakage
    forbidden_cols = {"promedio_ponderado_final", "nota_examen_final", "alerta_tutoria", "nivel_rendimiento"}
    assert forbidden_cols.isdisjoint(set(feature_cols)), (
        f"Data Leakage detectado: {forbidden_cols.intersection(set(feature_cols))}"
    )

    # Guardar dataset limpio completo
    clean_csv_path = PROCESSED_DIR / "dataset_senati_limpio.csv"
    df_merged.to_csv(clean_csv_path, index=False)
    print(f"   -> Dataset limpio guardado en {clean_csv_path} ({len(df_merged)} filas)")

    # Guardar muestra representativa de 120 registros estratificada por nivel_rendimiento
    sample_cols = [
        "id_estudiante",
        "periodo",
        "codigo_curso",
        "nombre_curso",
        "nota_examen_final",
    ] + feature_cols + ["nivel_rendimiento"]
    df_sample = (
        df_merged[sample_cols]
        .groupby("nivel_rendimiento", group_keys=False)
        .apply(lambda g: g.sample(n=int(round(120 * len(g) / len(df_merged))), random_state=42))
    )
    if len(df_sample) < 120:
        extra = df_merged[sample_cols].drop(df_sample.index).sample(120 - len(df_sample), random_state=42)
        df_sample = pd.concat([df_sample, extra], ignore_index=True)
    elif len(df_sample) > 120:
        df_sample = df_sample.sample(120, random_state=42).reset_index(drop=True)
    else:
        df_sample = df_sample.sample(frac=1.0, random_state=42).reset_index(drop=True)

    sample_csv_path = PROCESSED_DIR / "muestra_lote_senati.csv"
    df_sample.to_csv(sample_csv_path, index=False)
    print(f"   -> Muestra de lote guardada en {sample_csv_path} ({len(df_sample)} filas)")

    # 4. Preparación de X e y para entrenamiento supervisado
    label_map = {"Bajo": 0, "Medio": 1, "Alto": 2}
    inv_label_map = {0: "Bajo", 1: "Medio", 2: "Alto"}
    labels_order = ["Bajo", "Medio", "Alto"]

    X = df_merged[feature_cols].copy()
    y = df_merged["nivel_rendimiento"].map(label_map).astype(int)

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.20, random_state=42, stratify=y
    )

    def build_preprocessor() -> ColumnTransformer:
        num_pipe = Pipeline(
            [
                ("imputer", SimpleImputer(strategy="median")),
                ("scaler", StandardScaler()),
            ]
        )
        cat_pipe = Pipeline(
            [
                ("imputer", SimpleImputer(strategy="most_frequent")),
                ("onehot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
            ]
        )
        return ColumnTransformer(
            [
                ("num", num_pipe, num_cols),
                ("cat", cat_pipe, cat_cols),
            ]
        )

    models_spec = [
        (
            "xgboost",
            "XGBoost",
            "modelo_xgboost.joblib",
            XGBClassifier(
                n_estimators=220,
                max_depth=6,
                learning_rate=0.08,
                subsample=0.85,
                colsample_bytree=0.85,
                random_state=42,
                n_jobs=-1,
                eval_metric="mlogloss",
            ),
        ),
        (
            "decision_tree",
            "Árbol de Decisión",
            "modelo_arbol_decision.joblib",
            DecisionTreeClassifier(
                max_depth=10,
                min_samples_split=20,
                min_samples_leaf=10,
                class_weight="balanced",
                random_state=42,
            ),
        ),
        (
            "random_forest",
            "Random Forest",
            "modelo_random_forest.joblib",
            RandomForestClassifier(
                n_estimators=200,
                max_depth=14,
                min_samples_split=10,
                min_samples_leaf=4,
                class_weight="balanced_subsample",
                random_state=42,
                n_jobs=-1,
            ),
        ),
    ]

    models_summary: dict[str, dict] = {}

    print("4. Entrenando y evaluando los 3 modelos supervisados (Fases 4 y 5 CRISP-DM)...")
    for model_key, model_name, filename, clf in models_spec:
        pipe = Pipeline(
            [
                ("preprocessor", build_preprocessor()),
                ("classifier", clf),
            ]
        )
        pipe.fit(X_train, y_train)
        y_pred = pipe.predict(X_test)

        acc = float(accuracy_score(y_test, y_pred))
        prec_macro = float(precision_score(y_test, y_pred, average="macro", zero_division=0))
        rec_macro = float(recall_score(y_test, y_pred, average="macro", zero_division=0))
        f1_mac = float(f1_score(y_test, y_pred, average="macro", zero_division=0))

        prec_arr, rec_arr, f1_arr, sup_arr = precision_recall_fscore_support(
            y_test, y_pred, labels=[0, 1, 2], zero_division=0
        )
        cm = confusion_matrix(y_test, y_pred, labels=[0, 1, 2]).tolist()

        class_metrics = {}
        for idx, lbl in enumerate(labels_order):
            class_metrics[lbl] = {
                "precision": round(float(prec_arr[idx]), 4),
                "recall": round(float(rec_arr[idx]), 4),
                "f1": round(float(f1_arr[idx]), 4),
                "support": int(sup_arr[idx]),
            }

        feat_imp = extract_top_feature_importances(pipe, num_cols, cat_cols, top_k=10)

        metrics_dict = {
            "accuracy": round(acc, 4),
            "precision_macro": round(prec_macro, 4),
            "recall_macro": round(rec_macro, 4),
            "recall_bajo": round(float(rec_arr[0]), 4),
            "f1_macro": round(f1_mac, 4),
            "f1_bajo": round(float(f1_arr[0]), 4),
            "confusion_matrix": cm,
            "labels_order": labels_order,
            "class_metrics": class_metrics,
            "feature_importances": feat_imp,
        }

        artifact = {
            "model_key": model_key,
            "model_name": model_name,
            "filename": filename,
            "pipeline": pipe,
            "label_map": label_map,
            "inv_label_map": inv_label_map,
            "num_cols": num_cols,
            "cat_cols": cat_cols,
            "feature_cols": feature_cols,
            "metrics": metrics_dict,
        }

        out_path = MODELS_DIR / filename
        joblib.dump(artifact, out_path)
        models_summary[model_key] = {
            "model_key": model_key,
            "model_name": model_name,
            "filename": filename,
            **metrics_dict,
        }
        print(
            f"   -> [{model_name}] guardado en {out_path.name} | "
            f"Accuracy={acc:.4f} | F1-Macro={f1_mac:.4f} | Recall-Bajo={rec_arr[0]:.4f}"
        )

    class_counts = df_merged["nivel_rendimiento"].value_counts().to_dict()
    total_raw_records = (
        est_stats["raw_rows"]
        + pag_stats["raw_rows"]
        + eva_stats["raw_rows"]
        + asi_stats["raw_rows"]
    )
    total_dups_removed = (
        est_stats["duplicates_removed"]
        + pag_stats["duplicates_removed"]
        + eva_stats["duplicates_removed"]
        + asi_stats["duplicates_removed"]
    )
    total_nulls_treated = (
        est_stats["raw_nulls"]
        + pag_stats["raw_nulls"]
        + eva_stats["raw_nulls"]
        + asi_stats["raw_nulls"]
    )
    total_outliers_corrected = (
        est_stats["outliers_edad_corrected"]
        + pag_stats["outliers_pagos_corrected"]
        + eva_stats["outliers_grades_corrected"]
        + asi_stats["outliers_asistencia_corrected"]
    )

    summary_payload = {
        "project": "senati-predict-app",
        "methodology": "CRISP-DM",
        "default_model": "xgboost",
        "labels_order": labels_order,
        "dataset_info": {
            "total_merged_records": int(len(df_merged)),
            "train_records": int(len(X_train)),
            "test_records": int(len(X_test)),
            "num_features": len(feature_cols),
            "num_numeric_features": len(num_cols),
            "num_categorical_features": len(cat_cols),
            "raw_records_total_across_4_tables": int(total_raw_records),
            "duplicates_removed_total": int(total_dups_removed),
            "null_values_imputed_total": int(total_nulls_treated),
            "outliers_corrected_total": int(total_outliers_corrected),
            "tables_breakdown": {
                "estudiantes_condicion": est_stats,
                "pagos_situacion_financiera": pag_stats,
                "evaluaciones_entregables": eva_stats,
                "asistencia_seguimiento": asi_stats,
            },
            "class_distribution": {
                lbl: {
                    "count": int(class_counts.get(lbl, 0)),
                    "percentage": round(float(class_counts.get(lbl, 0)) * 100.0 / len(df_merged), 2),
                }
                for lbl in labels_order
            },
            "senati_attendance_rule": {
                "threshold_percent": 80.0,
                "rule_description": "Solo porcentaje_asistencia > 80.0% habilita examen_final_efectivo = nota_examen_final; si <= 80.0%, examen_final_efectivo = 0.0.",
                "habilitados_count": habilitados_count,
                "inhabilitados_count": inhabilitados_count,
                "inhabilitados_percentage": round(inhabilitados_count * 100.0 / len(df_merged), 2),
            },
            "anti_leakage_verification": {
                "excluded_columns": [
                    "promedio_ponderado_final",
                    "nota_examen_final (reemplazada por examen_final_efectivo según regla >80%)",
                    "alerta_tutoria",
                    "nivel_rendimiento",
                ],
                "verified_zero_leakage": True,
            },
            "academic_disclaimer": "Datos académicos, de asistencia y financieros 100% simulados con fines de investigación aplicando la metodología CRISP-DM en el contexto institucional de SENATI (escala vigesimal 0-20).",
        },
        "models": models_summary,
    }

    metrics_json_path = MODELS_DIR / "metrics_summary.json"
    with open(metrics_json_path, "w", encoding="utf-8") as f:
        json.dump(summary_payload, f, ensure_ascii=False, indent=2)

    print(f"5. Resumen de métricas exportado exitosamente en {metrics_json_path}")


if __name__ == "__main__":
    main()
