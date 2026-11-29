# Skill: Contrato de Inferencia sin Reentrenamiento

Aplica siempre este contrato al conectar modelos `.joblib` con el backend y el frontend:
1. Cada archivo `.joblib` en `models/` contiene un `Pipeline` completo de `scikit-learn` (preprocesador + estimador ya entrenado) junto con `inv_label_map` y nombres de columnas esperadas.
2. El servidor carga el `.joblib` una sola vez al iniciar (o en caché de memoria); jamás ejecuta `.fit()` ni pipelines pesados de limpieza masiva por cada petición.
3. Expone selección explícita del modelo (`xgboost`, `decision_tree`, `random_forest`) tanto para predicción individual (1 estudiante/curso) como para predicción por lote (archivo CSV/dataset).
4. Devuelve clase predicha (`Bajo`, `Medio`, `Alto`), probabilidades por clase y sugerencia pedagógica orientativa.