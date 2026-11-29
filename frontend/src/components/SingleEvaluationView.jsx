import React, { useState, useEffect } from 'react';
import {
  UserCheck,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  BookOpen,
  Briefcase,
  Clock,
  CreditCard,
  Play,
  RotateCcw,
  FileCheck,
  Activity,
  ChevronRight,
  Layers,
  Award,
  Sliders,
} from 'lucide-react';
import { predictSingleStudent } from '../services/api';

export const SENATI_PRESET_PROFILES = [
  {
    id: 'riesgo_inasistencia',
    title: '1. Caso Riesgo por Inasistencia (<= 80%)',
    subtitle: 'Asistencia 76.5% | Examen Final 15.0 pasa a 0.0 efectivo',
    badge: 'Riesgo Regla <= 80%',
    badgeStyle: 'bg-bajo-50 text-bajo-800 border-bajo-200',
    data: {
      id_estudiante: 'EST_03350',
      periodo: '2026-1',
      codigo_curso: 'TI-305',
      nombre_curso: 'Redes Industriales y Ciberseguridad',
      edad: 20,
      semestre: 4,
      condicion_alumno: 'Regular',
      modalidad_formacion: 'Dual',
      turno: 'Mañana',
      antecedentes_academicos: 'Sin_observaciones',
      trabaja_actualmente: 'Si',
      tipo_jornada_laboral: 'Part_time',
      cambio_turno_o_grupo: 'No',
      prom_evaluaciones: 13.5,
      nota_entregables: 13.8,
      nota_empresa: 14.2,
      nota_actitudes: 14.0,
      nota_participacion: 13.5,
      nota_examen_final: 15.0,
      sesiones_programadas: 24,
      porcentaje_asistencia: 76.5,
      inasistencias_injustificadas: 5,
      inasistencias_justificadas: 1,
      tardanzas: 3,
      monto_total_ciclo: 2400.0,
      tiene_descuento: 'No',
      porcentaje_descuento: 0,
      monto_cuota_programada: 400.0,
      monto_pagado: 400.0,
      dias_retraso: 3,
      estado_pago: 'Al_dia',
      matricula_pagada: 'Si',
      medio_pago: 'Banca_Movil',
      presion_financiera_cuota: 'Media',
    },
  },
  {
    id: 'riesgo_academico_financiero',
    title: '2. Caso Riesgo Académico y Presión Financiera',
    subtitle: 'Asistencia 84.0% | Notas bajas (08-10) y atraso crítico en cuotas',
    badge: 'Riesgo Integral',
    badgeStyle: 'bg-bajo-50 text-bajo-800 border-bajo-200',
    data: {
      id_estudiante: 'EST_04510',
      periodo: '2026-1',
      codigo_curso: 'TI-205',
      nombre_curso: 'Ingeniería de Software y Base de Datos',
      edad: 22,
      semestre: 3,
      condicion_alumno: 'Repitente',
      modalidad_formacion: 'Presencial / Taller',
      turno: 'Tarde',
      antecedentes_academicos: 'Curso_desaprobado_previo',
      trabaja_actualmente: 'Si',
      tipo_jornada_laboral: 'Full_time',
      cambio_turno_o_grupo: 'Si',
      prom_evaluaciones: 8.8,
      nota_entregables: 9.2,
      nota_empresa: 10.0,
      nota_actitudes: 10.5,
      nota_participacion: 9.5,
      nota_examen_final: 9.4,
      sesiones_programadas: 20,
      porcentaje_asistencia: 84.0,
      inasistencias_injustificadas: 3,
      inasistencias_justificadas: 0,
      tardanzas: 5,
      monto_total_ciclo: 2520.0,
      tiene_descuento: 'No',
      porcentaje_descuento: 0,
      monto_cuota_programada: 420.0,
      monto_pagado: 150.0,
      dias_retraso: 31,
      estado_pago: 'Atraso_critico',
      matricula_pagada: 'Si',
      medio_pago: 'Agente_Bancario',
      presion_financiera_cuota: 'Alta',
    },
  },
  {
    id: 'rendimiento_medio_estable',
    title: '3. Caso Rendimiento Medio Estable',
    subtitle: 'Asistencia 88.0% | Notas 13-14 | Modalidad Dual regular',
    badge: 'Nivel Medio',
    badgeStyle: 'bg-medio-50 text-medio-800 border-medio-200',
    data: {
      id_estudiante: 'EST_01819',
      periodo: '2026-2',
      codigo_curso: 'IA-402',
      nombre_curso: 'Automatización Industrial y Control PLC',
      edad: 19,
      semestre: 4,
      condicion_alumno: 'Regular',
      modalidad_formacion: 'Dual',
      turno: 'Mañana',
      antecedentes_academicos: 'Sin_observaciones',
      trabaja_actualmente: 'No',
      tipo_jornada_laboral: 'No_aplica',
      cambio_turno_o_grupo: 'No',
      prom_evaluaciones: 13.2,
      nota_entregables: 13.6,
      nota_empresa: 14.0,
      nota_actitudes: 14.2,
      nota_participacion: 13.8,
      nota_examen_final: 13.5,
      sesiones_programadas: 24,
      porcentaje_asistencia: 88.0,
      inasistencias_injustificadas: 1,
      inasistencias_justificadas: 1,
      tardanzas: 1,
      monto_total_ciclo: 2280.0,
      tiene_descuento: 'No',
      porcentaje_descuento: 0,
      monto_cuota_programada: 380.0,
      monto_pagado: 380.0,
      dias_retraso: 0,
      estado_pago: 'Al_dia',
      matricula_pagada: 'Si',
      medio_pago: 'Banca_Movil',
      presion_financiera_cuota: 'Baja',
    },
  },
  {
    id: 'alto_desempeno_dual',
    title: '4. Caso Alto Desempeño Dual',
    subtitle: 'Asistencia 96.0% | Notas 16-18 | Alumno Patrocinado',
    badge: 'Nivel Alto',
    badgeStyle: 'bg-alto-50 text-alto-800 border-alto-200',
    data: {
      id_estudiante: 'EST_00865',
      periodo: '2026-2',
      codigo_curso: 'IA-609',
      nombre_curso: 'Proyecto de Innovación Final en Empresa',
      edad: 21,
      semestre: 6,
      condicion_alumno: 'Patrocinado',
      modalidad_formacion: 'Dual',
      turno: 'Mañana',
      antecedentes_academicos: 'Sin_observaciones',
      trabaja_actualmente: 'Si',
      tipo_jornada_laboral: 'Part_time',
      cambio_turno_o_grupo: 'No',
      prom_evaluaciones: 16.8,
      nota_entregables: 17.4,
      nota_empresa: 18.0,
      nota_actitudes: 17.6,
      nota_participacion: 17.2,
      nota_examen_final: 17.5,
      sesiones_programadas: 30,
      porcentaje_asistencia: 96.0,
      inasistencias_injustificadas: 0,
      inasistencias_justificadas: 1,
      tardanzas: 0,
      monto_total_ciclo: 2600.0,
      tiene_descuento: 'Si',
      porcentaje_descuento: 20,
      monto_cuota_programada: 346.6,
      monto_pagado: 346.6,
      dias_retraso: 0,
      estado_pago: 'Al_dia',
      matricula_pagada: 'Si',
      medio_pago: 'Convenio_Empresa',
      presion_financiera_cuota: 'Baja',
    },
  },
];

const CLASS_STYLES = {
  Alto: {
    badge: 'bg-alto-50 text-alto-800 border-alto-200',
    headerBg: 'bg-alto-950/5 border-alto-200',
    barColor: '#12B76A',
    textColor: 'text-alto-800',
    label: 'Rendimiento Académico ALTO',
  },
  Medio: {
    badge: 'bg-medio-50 text-medio-800 border-medio-200',
    headerBg: 'bg-medio-950/5 border-medio-200',
    barColor: '#F4A91C',
    textColor: 'text-medio-800',
    label: 'Rendimiento Académico MEDIO',
  },
  Bajo: {
    badge: 'bg-bajo-50 text-bajo-800 border-bajo-200',
    headerBg: 'bg-bajo-950/5 border-bajo-200',
    barColor: '#F06B7C',
    textColor: 'text-bajo-800',
    label: 'Rendimiento Académico BAJO (Alerta de Riesgo)',
  },
};

export default function SingleEvaluationView({ selectedModel, activeModelInfo }) {
  const [activePresetId, setActivePresetId] = useState(SENATI_PRESET_PROFILES[0].id);
  const [formData, setFormData] = useState(SENATI_PRESET_PROFILES[0].data);
  const [prediction, setPrediction] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const asistenciaNum = Number(formData.porcentaje_asistencia || 0);
  const isAttendanceBlocked = asistenciaNum <= 80.0;
  const examenOriginalNum = Number(formData.nota_examen_final || 0);
  const examenEfectivoNum = isAttendanceBlocked ? 0.0 : examenOriginalNum;

  const executePrediction = async (payloadToRun, modelToUse) => {
    setIsLoading(true);
    try {
      const result = await predictSingleStudent(payloadToRun, modelToUse);
      setPrediction(result);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    executePrediction(formData, selectedModel);
  }, [selectedModel]);

  const handlePresetSelect = (preset) => {
    setActivePresetId(preset.id);
    setFormData(preset.data);
    executePrediction(preset.data, selectedModel);
  };

  const handleFieldChange = (field, rawValue, type = 'text') => {
    setFormData((prev) => {
      let value = rawValue;
      if (type === 'number') {
        value = rawValue === '' ? '' : Number(rawValue);
      }

      const next = { ...prev, [field]: value };

      // Regla de sincronización laboral requerida
      if (field === 'trabaja_actualmente' && value === 'No') {
        next.tipo_jornada_laboral = 'No_aplica';
      } else if (field === 'trabaja_actualmente' && value === 'Si' && prev.tipo_jornada_laboral === 'No_aplica') {
        next.tipo_jornada_laboral = 'Part_time';
      }

      // Regla de sincronización de descuento
      if (field === 'tiene_descuento' && value === 'No') {
        next.porcentaje_descuento = 0;
      }

      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    executePrediction(formData, selectedModel);
  };

  const currentClassStyle = CLASS_STYLES[prediction?.predicted_class] || CLASS_STYLES.Medio;

  return (
    <div className="space-y-6">
      {/* Selector de Perfiles de Prueba SENATI */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-soft p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-200">
          <div>
            <h2 className="text-sm font-bold  text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary-600" />
              Casos de ejemplo
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded-lg border border-slate-200 self-start sm:self-center">
            Escala 0–20
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3 mt-4">
          {SENATI_PRESET_PROFILES.map((preset) => {
            const isSelected = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetSelect(preset)}
                className={`text-left p-3.5 rounded-xl border transition-all flex flex-col justify-between ${
                  isSelected
                    ? 'bg-primary-600/[0.03] border-primary-600 ring-1 ring-primary-600'
                    : 'bg-slate-50/70 border-slate-200 hover:bg-white hover:border-slate-300'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-lg border ${preset.badgeStyle}`}>
                      {preset.badge}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">{preset.data.id_estudiante}</span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 leading-snug">{preset.title}</div>
                  <div className="text-[11px] text-slate-500 mt-1 leading-relaxed">{preset.subtitle}</div>
                </div>
                <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-medium text-primary-600">
                  <span>Cargar</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grilla Principal: Formulario 4 Bloques (Izquierda) + Panel Diagnóstico (Derecha) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Formulario Técnico (7 columnas en LG) */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-5">
          {/* BLOQUE 1: Perfil del Estudiante y Condición Académica */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden">
            <div className="bg-white border-b border-slate-100 text-slate-900 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserCheck className="w-4 h-4 text-primary-600" />
                <h3 className="text-sm font-semibold ">
                  Perfil del estudiante
                </h3>
              </div>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ID Estudiante</label>
                <input
                  type="text"
                  value={formData.id_estudiante}
                  onChange={(e) => handleFieldChange('id_estudiante', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Periodo Académico</label>
                <select
                  value={formData.periodo}
                  onChange={(e) => handleFieldChange('periodo', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="2026-1">2026-1</option>
                  <option value="2026-2">2026-2</option>
                  <option value="2025-2">2025-2</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Código de Curso</label>
                <input
                  type="text"
                  value={formData.codigo_curso}
                  onChange={(e) => handleFieldChange('codigo_curso', e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nombre de Unidad Didáctica / Curso</label>
                <input
                  type="text"
                  value={formData.nombre_curso}
                  onChange={(e) => handleFieldChange('nombre_curso', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Edad (15-60)</label>
                  <input
                    type="number"
                    min={15}
                    max={60}
                    value={formData.edad}
                    onChange={(e) => handleFieldChange('edad', e.target.value, 'number')}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Semestre (1-6)</label>
                  <select
                    value={formData.semestre}
                    onChange={(e) => handleFieldChange('semestre', e.target.value, 'number')}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  >
                    {[1, 2, 3, 4, 5, 6].map((s) => (
                      <option key={s} value={s}>Sem. {s}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Condición del Alumno</label>
                <select
                  value={formData.condicion_alumno}
                  onChange={(e) => handleFieldChange('condicion_alumno', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Regular">Regular</option>
                  <option value="Repitente">Repitente</option>
                  <option value="Patrocinado">Patrocinado</option>
                  <option value="Becado">Becado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Modalidad de Formación</label>
                <select
                  value={formData.modalidad_formacion}
                  onChange={(e) => handleFieldChange('modalidad_formacion', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Dual">Dual</option>
                  <option value="Presencial / Taller">Presencial / Taller</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Turno</label>
                <select
                  value={formData.turno}
                  onChange={(e) => handleFieldChange('turno', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Mañana">Mañana</option>
                  <option value="Tarde">Tarde</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Antecedentes Académicos</label>
                <select
                  value={formData.antecedentes_academicos}
                  onChange={(e) => handleFieldChange('antecedentes_academicos', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Sin_observaciones">Sin_observaciones</option>
                  <option value="Reingreso">Reingreso</option>
                  <option value="Curso_desaprobado_previo">Curso_desaprobado_previo</option>
                  <option value="Historial_irregular">Historial_irregular</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">¿Trabaja Actualmente?</label>
                <select
                  value={formData.trabaja_actualmente}
                  onChange={(e) => handleFieldChange('trabaja_actualmente', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="No">No</option>
                  <option value="Si">Si</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tipo Jornada Laboral</label>
                <select
                  value={formData.tipo_jornada_laboral}
                  disabled={formData.trabaja_actualmente === 'No'}
                  onChange={(e) => handleFieldChange('tipo_jornada_laboral', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <option value="No_aplica">No_aplica</option>
                  <option value="Part_time">Part_time</option>
                  <option value="Full_time">Full_time</option>
                  <option value="Rotativo">Rotativo</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cambio de Turno o Grupo</label>
                <select
                  value={formData.cambio_turno_o_grupo}
                  onChange={(e) => handleFieldChange('cambio_turno_o_grupo', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="No">No</option>
                  <option value="Si">Si</option>
                </select>
              </div>
            </div>
          </div>

          {/* BLOQUE 2: Evaluaciones Formativas y Empresa (Escala Vigesimal 0-20) */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden">
            <div className="bg-white border-b border-slate-100 text-slate-900 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-4 h-4 text-primary-600" />
                <h3 className="text-sm font-semibold ">
                  Notas
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400">Pesos oficiales</span>
            </div>

            <div className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Prom. Evaluaciones</label>
                    <span className="text-[11px] font-mono font-bold text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded-lg border border-primary-200">
                      Peso 10%
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={20}
                    value={formData.prom_evaluaciones}
                    onChange={(e) => handleFieldChange('prom_evaluaciones', e.target.value, 'number')}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Nota Entregables</label>
                    <span className="text-[11px] font-mono font-bold text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded-lg border border-primary-200">
                      Peso 30%
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={20}
                    value={formData.nota_entregables}
                    onChange={(e) => handleFieldChange('nota_entregables', e.target.value, 'number')}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Nota Empresa Dual</label>
                    <span className="text-[11px] font-mono font-bold text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded-lg border border-primary-200">
                      Peso 20%
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={20}
                    value={formData.nota_empresa}
                    onChange={(e) => handleFieldChange('nota_empresa', e.target.value, 'number')}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Nota Actitudes</label>
                    <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded-lg border border-slate-200">
                      Peso 5%
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={20}
                    value={formData.nota_actitudes}
                    onChange={(e) => handleFieldChange('nota_actitudes', e.target.value, 'number')}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Nota Participación</label>
                    <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 px-1.5 py-0.5 rounded-lg border border-slate-200">
                      Peso 5%
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={20}
                    value={formData.nota_participacion}
                    onChange={(e) => handleFieldChange('nota_participacion', e.target.value, 'number')}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Nota Examen Final</label>
                    <span className="text-[11px] font-mono font-bold text-slate-900 bg-medio-50 px-1.5 py-0.5 rounded-lg border border-medio-300">
                      Peso 30%
                    </span>
                  </div>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={20}
                    value={formData.nota_examen_final}
                    onChange={(e) => handleFieldChange('nota_examen_final', e.target.value, 'number')}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span>
                  Garantía Anti-Data Leakage: El promedio ponderado final no ingresa como variable predictora X al pipeline.
                </span>
                <span className="font-mono text-slate-700">
                  Examen Final Efectivo actual:{' '}
                  <strong className={isAttendanceBlocked ? 'text-bajo-700' : 'text-alto-700'}>
                    {examenEfectivoNum.toFixed(1)} / 20.0
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* BLOQUE 3: Asistencia, Puntualidad y Regla Habilitante (> 80%) */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden">
            <div className="bg-white border-b border-slate-100 text-slate-900 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-primary-600" />
                <h3 className="text-sm font-semibold ">
                  Asistencia (&gt; 80%)
                </h3>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sesiones Prog.</label>
                  <select
                    value={formData.sesiones_programadas}
                    onChange={(e) => handleFieldChange('sesiones_programadas', e.target.value, 'number')}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  >
                    <option value={16}>16 sesiones</option>
                    <option value={20}>20 sesiones</option>
                    <option value={24}>24 sesiones</option>
                    <option value={30}>30 sesiones</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">% Asistencia (0-100)</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={formData.porcentaje_asistencia}
                    onChange={(e) => handleFieldChange('porcentaje_asistencia', e.target.value, 'number')}
                    className={`w-full px-2.5 py-2 text-xs font-mono font-bold rounded-lg border focus:outline-none ${
                      isAttendanceBlocked
                        ? 'bg-bajo-50 border-bajo-400 text-bajo-900 focus:border-bajo-600'
                        : 'bg-alto-50/50 border-alto-400 text-alto-900 focus:border-alto-600'
                    }`}
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Faltas Injustif.</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={formData.inasistencias_injustificadas}
                    onChange={(e) => handleFieldChange('inasistencias_injustificadas', e.target.value, 'number')}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Faltas Justif.</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={formData.inasistencias_justificadas}
                    onChange={(e) => handleFieldChange('inasistencias_justificadas', e.target.value, 'number')}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tardanzas</label>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={formData.tardanzas}
                    onChange={(e) => handleFieldChange('tardanzas', e.target.value, 'number')}
                    className="w-full px-2.5 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    required
                  />
                </div>
              </div>

              {/* Control deslizable de asistencia en tiempo real */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-slate-700">
                    Umbral de asistencia
                  </span>
                  <span className="font-mono font-bold text-slate-800">{asistenciaNum.toFixed(1)}%</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={0.5}
                  value={Math.min(100, Math.max(50, asistenciaNum))}
                  onChange={(e) => handleFieldChange('porcentaje_asistencia', e.target.value, 'number')}
                  className="w-full accent-primary-600 cursor-pointer"
                />
                <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                  <span>50%</span>
                  <span className="text-bajo-700 font-bold">80%</span>
                  <span>100%</span>
                </div>
              </div>

              {/* Banner Dinámico en Tiempo Real */}
              {isAttendanceBlocked ? (
                <div className="p-4 rounded-xl bg-bajo-50 border-2 border-bajo-300 text-bajo-900 flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-bajo-700 shrink-0 mt-0.5" />
                  <div className="text-xs leading-relaxed">
                    <div className="font-bold tracking-wide text-bajo-800">
                      Sin habilitación de examen final
                    </div>
                    <p className="mt-1">
                      Asistencia <strong>{asistenciaNum.toFixed(1)}%</strong> (≤ 80%): el examen final cuenta como <strong>0.0</strong> en lugar de <strong>{examenOriginalNum.toFixed(1)}</strong>.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="p-3.5 rounded-xl bg-alto-50 border border-alto-200 text-alto-900 flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-alto-700 shrink-0" />
                  <div className="text-xs">
                    <span className="font-semibold">Habilitado para examen final</span> · asistencia <strong className="font-mono">{asistenciaNum.toFixed(1)}%</strong>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* BLOQUE 4: Situación Financiera y Cuotas del Ciclo */}
          <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden">
            <div className="bg-white border-b border-slate-100 text-slate-900 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <CreditCard className="w-4 h-4 text-primary-600" />
                <h3 className="text-sm font-semibold ">
                  Situación financiera
                </h3>
              </div>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monto Total Ciclo (S/)</label>
                <input
                  type="number"
                  step="10"
                  min={0}
                  value={formData.monto_total_ciclo}
                  onChange={(e) => handleFieldChange('monto_total_ciclo', e.target.value, 'number')}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Descuento</label>
                  <select
                    value={formData.tiene_descuento}
                    onChange={(e) => handleFieldChange('tiene_descuento', e.target.value)}
                    className="w-full px-2 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  >
                    <option value="No">No</option>
                    <option value="Si">Si</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">% Desc.</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    disabled={formData.tiene_descuento === 'No'}
                    value={formData.porcentaje_descuento}
                    onChange={(e) => handleFieldChange('porcentaje_descuento', e.target.value, 'number')}
                    className="w-full px-2 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Cuota Programada (S/)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={formData.monto_cuota_programada}
                  onChange={(e) => handleFieldChange('monto_cuota_programada', e.target.value, 'number')}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monto Pagado (S/)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={formData.monto_pagado}
                  onChange={(e) => handleFieldChange('monto_pagado', e.target.value, 'number')}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Días de Retraso</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  value={formData.dias_retraso}
                  onChange={(e) => handleFieldChange('dias_retraso', e.target.value, 'number')}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Estado de Pago</label>
                <select
                  value={formData.estado_pago}
                  onChange={(e) => handleFieldChange('estado_pago', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Al_dia">Al_dia</option>
                  <option value="Atraso_leve">Atraso_leve</option>
                  <option value="Atraso_critico">Atraso_critico</option>
                  <option value="Pendiente">Pendiente</option>
                  <option value="Becado_sin_cuota">Becado_sin_cuota</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Matrícula Pagada</label>
                <select
                  value={formData.matricula_pagada}
                  onChange={(e) => handleFieldChange('matricula_pagada', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Si">Si</option>
                  <option value="No">No</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Medio de Pago</label>
                <select
                  value={formData.medio_pago}
                  onChange={(e) => handleFieldChange('medio_pago', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Banca_Movil">Banca_Movil</option>
                  <option value="Agente_Bancario">Agente_Bancario</option>
                  <option value="Tarjeta">Tarjeta</option>
                  <option value="Convenio_Empresa">Convenio_Empresa</option>
                  <option value="Exonerado_Beca">Exonerado_Beca</option>
                  <option value="Sin_pago">Sin_pago</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Presión Financiera Cuota</label>
                <select
                  value={formData.presion_financiera_cuota}
                  onChange={(e) => handleFieldChange('presion_financiera_cuota', e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                >
                  <option value="Baja">Baja</option>
                  <option value="Media">Media</option>
                  <option value="Alta">Alta</option>
                </select>
              </div>
            </div>
          </div>

          {/* Botones de Acción del Formulario */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-soft">
            <button
              type="button"
              onClick={() => handlePresetSelect(SENATI_PRESET_PROFILES[0])}
              className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-300 flex items-center gap-2 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar
            </button>

            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-primary-600 hover:bg-primary-700 rounded shadow-soft flex items-center gap-2 transition-colors disabled:opacity-60"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              {isLoading ? 'Evaluando…' : 'Evaluar'}
            </button>
          </div>
        </form>

        {/* PANEL LATERAL DE DIAGNÓSTICO PREDICTIVO (5 columnas en LG) */}
        <div className="lg:col-span-5 space-y-5 lg:sticky lg:top-6">
          <div className="bg-white border border-slate-200 rounded-xl shadow-soft overflow-hidden">
            {/* Cabecera del Diagnóstico */}
            <div className="bg-white border-b border-slate-100 text-slate-900 px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary-600" />
                <h3 className="text-sm font-semibold ">
                  Resultado
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-500 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-200">
                {activeModelInfo?.name || selectedModel}
              </span>
            </div>

            {prediction && (
              <div className="p-5 space-y-5">
                {/* Tarjeta Principal de Clase Predicha y Confianza */}
                <div className={`p-4 rounded-xl border ${currentClassStyle.badge}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono  opacity-80 block">
                        Nivel predicho
                      </span>
                      <div className="text-2xl font-bold tracking-tight mt-0.5">
                        {prediction.predicted_class}
                      </div>
                      
                    </div>
                    <div className="text-right font-mono">
                      <span className="text-[10px]  opacity-75 block">Confianza</span>
                      <span className="text-2xl font-bold tabular-nums">
                        {(prediction.confidence * 100).toFixed(1)}%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Gráfico de Barras Horizontales de Probabilidades (Bajo, Medio, Alto) */}
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <h4 className="text-sm font-semibold text-slate-700">
                      Probabilidades
                    </h4>
                    <span className="text-[11px] font-mono text-slate-500">Suma = 100%</span>
                  </div>

                  <div className="space-y-2.5 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                    {[
                      { key: 'Bajo', label: 'Bajo', color: '#F06B7C', textClass: 'text-bajo-800' },
                      { key: 'Medio', label: 'Medio', color: '#F4A91C', textClass: 'text-medio-800' },
                      { key: 'Alto', label: 'Alto', color: '#12B76A', textClass: 'text-alto-800' },
                    ].map((row) => {
                      const pct = ((prediction.probabilities?.[row.key] || 0) * 100);
                      return (
                        <div key={row.key}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className={`font-semibold ${row.textClass}`}>{row.label}</span>
                            <span className="font-mono font-bold tabular-nums text-slate-800">
                              {pct.toFixed(1)}%
                            </span>
                          </div>
                          <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{ width: `${Math.min(100, Math.max(1, pct))}%`, backgroundColor: row.color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Auditoría de la Regla Habilitante de Asistencia (> 80%) */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="bg-slate-100 px-3.5 py-2 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-[11px] font-bold  text-slate-900">
                      Auditoría Regla Habilitante (&gt; 80% Asistencia)
                    </span>
                    <span
                      className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded-lg border ${
                        prediction.habilitado_examen_final
                          ? 'bg-alto-50 text-alto-800 border-alto-200'
                          : 'bg-bajo-50 text-bajo-800 border-bajo-200'
                      }`}
                    >
                      {prediction.habilitado_examen_final ? 'HABILITADO' : 'INHABILITADO (<= 80%)'}
                    </span>
                  </div>
                  <div className="p-3.5 grid grid-cols-3 gap-2 text-center bg-white">
                    <div className="p-2 rounded bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Asistencia Reg.</span>
                      <span className="text-sm font-mono font-bold text-slate-900">
                        {Number(prediction.porcentaje_asistencia).toFixed(1)}%
                      </span>
                    </div>
                    <div className="p-2 rounded bg-slate-50 border border-slate-200">
                      <span className="text-[10px] text-slate-500 block">Examen Original</span>
                      <span className="text-sm font-mono font-bold text-slate-700">
                        {Number(prediction.nota_examen_final_original).toFixed(1)}
                      </span>
                    </div>
                    <div
                      className={`p-2 rounded-lg border ${
                        prediction.habilitado_examen_final
                          ? 'bg-alto-50 border-alto-200 text-alto-900'
                          : 'bg-bajo-50 border-bajo-300 text-bajo-900'
                      }`}
                    >
                      <span className="text-[10px] font-semibold block">Examen Efectivo</span>
                      <span className="text-sm font-mono font-bold">
                        {Number(prediction.examen_final_efectivo).toFixed(1)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Factores de Riesgo / Fortaleza Detectados */}
                <div>
                  <h4 className="text-sm font-semibold text-slate-700 mb-2">
                    Factores clave
                  </h4>
                  <div className="space-y-2">
                    {(prediction.factors || []).map((factor, index) => {
                      const isCritical = factor.type === 'critical' || factor.type === 'risk';
                      const isPositive = factor.type === 'positive';
                      return (
                        <div
                          key={index}
                          className={`p-3 rounded-lg border text-xs ${
                            isCritical
                              ? 'bg-bajo-50/70 border-bajo-200 text-bajo-900'
                              : isPositive
                                ? 'bg-alto-50/70 border-alto-200 text-alto-900'
                                : 'bg-medio-50/70 border-medio-200 text-medio-900'
                          }`}
                        >
                          <div className="font-bold flex items-center gap-1.5">
                            {isCritical ? (
                              <ShieldAlert className="w-3.5 h-3.5 text-bajo-700 shrink-0" />
                            ) : isPositive ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-alto-700 shrink-0" />
                            ) : (
                              <AlertTriangle className="w-3.5 h-3.5 text-medio-700 shrink-0" />
                            )}
                            <span>{factor.title}</span>
                          </div>
                          <p className="mt-1 text-[11px] opacity-90 leading-relaxed">{factor.detail}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Recomendación */}
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                  <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-200">
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-primary-600" />
                      <h4 className="text-sm font-semibold text-slate-900">
                        Recomendación
                      </h4>
                    </div>
                  </div>
                  <div className="text-sm font-semibold text-primary-800 mb-1">
                    {prediction.pedagogical_plan?.priority}
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-3">
                    {prediction.pedagogical_plan?.summary}
                  </p>
                  <ul className="space-y-1.5">
                    {(prediction.pedagogical_plan?.actions || []).map((action, idx) => (
                      <li key={idx} className="text-xs text-slate-800 flex items-start gap-2">
                        <span className="font-mono font-bold text-primary-600 select-none">{idx + 1}.</span>
                        <span className="leading-snug">{action}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 pt-2.5 border-t border-slate-200/80 text-[10px] text-slate-500">
                    Orientativo; no constituye sanción automática.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
