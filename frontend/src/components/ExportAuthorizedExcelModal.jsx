import React, { useState } from 'react';
import { FileSpreadsheet, Download, Calendar, AlertTriangle, X } from 'lucide-react';
import { exportAuthorizedSurgeriesToExcel } from '../utils/authorizedSurgeriesExcel';

const getTodayLocalDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function ExportAuthorizedExcelModal({ surgeries, defaultDate, onClose }) {
  const initialDate = defaultDate || getTodayLocalDate();
  const [fechaDesde, setFechaDesde] = useState(initialDate);
  const [fechaHasta, setFechaHasta] = useState(initialDate);
  const [notice, setNotice] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const handleDownload = async (e) => {
    e.preventDefault();
    setNotice('');

    if (!fechaDesde || !fechaHasta) {
      setNotice('Seleccioná tanto la fecha desde como la fecha hasta.');
      return;
    }

    if (fechaDesde > fechaHasta) {
      setNotice('La fecha desde no puede ser posterior a la fecha hasta.');
      return;
    }

    setIsExporting(true);
    try {
      const result = await exportAuthorizedSurgeriesToExcel(surgeries, fechaDesde, fechaHasta);
      if (!result.exported) {
        setNotice('No existen cirugías autorizadas en el período seleccionado.');
        return;
      }
      onClose();
    } catch (err) {
      console.error('Error al exportar cirugías autorizadas a Excel:', err);
      setNotice('No se pudo generar el archivo Excel. Intentá nuevamente.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-[var(--bg-card)] rounded-3xl shadow-2xl w-full max-w-md overflow-hidden border border-[var(--border-main)]"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-excel-modal-title"
      >
        <div className="px-6 py-4 border-b border-[var(--border-main)] flex items-center justify-between bg-[var(--bg-secondary)]/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-xl border border-emerald-500/20">
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h3 id="export-excel-modal-title" className="font-black text-[var(--text-main)] text-base">
                Exportar Cirugías Autorizadas
              </h3>
              <p className="text-xs text-[var(--text-sub)] font-medium">
                Seleccioná el rango de fechas programadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--text-sub)] hover:text-[var(--text-main)] hover:bg-[var(--bg-secondary)] transition-colors"
            title="Cerrar"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleDownload} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="export-fecha-desde"
                className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--text-sub)]"
              >
                <Calendar size={12} />
                <span>Fecha desde</span>
              </label>
              <input
                id="export-fecha-desde"
                type="date"
                value={fechaDesde}
                onChange={(e) => {
                  setFechaDesde(e.target.value);
                  if (notice) setNotice('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-secondary)] text-xs font-bold text-[var(--text-main)] outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:bg-[var(--bg-card)] transition-all"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="export-fecha-hasta"
                className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--text-sub)]"
              >
                <Calendar size={12} />
                <span>Fecha hasta</span>
              </label>
              <input
                id="export-fecha-hasta"
                type="date"
                value={fechaHasta}
                onChange={(e) => {
                  setFechaHasta(e.target.value);
                  if (notice) setNotice('');
                }}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-secondary)] text-xs font-bold text-[var(--text-main)] outline-none focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-600 focus:bg-[var(--bg-card)] transition-all"
                required
              />
            </div>
          </div>

          {notice && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold"
            >
              <AlertTriangle size={16} className="shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border-main)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isExporting}
              className="px-4 py-2.5 rounded-xl bg-[var(--bg-secondary)] hover:bg-[var(--hover-main)] text-[var(--text-main)] border border-[var(--border-main)] text-xs font-black uppercase tracking-wider transition-all disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isExporting}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-emerald-500/20 active:scale-95 transition-all disabled:opacity-50"
            >
              <Download size={14} />
              <span>{isExporting ? 'Generando...' : 'Descargar Excel'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
