import React from 'react';
import {
  Database,
  ShieldCheck,
  Cpu,
  Layers,
  BarChart3,
  Grid,
  Scale,
  CheckCircle2,
  FileCode2,
  Lock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { FALLBACK_MODELS_RESPONSE } from '../services/api';

export default function ModelComparisonView({
  modelsList,
  selectedModel,
  onSelectModel,
  activeModelInfo,
  catalogMeta,
}) {
  const models = modelsList?.length ? modelsList : FALLBACK_MODELS_RESPONSE.models;
  const crispSummary = catalogMeta?.crisp_dm_summary || FALLBACK_MODELS_RESPONSE.crisp_dm_summary;

  // Datos para el gráfico comparativo de barras
  const metricsChartData = models.map((m) => ({
    name: m.name,
    key: m.key,
    Accuracy: Number((m.accuracy * 100).toFixed(2)),
    'Precision (Macro)': Number((m.precision_macro * 100).toFixed(2)),
    'Recall Clase Bajo (Prioritario)': Number((m.recall_bajo * 100).toFixed(2)),
    'F1-Score': Number((m.f1_macro * 100).toFixed(2)),
  }));

  const currentModel = activeModelInfo || models[0];
  const featureImportances = (currentModel?.feature_importances || []).map((item) => ({
    name: item.label || item.feature,
    feature: item.feature,
    importancePct: Number(((item.importance || 0) * 100).toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      {/* Bloque 2: Tabla Comparativa y Gráfico de Barras de los 3 Modelos */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Tabla Comparativa de Métricas (7 columnas) */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl shadow-soft p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary-600" />
                  Comparativa de modelos
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Seleccione una fila para activar el modelo.
                </p>
              </div>
              <span className="text-[11px] font-mono text-bajo-800 bg-bajo-50 px-2.5 py-1 rounded border border-bajo-200 font-semibold">
                Prioridad: Recall Bajo
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-50 text-slate-600 text-xs ">
                  <tr>
                    <th className="py-2.5 px-3">Modelo (.joblib)</th>
                    <th className="py-2.5 px-3 text-right">Accuracy</th>
                    <th className="py-2.5 px-3 text-right">Precision (M)</th>
                    <th className="py-2.5 px-3 text-right">Recall (M)</th>
                    <th className="py-2.5 px-3 text-right bg-bajo-900/50">Recall Bajo</th>
                    <th className="py-2.5 px-3 text-right">F1-Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {models.map((m) => {
                    const isActive = m.key === selectedModel;
                    return (
                      <tr
                        key={m.key}
                        onClick={() => onSelectModel(m.key)}
                        className={`cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-primary-50/80 font-semibold'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                isActive ? 'bg-primary-600' : 'bg-slate-300'
                              }`}
                            />
                            <div>
                              <div className="font-bold text-slate-900">{m.name}</div>
                              <div className="text-[10px] font-mono text-slate-500">{m.artifact}</div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-800">
                          {(m.accuracy * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {(m.precision_macro * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-700">
                          {(m.recall_macro * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-bajo-700 bg-bajo-50/60">
                          {(m.recall_bajo * 100).toFixed(2)}%
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                          {(m.f1_macro * 100).toFixed(2)}%
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-4 p-3 rounded bg-slate-50 border border-slate-200 text-[11px] text-slate-600 flex items-center justify-between">
            <span>
              Justificación de Selección: <strong>XGBoost Classifier</strong> maximiza simultáneamente el <strong>Recall de la clase Bajo</strong> y el F1-Score global sin sobreajuste.
            </span>
            <FileCode2 className="w-4 h-4 text-primary-600 shrink-0 ml-2" />
          </div>
        </div>

        {/* Gráfico Recharts de Comparativa de Métricas (5 columnas) */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl shadow-soft p-5">
          <div className="pb-3 mb-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              Desempeño (%)
            </h3>
            <p className="text-[11px] text-slate-500">
              Accuracy · Recall Bajo · F1
            </p>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={metricsChartData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#0F172A' }} />
                <YAxis domain={[75, 100]} tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip
                  formatter={(value) => [`${value}%`, '']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                    borderRadius: '6px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Accuracy" fill="#0B3BE6" radius={[3, 3, 0, 0]} />
                <Bar dataKey="Recall Clase Bajo (Prioritario)" fill="#F06B7C" radius={[3, 3, 0, 0]} />
                <Bar dataKey="F1-Score" fill="#5E85FA" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bloque 3: Matrices de Confusión 3x3 de los 3 Modelos + Top Variables Predictoras */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Matrices de Confusión 3x3 (7 columnas) */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl shadow-soft p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Grid className="w-4 h-4 text-primary-600" />
                Matrices de confusión
              </h3>
              <p className="text-[11px] text-slate-500">
                Filas: real · Columnas: predicha
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {models.map((model) => {
              const matrix = model.confusion_matrix || [
                [245, 12, 3],
                [14, 312, 16],
                [2, 18, 278],
              ];
              const labels = model.labels || ['Bajo', 'Medio', 'Alto'];
              const isSelected = model.key === selectedModel;

              return (
                <div
                  key={model.key}
                  onClick={() => onSelectModel(model.key)}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    isSelected
                      ? 'border-primary-600 bg-primary-50/30 ring-1 ring-primary-600'
                      : 'border-slate-200 bg-slate-50/50 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold text-slate-900">{model.name}</span>
                    <span className="text-[10px] font-mono font-bold text-bajo-700 bg-bajo-50 px-1.5 py-0.5 rounded border border-bajo-200">
                      Rec. Bajo: {(model.recall_bajo * 100).toFixed(1)}%
                    </span>
                  </div>

                  <table className="w-full text-center border-collapse text-[11px] font-mono">
                    <thead>
                      <tr className="text-slate-500">
                        <th className="py-1 px-1 text-left font-sans text-[10px]">Real \ Pred</th>
                        {labels.map((lbl) => (
                          <th key={lbl} className="py-1 px-1 font-bold text-slate-900">
                            {lbl}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className="py-1.5 px-1 text-left font-bold text-slate-900 font-sans text-[11px]">
                            {labels[rIdx]}
                          </td>
                          {row.map((val, cIdx) => {
                            const isDiagonal = rIdx === cIdx;
                            const isLowDiagonal = rIdx === 0 && cIdx === 0;
                            return (
                              <td
                                key={cIdx}
                                className={`py-1.5 px-1 border border-slate-200 tabular-nums ${
                                  isLowDiagonal
                                    ? 'bg-bajo-600 text-white font-bold'
                                    : isDiagonal
                                      ? 'bg-primary-600 text-white font-bold'
                                      : 'bg-white text-slate-600'
                                }`}
                              >
                                {val}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })}
          </div>
        </div>

        {/* Top Variables Predictoras (Feature Importances) (5 columnas) */}
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl shadow-soft p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Variables más influyentes ({currentModel?.name})
              </h3>
              <p className="text-[11px] text-slate-500">
                Importancia relativa
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {featureImportances.map((item, idx) => (
              <div key={item.feature || idx}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium text-slate-800 truncate pr-2">
                    <span className="font-mono text-slate-400 mr-1.5">#{idx + 1}</span>
                    {item.name}
                  </span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {item.importancePct.toFixed(1)}%
                  </span>
                </div>
                <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                  <div
                    className="h-full bg-primary-600 rounded-full"
                    style={{ width: `${Math.min(100, item.importancePct * 2.8)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
