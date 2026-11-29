"""Esquemas Pydantic con validación estricta de dominio SENATI."""
from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field, model_validator

ModelKeyLiteral = Literal["xgboost", "decision_tree", "random_forest"]
PredictedClassLiteral = Literal["Bajo", "Medio", "Alto"]


def normalize_yes_no(value: str) -> str:
    v = str(value).strip().lower()
    if v in ("si", "sí", "yes", "true", "1"):
        return "Si"
    return "No"


def normalize_condicion(value: str) -> str:
    v = str(value).strip().lower()
    mapping = {
        "regular": "Regular",
        "repitente": "Repitente",
        "patrocinado": "Patrocinado",
        "becado": "Becado",
    }
    return mapping.get(v, str(value).strip() or "Regular")


def normalize_modalidad(value: str) -> str:
    v = str(value).strip().lower()
    if "dual" in v:
        return "Dual"
    if "presencial" in v or "taller" in v:
        return "Presencial / Taller"
    return str(value).strip() or "Dual"


def normalize_turno(value: str) -> str:
    v = str(value).strip().lower()
    if "ma" in v:
        return "Mañana"
    if "tarde" in v:
        return "Tarde"
    if "noche" in v:
        return "Noche"
    return str(value).strip() or "Mañana"


def normalize_antecedentes(value: str) -> str:
    v = str(value).strip().lower().replace(" ", "_")
    mapping = {
        "sin_observaciones": "Sin_observaciones",
        "reingreso": "Reingreso",
        "curso_desaprobado_previo": "Curso_desaprobado_previo",
        "historial_irregular": "Historial_irregular",
    }
    return mapping.get(v, str(value).strip() or "Sin_observaciones")


def normalize_jornada(value: str) -> str:
    v = str(value).strip().lower().replace(" ", "_")
    mapping = {
        "full_time": "Full_time",
        "part_time": "Part_time",
        "rotativo": "Rotativo",
        "no_aplica": "No_aplica",
    }
    return mapping.get(v, str(value).strip() or "No_aplica")


def normalize_estado_pago(value: str) -> str:
    v = str(value).strip().lower().replace(" ", "_")
    mapping = {
        "al_dia": "Al_dia",
        "atraso_leve": "Atraso_leve",
        "atraso_critico": "Atraso_critico",
        "pendiente": "Pendiente",
        "becado_sin_cuota": "Becado_sin_cuota",
    }
    return mapping.get(v, str(value).strip() or "Al_dia")


def normalize_medio_pago(value: str) -> str:
    v = str(value).strip().lower().replace(" ", "_")
    mapping = {
        "banca_movil": "Banca_Movil",
        "convenio_empresa": "Convenio_Empresa",
        "agente_bancario": "Agente_Bancario",
        "sin_pago": "Sin_pago",
        "exonerado_beca": "Exonerado_Beca",
        "tarjeta": "Tarjeta",
    }
    return mapping.get(v, str(value).strip() or "Banca_Movil")


def normalize_presion_financiera(value: str) -> str:
    v = str(value).strip().lower()
    mapping = {
        "baja": "Baja",
        "media": "Media",
        "alta": "Alta",
    }
    return mapping.get(v, str(value).strip() or "Baja")


class HealthResponse(BaseModel):
    status: str = "ok"
    service: str = "senati-predict-app-api"
    models_loaded: List[str]


class SinglePredictionRequest(BaseModel):
    model_key: ModelKeyLiteral = Field(default="xgboost", description="Modelo a utilizar para la inferencia")

    # Datos opcionales de identificación
    id_estudiante: Optional[str] = Field(default="EST_NUEVO", description="Código del estudiante")
    periodo: Optional[str] = Field(default="2026-2", description="Periodo académico")
    codigo_curso: Optional[str] = Field(default="TI-303", description="Código del curso")
    nombre_curso: Optional[str] = Field(default="Desarrollo Web Backend", description="Nombre del curso")

    # 18 variables numéricas / de entrada
    edad: float = Field(default=20, ge=15, le=70, description="Edad del estudiante (15-70)")
    semestre: int = Field(default=3, ge=1, le=6, description="Semestre académico (1-6)")
    prom_evaluaciones: float = Field(default=14.0, ge=0.0, le=20.0, description="Promedio de evaluaciones (10%)")
    nota_entregables: float = Field(default=14.5, ge=0.0, le=20.0, description="Promedio de entregables (30%)")
    nota_empresa: float = Field(default=15.0, ge=0.0, le=20.0, description="Nota de formación práctica en empresa (20%)")
    nota_actitudes: float = Field(default=16.0, ge=0.0, le=20.0, description="Nota de actitudes (5%)")
    nota_participacion: float = Field(default=15.0, ge=0.0, le=20.0, description="Nota de participación (5%)")
    nota_examen_final: float = Field(default=14.0, ge=0.0, le=20.0, description="Nota de examen final registrada (30%)")
    sesiones_programadas: int = Field(default=20, ge=1, le=60, description="Sesiones programadas en el curso")
    porcentaje_asistencia: float = Field(default=88.0, ge=0.0, le=100.0, description="Porcentaje de asistencia (0-100)")
    inasistencias_injustificadas: int = Field(default=1, ge=0, le=60, description="Inasistencias injustificadas")
    inasistencias_justificadas: int = Field(default=1, ge=0, le=60, description="Inasistencias justificadas")
    tardanzas: int = Field(default=1, ge=0, le=60, description="Tardanzas registradas")
    monto_total_ciclo: float = Field(default=2400.0, ge=0.0, description="Monto total del ciclo en S/")
    porcentaje_descuento: float = Field(default=0.0, ge=0.0, le=100.0, description="Porcentaje de descuento (0-100)")
    monto_cuota_programada: float = Field(default=400.0, ge=0.0, description="Monto de cuota programada en S/")
    monto_pagado: float = Field(default=400.0, ge=0.0, description="Monto pagado en S/")
    dias_retraso: float = Field(default=0.0, ge=0.0, description="Días de retraso en pagos")

    # 12 variables categóricas
    condicion_alumno: str = Field(default="Regular", description="Regular, Repitente, Patrocinado o Becado")
    modalidad_formacion: str = Field(default="Dual", description="Dual o Presencial / Taller")
    turno: str = Field(default="Mañana", description="Mañana o Tarde")
    antecedentes_academicos: str = Field(default="Sin_observaciones", description="Antecedentes académicos")
    trabaja_actualmente: str = Field(default="No", description="Si o No")
    tipo_jornada_laboral: str = Field(default="No_aplica", description="Full_time, Part_time, Rotativo o No_aplica")
    cambio_turno_o_grupo: str = Field(default="No", description="Si o No")
    tiene_descuento: str = Field(default="No", description="Si o No")
    estado_pago: str = Field(default="Al_dia", description="Al_dia, Atraso_leve, Atraso_critico, Pendiente o Becado_sin_cuota")
    matricula_pagada: str = Field(default="Si", description="Si o No")
    medio_pago: str = Field(default="Banca_Movil", description="Medio de pago utilizado")
    presion_financiera_cuota: str = Field(default="Baja", description="Baja, Media o Alta")

    @model_validator(mode="after")
    def normalize_categories_and_work_coherence(self) -> "SinglePredictionRequest":
        self.condicion_alumno = normalize_condicion(self.condicion_alumno)
        self.modalidad_formacion = normalize_modalidad(self.modalidad_formacion)
        self.turno = normalize_turno(self.turno)
        self.antecedentes_academicos = normalize_antecedentes(self.antecedentes_academicos)
        self.trabaja_actualmente = normalize_yes_no(self.trabaja_actualmente)
        self.cambio_turno_o_grupo = normalize_yes_no(self.cambio_turno_o_grupo)
        self.tiene_descuento = normalize_yes_no(self.tiene_descuento)
        self.matricula_pagada = normalize_yes_no(self.matricula_pagada)
        self.estado_pago = normalize_estado_pago(self.estado_pago)
        self.medio_pago = normalize_medio_pago(self.medio_pago)
        self.presion_financiera_cuota = normalize_presion_financiera(self.presion_financiera_cuota)

        if self.trabaja_actualmente == "No":
            self.tipo_jornada_laboral = "No_aplica"
        else:
            self.tipo_jornada_laboral = normalize_jornada(self.tipo_jornada_laboral)
            if self.tipo_jornada_laboral == "No_aplica":
                self.tipo_jornada_laboral = "Part_time"
        return self


class AttendanceRuleInfo(BaseModel):
    porcentaje_asistencia: float
    threshold: float = 80.0
    enabled_for_final_exam: bool
    nota_examen_final_original: float
    examen_final_efectivo: float
    rule_message: str


class ReferentialMetrics(BaseModel):
    nota_referencial_curso: float
    ponderacion_detalle: str
    note: str


class PedagogicalRecommendation(BaseModel):
    priority: Literal["Alta", "Media", "Baja"]
    title: str
    summary: str
    actions: List[str]


class SinglePredictionResponse(BaseModel):
    model_key: str
    model_name: str
    predicted_class: PredictedClassLiteral
    probabilities: Dict[str, float]
    confidence: float
    attendance_rule: AttendanceRuleInfo
    referential_metrics: ReferentialMetrics
    risk_factors: List[str]
    pedagogical_recommendation: PedagogicalRecommendation


class BatchPredictSummary(BaseModel):
    counts: Dict[str, int]
    percentages: Dict[str, float]
    disabled_final_exam_count: int
    disabled_final_exam_pct: float
    avg_attendance: float
    high_risk_count: int


class BatchPredictResultItem(BaseModel):
    row_index: int
    id_estudiante: str
    periodo: str
    codigo_curso: str
    nombre_curso: str
    condicion_alumno: str
    modalidad_formacion: str
    porcentaje_asistencia: float
    nota_examen_final: float
    examen_final_efectivo: float
    enabled_for_final_exam: bool
    estado_pago: str
    predicted_class: PredictedClassLiteral
    probabilities: Dict[str, float]
    confidence: float
    recommendation: str


class BatchPredictionResponse(BaseModel):
    model_key: str
    model_name: str
    filename: str
    total_records: int
    summary: BatchPredictSummary
    results: List[BatchPredictResultItem]


class BatchSampleRequest(BaseModel):
    model_key: ModelKeyLiteral = Field(default="xgboost")
