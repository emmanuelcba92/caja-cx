import ExcelJS from 'exceljs';
import fileSaver from 'file-saver';

/**
 * Normaliza una fecha a formato YYYY-MM-DD si es válida.
 * @param {string} value
 * @returns {string}
 */
export function normalizeSurgeryDate(value) {
  if (!value || typeof value !== 'string') return '';
  const trimmed = value.trim();
  const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const dmyMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmyMatch) return `${dmyMatch[3]}-${dmyMatch[2]}-${dmyMatch[1]}`;
  return '';
}

/**
 * Convierte un horario (ej. "08:30", "8:00 hs") a minutos desde medianoche para ordenar cronológicamente.
 * Los registros sin horario válido se ubican al final del día.
 * @param {string} timeStr
 * @returns {number}
 */
export function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return Number.MAX_SAFE_INTEGER;
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return Number.MAX_SAFE_INTEGER;
  }
  return hours * 60 + minutes;
}

/**
 * Determina si un registro corresponde a un estudio bajo anestesia y debe excluirse.
 * @param {object} surgery
 * @returns {boolean}
 */
export function isStudyRecord(surgery) {
  if (!surgery) return false;
  return String(surgery.tipoProcedimiento || '').trim().toUpperCase() === 'ESTUDIO' || Boolean(surgery.estudioBajoAnestesia);
}

/**
 * Filtra, deduplica y ordena cronológicamente las cirugías autorizadas dentro del rango [fechaDesde, fechaHasta].
 * @param {Array<object>} surgeries
 * @param {string} fechaDesde - Formato YYYY-MM-DD
 * @param {string} fechaHasta - Formato YYYY-MM-DD
 * @returns {Array<object>}
 */
export function selectAuthorizedSurgeriesForExport(surgeries, fechaDesde, fechaHasta) {
  if (!Array.isArray(surgeries) || !fechaDesde || !fechaHasta || fechaDesde > fechaHasta) {
    return [];
  }

  const seenIds = new Set();
  const filtered = [];

  for (const s of surgeries) {
    if (!s) continue;

    // Excluir estudios
    if (isStudyRecord(s)) continue;

    // Únicamente estado actual Autorizado
    const estado = String(s.estado || '').trim().toUpperCase();
    if (estado !== 'AUTORIZADA' || s.suspendida) continue;

    // Fecha programada de cirugía dentro del rango inclusivo
    const fecha = normalizeSurgeryDate(s.fecha || s.fechaCirugia || '');
    if (!fecha || fecha < fechaDesde || fecha > fechaHasta) continue;

    // Una fila por cirugía, sin duplicados
    if (s.id !== undefined && s.id !== null && s.id !== '') {
      const idKey = String(s.id);
      if (seenIds.has(idKey)) continue;
      seenIds.add(idKey);
    }

    filtered.push({
      ...s,
      _normalizedFecha: fecha,
      _timeMinutes: parseTimeToMinutes(s.horaInicio || s.horaCirugia || ''),
    });
  }

  // Ordenar cronológicamente por fecha y horario
  filtered.sort((a, b) => {
    const dateCmp = a._normalizedFecha.localeCompare(b._normalizedFecha);
    if (dateCmp !== 0) return dateCmp;
    return a._timeMinutes - b._timeMinutes;
  });

  return filtered;
}

/**
 * Construye el nombre de archivo requerido: Cirugias_Autorizadas_DESDE_HASTA.xlsx
 * @param {string} fechaDesde
 * @param {string} fechaHasta
 * @returns {string}
 */
export function buildAuthorizedSurgeriesFilename(fechaDesde, fechaHasta) {
  return `Cirugias_Autorizadas_${fechaDesde}_${fechaHasta}.xlsx`;
}

/**
 * Formatea una fecha YYYY-MM-DD a DD/MM/YYYY para mostrar en Excel.
 * @param {string} value
 * @returns {string}
 */
export function formatDateForExcel(value) {
  const normalized = normalizeSurgeryDate(value);
  if (!normalized) return '';
  const [y, m, d] = normalized.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Genera el workbook ExcelJS con las 5 columnas requeridas y formato destacado.
 * @param {Array<object>} authorizedSurgeries
 * @returns {Promise<ExcelJS.Workbook>}
 */
export async function buildAuthorizedSurgeriesWorkbook(authorizedSurgeries) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Cirugías Autorizadas');

  worksheet.columns = [
    { header: 'Fecha', key: 'fecha', width: 15 },
    { header: 'Paciente', key: 'paciente', width: 34 },
    { header: 'Obra social', key: 'obraSocial', width: 26 },
    { header: 'Profesional', key: 'profesional', width: 30 },
    { header: 'Observaciones', key: 'observaciones', width: 52 },
  ];

  const thinBorder = {
    top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
  };

  const headerBorder = {
    top: { style: 'thin', color: { argb: 'FF1E3A8A' } },
    left: { style: 'thin', color: { argb: 'FF1E3A8A' } },
    bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
    right: { style: 'thin', color: { argb: 'FF1E3A8A' } },
  };

  const headerRow = worksheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    cell.border = headerBorder;
  });

  authorizedSurgeries.forEach((s, index) => {
    const row = worksheet.addRow({
      fecha: formatDateForExcel(s._normalizedFecha || s.fecha || s.fechaCirugia || ''),
      paciente: String(s.paciente || '').trim(),
      obraSocial: String(s.obraSocial || '').trim(),
      profesional: String(s.nombreProfesional || s.profesional || '').trim(),
      observaciones: '',
    });

    row.height = 22;
    const isEven = index % 2 === 1;

    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { size: 10, color: { argb: 'FF0F172A' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true, indent: 1 };
      cell.border = thinBorder;
      if (isEven) {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF8FAFC' },
        };
      }
    });
  });

  return workbook;
}

/**
 * Exporta a Excel las cirugías autorizadas del período y dispara la descarga.
 * @param {Array<object>} surgeries
 * @param {string} fechaDesde
 * @param {string} fechaHasta
 * @returns {Promise<{ exported: boolean, count: number, filename?: string }>}
 */
export async function exportAuthorizedSurgeriesToExcel(surgeries, fechaDesde, fechaHasta) {
  const selected = selectAuthorizedSurgeriesForExport(surgeries, fechaDesde, fechaHasta);
  if (selected.length === 0) {
    return { exported: false, count: 0 };
  }

  const workbook = await buildAuthorizedSurgeriesWorkbook(selected);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const filename = buildAuthorizedSurgeriesFilename(fechaDesde, fechaHasta);
  const saveAs = fileSaver?.saveAs || fileSaver;
  saveAs(blob, filename);

  return { exported: true, count: selected.length, filename };
}
