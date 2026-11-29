import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Upload,
  FileSpreadsheet,
  Download,
  Play,
  Search,
  Filter,
  AlertTriangle,
  CheckCircle2,
  Users,
  ShieldAlert,
  TrendingUp,
  FileDown,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
  PieChart,
  Pie,
  Legend,
} from 'recharts';
import {
  runBatchSamplePrediction,
  uploadBatchCsvFile,
  downloadSampleCsvTemplate,
  triggerCsvDownload,
} from '../services/api';

const CLASS_COLORS = {
  Bajo: '#F06B7C',
  Medio: '#F4A91C',
  Alto: '#12B76A',
};

const CLASS_BADGES = {
  Bajo: 'bg-bajo-50 text-bajo-800 border-bajo-200',
  Medio: 'bg-medio-50 text-medio-800 border-medio-200',
  Alto: 'bg-alto-50 text-alto-800 border-alto-200',
};

export default function BatchAnalysisView({ selectedModel, activeModelInfo }) {
  const [batchData, setBatchData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState(null);

  // Filtros de tabla técnica
  const [filterClass, setFilterClass] = useState('Todos');
  const [filterAttendance, setFilterAttendance] = useState('Todos');
  const [searchQuery, setSearchQuery] = useState('');

  const fileInputRef = useRef(null);

  const loadSampleBatch = async (modelToUse = selectedModel) => {
    setIsLoading(true);
    setErrorMessage(null);
    setUploadedFileName('Dataset Muestra SENATI (120 registros validados)');
    try {
      const response = await runBatchSamplePrediction(modelToUse);
      setBatchData(response);
    } catch (err) {
      setErrorMessage(err.message || 'Error al procesar el lote de muestra.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadSampleBatch(selectedModel);
  }, [selectedModel]);

  const handleFileProcess = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setErrorMessage('Formato inválido: Por favor seleccione un archivo con extensión .csv');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setUploadedFileName(file.name);
    try {
      const response = await uploadBatchCsvFile(file, selectedModel);
      setBatchData(response);
    } catch (err) {
      setErrorMessage(err.message || 'No se pudo procesar el archivo CSV subido.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      handleFileProcess(file);
    }
  };

  const filteredRows = useMemo(() => {
    if (!batchData?.results) return [];
    return batchData.results.filter((row) => {
      if (filterClass !== 'Todos' && row.predicted_class !== filterClass) return false;
      if (filterAttendance === 'Inhabilitados' && row.habilitado_examen_final) return false;
      if (filterAttendance === 'Habilitados' && !row.habilitado_examen_final) return false;

      if (searchQuery.trim() !== '') {
        const q = searchQuery.toLowerCase();
        const matchId = String(row.id_estudiante || '').toLowerCase().includes(q);
        const matchCourseCode = String(row.codigo_curso || '').toLowerCase().includes(q);
        const matchCourseName = String(row.nombre_curso || '').toLowerCase().includes(q);
        const matchCond = String(row.condicion_alumno || '').toLowerCase().includes(q);
        return matchId || matchCourseCode || matchCourseName || matchCond;
      }
      return true;
    });
  }, [batchData, filterClass, filterAttendance, searchQuery]);

  const handleExportResultsCsv = () => {
    if (!filteredRows.length) return;
    const headers = [
      'id_estudiante',
      'periodo',
      'codigo_curso',
      'nombre_curso',
      'condicion_alumno',
      'porcentaje_asistencia',
      'habilitado_examen_final',
      'nota_examen_final_original',
      'examen_final_efectivo',
      'estado_pago',
      'clase_predicha',
      'confianza_pct',
      'prob_bajo',
      'prob_medio',
      'prob_alto',
      'modelo_utilizado',
      'recomendacion_pedagogica',
    ];

    const csvRows = [
      headers.join(','),
      ...filteredRows.map((r) =>
        [
          r.id_estudiante,
          r.periodo,
          r.codigo_curso,
          `"${String(r.nombre_curso || '').replace(/"/g, '""')}"`,
          r.condicion_alumno,
          Number(r.porcentaje_asistencia).toFixed(1),
          r.habilitado_examen_final ? 'SI_HABILITADO' : 'NO_INHABILITADO',
          Number(r.nota_examen_final_original).toFixed(1),
          Number(r.examen_final_efectivo).toFixed(1),
          r.estado_pago,
          r.predicted_class,
          (Number(r.confidence) * 100).toFixed(1),
          (Number(r.probabilities?.Bajo || 0) * 100).toFixed(1),
          (Number(r.probabilities?.Medio || 0) * 100).toFixed(1),
          (Number(r.probabilities?.Alto || 0) * 100).toFixed(1),
          selectedModel,
          `"${String(r.recommendation || '').replace(/"/g, '""')}"`,
        ].join(',')
      ),
    ];

    triggerCsvDownload(csvRows.join('\n'), `resultados_lote_senati_${selectedModel}.csv`);
  };

  const summary = batchData?.summary || {
    total: 0,
    Bajo: 0,
    Medio: 0,
    Alto: 0,
    pct_bajo: 0,
    pct_medio: 0,
    pct_alto: 0,
    inhabilitados_examen: 0,
    habilitados_examen: 0,
    pct_inhabilitados: 0,
  };

  const distributionChartData = [
    { name: 'Bajo (Riesgo)', key: 'Bajo', cantidad: summary.Bajo, porcentaje: Number(summary.pct_bajo.toFixed(1)), color: CLASS_COLORS.Bajo },
    { name: 'Medio (Regular)', key: 'Medio', cantidad: summary.Medio, porcentaje: Number(summary.pct_medio.toFixed(1)), color: CLASS_COLORS.Medio },
    { name: 'Alto (Destacado)', key: 'Alto', cantidad: summary.Alto, porcentaje: Number(summary.pct_alto.toFixed(1)), color: CLASS_COLORS.Alto },
  ];

  const attendanceChartData = [
    {
      name: 'Habilitados (> 80%)',
      value: summary.habilitados_examen,
      color: '#5E85FA',
    },
    {
      name: 'Inhabilitados (≤ 80%)',
      value: summary.inhabilitados_examen,
      color: '#F06B7C',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Zona Superior: Carga CSV Drag-and-Drop + Acciones de Muestra SENATI */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-soft p-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-bold  text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-primary-600" />
              Evaluación por lote
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Modelo activo: <strong className="text-slate-700">{activeModelInfo?.name || selectedModel}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={downloadSampleCsvTemplate}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-300 flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-primary-600" />
              Plantilla CSV
            </button>

            <button
              type="button"
              disabled={isLoading}
              onClick={() => loadSampleBatch(selectedModel)}
              className="px-4 py-2 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded shadow-soft flex items-center gap-1.5 transition-colors disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isLoading ? 'Procesando…' : 'Probar con muestra (120)'}
            </button>
          </div>
        </div>

        {/* Zona Drag and Drop */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`mt-4 border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all ${
            isDragging
              ? 'border-primary-600 bg-primary-50/60'
              : 'border-slate-300 bg-slate-50/70 hover:bg-slate-100/70 hover:border-slate-400'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={(e) => handleFileProcess(e.target.files?.[0])}
          />
          <div className="flex flex-col items-center justify-center space-y-2">
            <div className="w-10 h-10 rounded-full bg-primary-600/10 text-slate-900 flex items-center justify-center">
              <Upload className="w-5 h-5 text-primary-600" />
            </div>
            <div className="text-sm font-semibold text-slate-900">
              Arrastre un <span className="font-mono text-primary-600">.csv</span> o haga clic para subirlo
            </div>
            <p className="text-[11px] text-slate-500">Se aplica la regla de asistencia &gt; 80% automáticamente.</p>
            {uploadedFileName && (
              <div className="mt-2 inline-flex items-center gap-2 px-3 py-1 rounded bg-white border border-slate-200 text-xs font-mono text-slate-700">
                <span>Archivo:</span>
                <strong className="text-slate-900">{uploadedFileName}</strong>
              </div>
            )}
          </div>
        </div>

        {errorMessage && (
          <div className="mt-3 p-3 rounded bg-bajo-50 border border-bajo-200 text-bajo-800 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
      </div>

      {/* Tarjetas KPI Ejecutivas (5 Indicadores Clave) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-soft">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 ">
            <span>Total Evaluados</span>
            <Users className="w-4 h-4 text-primary-600" />
          </div>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-2 tabular-nums">
            {summary.total}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Modelo: <strong className="text-slate-700">{activeModelInfo?.name || selectedModel}</strong>
          </div>
        </div>

        <div className="bg-white border border-bajo-200 rounded-xl p-4 shadow-soft">
          <div className="flex items-center justify-between text-sm font-semibold text-bajo-800 ">
            <span>Riesgo Clase Bajo</span>
            <ShieldAlert className="w-4 h-4 text-bajo-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold font-mono text-bajo-700 tabular-nums">{summary.Bajo}</span>
            <span className="text-xs font-mono font-semibold text-bajo-800 bg-bajo-50 px-1.5 py-0.5 rounded-lg border border-bajo-200">
              {summary.pct_bajo.toFixed(1)}%
            </span>
          </div>
          <div className="text-[11px] text-bajo-700/80 mt-1">Prioridad de intervención tutoría</div>
        </div>

        <div className="bg-white border border-medio-200 rounded-xl p-4 shadow-soft">
          <div className="flex items-center justify-between text-sm font-semibold text-medio-800 ">
            <span>Rendimiento Medio</span>
            <RefreshCw className="w-4 h-4 text-medio-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold font-mono text-medio-700 tabular-nums">{summary.Medio}</span>
            <span className="text-xs font-mono font-semibold text-medio-800 bg-medio-50 px-1.5 py-0.5 rounded-lg border border-medio-200">
              {summary.pct_medio.toFixed(1)}%
            </span>
          </div>
          <div className="text-[11px] text-medio-800/80 mt-1">Seguimiento formativo preventivo</div>
        </div>

        <div className="bg-white border border-alto-200 rounded-xl p-4 shadow-soft">
          <div className="flex items-center justify-between text-sm font-semibold text-alto-800 ">
            <span>Rendimiento Alto</span>
            <TrendingUp className="w-4 h-4 text-alto-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold font-mono text-alto-700 tabular-nums">{summary.Alto}</span>
            <span className="text-xs font-mono font-semibold text-alto-800 bg-alto-50 px-1.5 py-0.5 rounded-lg border border-alto-200">
              {summary.pct_alto.toFixed(1)}%
            </span>
          </div>
          <div className="text-[11px] text-alto-800/80 mt-1">Desempeño técnico sobresaliente</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-soft">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-900 ">
            <span>Examen Inhabilitado</span>
            <AlertTriangle className="w-4 h-4 text-bajo-600" />
          </div>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {summary.inhabilitados_examen}
            </span>
            <span className="text-xs font-mono font-semibold text-bajo-800 bg-bajo-50 px-1.5 py-0.5 rounded-lg border border-bajo-200">
              {summary.pct_inhabilitados.toFixed(1)}%
            </span>
          </div>
          <div className="text-[11px] text-slate-600 mt-1">Asistencia &lt;= 80% (Examen = 0.0)</div>
        </div>
      </div>

      {/* Gráficos Analíticos Recharts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Gráfico 1: Distribución de Clases Predichas */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-soft p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Distribución por nivel
              </h3>
            </div>
            <span className="text-[11px] font-mono text-slate-500">N = {summary.total}</span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distributionChartData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis tick={{ fontSize: 11, fill: '#334155' }} />
                <Tooltip
                  formatter={(value, name, props) => [
                    `${value} estudiantes (${props.payload.porcentaje}%)`,
                    'Cantidad',
                  ]}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                    borderRadius: '6px',
                  }}
                />
                <Bar dataKey="cantidad" radius={[4, 4, 0, 0]} maxBarSize={68}>
                  {distributionChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Gráfico 2: Impacto de la Regla Habilitante de Asistencia (> 80%) */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-soft p-5">
          <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Asistencia habilitante (&gt; 80%)
              </h3>
            </div>
            <span className="text-[11px] font-mono text-bajo-700 font-semibold">
              Umbral: 80.0%
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={attendanceChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={82}
                  paddingAngle={3}
                  label={({ value }) => `${value} reg.`}
                >
                  {attendanceChartData.map((entry, idx) => (
                    <Cell key={`pie-${idx}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value} registros`, 'Conteo']}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#CBD5E1',
                    fontSize: '12px',
                    borderRadius: '6px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Tabla Técnica Filtrable + Exportación CSV */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Resultados ({filteredRows.length} de {summary.total} registros)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Filtro por Clase Predicha */}
            <div className="flex items-center gap-1 bg-white border border-slate-300 rounded px-2 py-1">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <span className="text-[11px] text-slate-500 font-medium">Clase:</span>
              {['Todos', 'Bajo', 'Medio', 'Alto'].map((cls) => (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setFilterClass(cls)}
                  className={`px-2 py-0.5 text-[11px] font-semibold rounded transition-colors ${
                    filterClass === cls
                      ? 'bg-primary-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {cls}
                </button>
              ))}
            </div>

            {/* Filtro por Condición de Asistencia */}
            <select
              value={filterAttendance}
              onChange={(e) => setFilterAttendance(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded text-slate-700 focus:outline-none focus:border-primary-600"
            >
              <option value="Todos">Asistencia: Todos</option>
              <option value="Inhabilitados">Inhabilitados (&lt;= 80%)</option>
              <option value="Habilitados">Habilitados (&gt; 80%)</option>
            </select>

            {/* Buscador por ID o Curso */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar ID o curso..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded focus:outline-none focus:border-primary-600"
              />
            </div>

            {/* Botón Exportar Resultados a CSV */}
            <button
              type="button"
              onClick={handleExportResultsCsv}
              disabled={!filteredRows.length}
              className="px-3.5 py-1.5 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded-lg flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <FileDown className="w-3.5 h-3.5" />
              Exportar Resultados a CSV
            </button>
          </div>
        </div>

        {/* Tabla de Resultados */}
        <div className="overflow-x-auto max-h-[540px]">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 text-slate-600 text-xs sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3 font-semibold">ID Estudiante</th>
                <th className="py-2.5 px-3 font-semibold">Periodo / Curso</th>
                <th className="py-2.5 px-3 font-semibold">Condición</th>
                <th className="py-2.5 px-3 font-semibold text-right">Asistencia %</th>
                <th className="py-2.5 px-3 font-semibold text-center">Ex. Orig. → Efectivo</th>
                <th className="py-2.5 px-3 font-semibold">Estado Pago</th>
                <th className="py-2.5 px-3 font-semibold text-center">Clase Predicha</th>
                <th className="py-2.5 px-3 font-semibold text-right">Confianza</th>
                <th className="py-2.5 px-3 font-semibold">Recomendación Tutoría SENATI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredRows.map((row) => {
                const isBlocked = !row.habilitado_examen_final;
                return (
                  <tr
                    key={`${row.id_estudiante}-${row.codigo_curso}-${row.row_index}`}
                    className={`hover:bg-slate-50 transition-colors ${
                      isBlocked ? 'bg-bajo-50/25' : ''
                    }`}
                  >
                    <td className="py-2.5 px-3 font-mono font-bold text-slate-900">
                      {row.id_estudiante}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-mono text-[11px] text-slate-500">
                        {row.periodo} | <strong className="text-slate-800">{row.codigo_curso}</strong>
                      </div>
                      <div className="text-slate-700 font-medium truncate max-w-[210px]">
                        {row.nombre_curso}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                        {row.condicion_alumno}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                      <span
                        className={`font-bold ${
                          isBlocked ? 'text-bajo-700' : 'text-alto-700'
                        }`}
                      >
                        {Number(row.porcentaje_asistencia).toFixed(1)}%
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums">
                      <span className="text-slate-600">
                        {Number(row.nota_examen_final_original).toFixed(1)}
                      </span>
                      <span className="mx-1.5 text-slate-400">→</span>
                      <span
                        className={`font-bold px-1.5 py-0.5 rounded ${
                          isBlocked
                            ? 'bg-bajo-100 text-bajo-800 border border-bajo-300'
                            : 'bg-alto-50 text-alto-800 border border-alto-200'
                        }`}
                      >
                        {Number(row.examen_final_efectivo).toFixed(1)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-700">
                      {row.estado_pago}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-lg border ${
                          CLASS_BADGES[row.predicted_class] || CLASS_BADGES.Medio
                        }`}
                      >
                        {row.predicted_class.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-800">
                      {(Number(row.confidence) * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-700 max-w-xs leading-snug">
                      {row.recommendation}
                    </td>
                  </tr>
                );
              })}
              {filteredRows.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-xs text-slate-500">
                    No se encontraron registros que coincidan con los filtros seleccionados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
