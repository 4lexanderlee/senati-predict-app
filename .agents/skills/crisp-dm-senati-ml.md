# Skill: CRISP-DM y Reglas del Dominio SENATI

Aplica siempre este protocolo al trabajar datos, métricas o lógica del Instituto X:
1. Sigue las 6 fases de CRISP-DM (Comprensión del negocio, Comprensión de datos, Preparación de datos, Modelado, Evaluación, Despliegue).
2. Limpia nulos, comas decimales, prefijos monetarios/porcentuales, valores fuera de rango (`0-20` en notas, `0-100` en asistencia, edades válidas) y duplicados antes de cruzar tablas (`merge` por llaves limpias).
3. Aplica la regla habilitante `asistencia > 80%` para `examen_final_efectivo` (`0.0` si `<= 80%`).
4. Verifica ausencia de *data leakage* (excluir promedio ponderado final y variables derivadas del target en `X`).
5. Evalúa con `Accuracy`, `Precision`, `Recall` (destacando `Recall` de la clase `Bajo`), `F1-score` y matriz de confusión.