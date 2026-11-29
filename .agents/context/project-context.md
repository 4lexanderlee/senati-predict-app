# Contexto del Proyecto: senati-predict-app

## 1. Propósito y Metodología
- **Aplicación:** `senati-predict-app` (clasificación supervisada multiclase del rendimiento académico por curso: `Bajo`, `Medio`, `Alto`).
- **Contexto institucional:** **SENATI** , con escala vigesimal de **0 a 20** y uso estrictamente orientativo para apoyo y seguimiento pedagógico temprano (nunca como mecanismo automático de sanción o exclusión).
- **Metodología:** **CRISP-DM** aplicada en sus seis fases:
  1. Comprensión del negocio
  2. Comprensión de los datos
  3. Preparación de los datos (limpieza, normalización, validación, ingeniería de variables y cruce)
  4. Modelado
  5. Evaluación
  6. Despliegue

## 2. Entorno de Desarrollo y Trabajo
- **Sistema operativo:** Ubuntu Linux.
- **Editor e interfaz de agentes:** VS Code + entorno virtual Python (`.venv`) + **Antigravity CLI** con skills y subagentes especializados.
- **Subagentes del proyecto:**
  - `data-model-agent`: limpieza, validación, cruce de tablas, prevención de *data leakage*, entrenamiento/comparación de modelos y exportación de artefactos `.joblib`.
  - `backend-agent`: carga de modelos `.joblib` ya entrenados, validación de entradas, aplicación de reglas de entrada y exposición de endpoints de inferencia individual y por lote.
  - `frontend-agent`: interfaz web con selector de modelo, formulario de ingreso de un estudiante/curso, carga de dataset para predicción por lote, visualización de resultados/probabilidades y recomendaciones de seguimiento.

## 3. Reglas de Calificación, Condición de Asistencia y Anti-Data Leakage
- **Ponderación del curso (escala 0–20):**
  - Promedio de evaluaciones: **10%**
  - Promedio de entregables: **30%**
  - Nota de empresa: **20%**
  - Examen final: **30%**
  - Actitudes y participación: **10%** combinados (**5%** actitudes y **5%** participación)
- **Condición habilitante de asistencia:** La asistencia debe ser **mayor al 80%** (`> 80%`) para rendir el examen final. Si la asistencia es `<= 80%`, el examen final efectivo equivale a **0.0**.
- **Sin fuga de información (*data leakage*):** Ni el promedio ponderado final ni variables que revelen directamente el target o el resultado final deben incluirse como características de entrada (`X`) para entrenar o predecir.

## 4. Fuentes de Datos (CSV) y Cruce Relacional
Los archivos base del proyecto mantienen sus nombres:
1. `estudiantes_condicion.csv`: perfil del estudiante, `id_estudiante`, `periodo`, `semestre`, `edad`, `condicion_alumno` (`Regular`, `Repitente`, `Patrocinado`, `Becado`), `modalidad_formacion`, `turno`, `antecedentes_academicos`, `trabaja_actualmente`, `tipo_jornada_laboral` y `cambio_turno_o_grupo`.
2. `pagos_situacion_financiera.csv`: `id_pago`, `id_estudiante`, `periodo`, `concepto_pago`, `fecha_vencimiento`, `monto_total_ciclo`, `tiene_descuento`, `porcentaje_descuento`, `monto_cuota_programada`, `monto_pagado`, `dias_retraso`, `estado_pago`, `matricula_pagada`, `medio_pago` y `presion_financiera_cuota`. Se agrega por `(id_estudiante, periodo)` antes de cruzar con los registros por curso para evitar duplicación.
3. `evaluaciones_entregables.csv`: `id_registro_eval`, `id_estudiante`, `periodo`, `codigo_curso`, `nombre_curso`, `prom_evaluaciones` (`10%`), `nota_entregables` (`30%`), `nota_empresa` (`20%`), `nota_actitudes` (`5%`), `nota_participacion` (`5%`) y `nota_examen_final` (`30%`).
4. `asistencia_seguimiento.csv`: `id_asistencia`, `id_estudiante`, `periodo`, `codigo_curso`, `sesiones_programadas`, `porcentaje_asistencia`, `inasistencias_injustificadas`, `inasistencias_justificadas`, `tardanzas` y `nivel_rendimiento` (`Bajo`, `Medio`, `Alto`).

- **Calidad de datos:** Los CSV contienen datos simulados realistas y "suciedad" controlada (nulos, comas decimales, símbolos `%` o `S/`, valores fuera de rango, inconsistencias lógicas y duplicados) que se limpian antes de entrenar. Cuando se reporten resultados, se declarará explícitamente el carácter simulado de los datos y sus limitaciones.

## 5. Modelos y Arquitectura de Inferencia sin Reentrenamiento
- **Modelos a comparar y ofrecer:** **XGBoost**, **Árbol de Decisión** y un tercer modelo de contraste (como **Random Forest**), evaluados con `Accuracy`, `Precision`, `Recall` (priorizando el `Recall` de la clase `Bajo`), `F1-score` y matriz de confusión.
- **Carga preentrenada:** Cada modelo se entrena previamente (por ejemplo en Google Colab) y se guarda en `models/*.joblib` como un `Pipeline` completo (`preprocesador + modelo`) junto con su mapa de etiquetas y columnas esperadas.
- **Regla de ejecución en la app:** Al iniciar o consultar la aplicación (en local o remoto), se cargan los artefactos `.joblib` en memoria y se invoca `.predict()` / `.predict_proba()`. **No** se reentrenan los modelos ni se reejecuta el script completo de limpieza masiva en cada consulta, ni se reemplaza el modelo por reglas manuales `if/else`.