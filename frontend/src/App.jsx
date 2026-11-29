import React, { useState, useEffect, useMemo } from 'react';
import { UserCheck, FileSpreadsheet, BarChart3, Info } from 'lucide-react';
import { fetchModelsCatalog, FALLBACK_MODELS_RESPONSE } from './services/api';
import SingleEvaluationView from './components/SingleEvaluationView';
import BatchAnalysisView from './components/BatchAnalysisView';
import ModelComparisonView from './components/ModelComparisonView';
import logoUrl from './assets/senati_logo.jpg';

const MODEL_OPTIONS = [
  { key: 'xgboost', shortName: 'XGBoost' },
  { key: 'decision_tree', shortName: 'Árbol de decisión' },
  { key: 'random_forest', shortName: 'Random Forest' },
];

const TABS = [
  { id: 'single', label: 'Individual', Icon: UserCheck },
  { id: 'batch', label: 'Lote CSV', Icon: FileSpreadsheet },
  { id: 'comparison', label: 'Modelos', Icon: BarChart3 },
];

export default function App() {
  const [activeTab, setActiveTab] = useState('single');
  const [selectedModel, setSelectedModel] = useState('xgboost');
  const [catalogData, setCatalogData] = useState(FALLBACK_MODELS_RESPONSE);

  useEffect(() => {
    let mounted = true;
    fetchModelsCatalog().then((res) => {
      if (mounted && res) setCatalogData(res);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const modelsList = catalogData?.models || FALLBACK_MODELS_RESPONSE.models;

  const activeModelInfo = useMemo(
    () =>
      modelsList.find((m) => m.key === selectedModel) ||
      modelsList[0] ||
      FALLBACK_MODELS_RESPONSE.models[0],
    [modelsList, selectedModel]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC] text-slate-900">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:bg-white focus:px-3 focus:py-2 focus:rounded-lg focus:shadow-soft"
      >
        Saltar al contenido
      </a>

      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 py-3">
            <div className="flex items-center gap-3">
              <img src={logoUrl} alt="SENATI" className="h-10 w-auto" />
              <span className="hidden sm:block h-6 w-px bg-slate-200" aria-hidden="true" />
              <h1 className="text-sm font-semibold text-slate-700">Predicción de rendimiento</h1>
            </div>

            <div
              role="radiogroup"
              aria-label="Modelo"
              className="inline-flex p-1 bg-slate-100 rounded-xl self-start md:self-auto overflow-x-auto max-w-full"
            >
              {MODEL_OPTIONS.map((opt) => {
                const isSelected = selectedModel === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setSelectedModel(opt.key)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-white text-primary-700 shadow-soft'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <nav className="flex gap-1 -mb-px overflow-x-auto" aria-label="Secciones">
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`px-4 py-2.5 text-sm font-medium flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-primary-600 text-primary-700'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main id="contenido" className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'single' && (
          <SingleEvaluationView selectedModel={selectedModel} activeModelInfo={activeModelInfo} />
        )}
        {activeTab === 'batch' && (
          <BatchAnalysisView selectedModel={selectedModel} activeModelInfo={activeModelInfo} />
        )}
        {activeTab === 'comparison' && (
          <ModelComparisonView
            modelsList={modelsList}
            selectedModel={selectedModel}
            onSelectModel={setSelectedModel}
            activeModelInfo={activeModelInfo}
            catalogMeta={catalogData}
          />
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 flex items-start gap-2 text-xs text-slate-600">
          <Info className="w-4 h-4 text-primary-600 shrink-0 mt-px" aria-hidden="true" />
          <p>
            Apoyo al seguimiento docente, no sanciona. Con asistencia ≤ 80% el examen final cuenta como 0.
            Datos simulados.
          </p>
        </div>
      </footer>
    </div>
  );
}
