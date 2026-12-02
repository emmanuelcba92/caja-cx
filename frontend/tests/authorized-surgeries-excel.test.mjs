import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  selectAuthorizedSurgeriesForExport,
  buildAuthorizedSurgeriesFilename,
  buildAuthorizedSurgeriesWorkbook,
  exportAuthorizedSurgeriesToExcel,
} from '../src/utils/authorizedSurgeriesExcel.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, '..');

test('selectAuthorizedSurgeriesForExport filtra por fecha programada inclusiva, estado AUTORIZADA, excluye estudios, deduplica y ordena cronológicamente', () => {
  const sampleSurgeries = [
    // Incluida: boundary fechaDesde, hora 14:30
    {
      id: 's1',
      fecha: '2026-12-01',
      fechaSolicitud: '2026-11-20',
      horaInicio: '14:30',
      estado: 'AUTORIZADA',
      tipoProcedimiento: 'CIRUGIA',
      estudioBajoAnestesia: false,
      paciente: 'Pérez, Juan',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
    // Duplicada por id: debe ignorarse
    {
      id: 's1',
      fecha: '2026-12-01',
      horaInicio: '14:30',
      estado: 'AUTORIZADA',
      tipoProcedimiento: 'CIRUGIA',
      paciente: 'Pérez, Juan',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
    // Incluida: boundary fechaDesde, hora 8:15 (antes que 14:30)
    {
      id: 's2',
      fecha: '2026-12-01',
      horaInicio: '8:15',
      estado: 'AUTORIZADA',
      tipoProcedimiento: 'CIRUGIA',
      paciente: 'López, María',
      obraSocial: 'Swiss Medical',
      nombreProfesional: 'Dra. Díaz',
    },
    // Incluida: boundary fechaHasta, sin horario (va al final del día)
    {
      id: 's3',
      fecha: '2026-12-05',
      horaInicio: '',
      estado: 'AUTORIZADA',
      tipoProcedimiento: 'CIRUGIA',
      paciente: 'Ruiz, Carlos',
      obraSocial: 'PAMI',
      nombreProfesional: 'Dr. Silva',
    },
    // Incluida: boundary fechaHasta, hora 09:00 (antes que s3)
    {
      id: 's4',
      fecha: '2026-12-05',
      horaInicio: '09:00',
      estado: 'AUTORIZADA',
      paciente: 'Acosta, Ana',
      obraSocial: 'IOMA',
      nombreProfesional: 'Dr. Vega',
    },
    // Excluida: estudio por tipoProcedimiento
    {
      id: 'e1',
      fecha: '2026-12-02',
      horaInicio: '10:00',
      estado: 'AUTORIZADA',
      tipoProcedimiento: 'ESTUDIO',
      estudioBajoAnestesia: true,
      paciente: 'Estudio Uno',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
    // Excluida: estudio por flag estudioBajoAnestesia aunque tipoProcedimiento falte
    {
      id: 'e2',
      fecha: '2026-12-03',
      horaInicio: '10:00',
      estado: 'AUTORIZADA',
      estudioBajoAnestesia: true,
      paciente: 'Estudio Dos',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
    // Excluida: otros estados
    {
      id: 'x1',
      fecha: '2026-12-02',
      horaInicio: '09:00',
      estado: 'ENVIADA',
      tipoProcedimiento: 'CIRUGIA',
      paciente: 'Estado Enviada',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
    {
      id: 'x2',
      fecha: '2026-12-02',
      horaInicio: '09:00',
      estado: 'CODIFICADA',
      tipoProcedimiento: 'CIRUGIA',
      paciente: 'Estado Codificada',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
    {
      id: 'x3',
      fecha: '2026-12-02',
      horaInicio: '09:00',
      estado: 'CANCELADA',
      tipoProcedimiento: 'CIRUGIA',
      paciente: 'Estado Cancelada',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
    // Excluida: fuera de rango (fecha programada fuera aunque fechaSolicitud esté dentro)
    {
      id: 'x4',
      fecha: '2026-12-06',
      fechaSolicitud: '2026-12-02',
      horaInicio: '08:00',
      estado: 'AUTORIZADA',
      tipoProcedimiento: 'CIRUGIA',
      paciente: 'Fuera de Rango',
      obraSocial: 'OSDE',
      nombreProfesional: 'Dr. Gómez',
    },
  ];

  const result = selectAuthorizedSurgeriesForExport(sampleSurgeries, '2026-12-01', '2026-12-05');
  assert.deepEqual(
    result.map((s) => s.id),
    ['s2', 's1', 's4', 's3'],
  );
});

test('buildAuthorizedSurgeriesWorkbook genera exclusivamente las 5 columnas requeridas (Fecha, Paciente, Obra social, Profesional, Observaciones), Observaciones vacía, encabezados destacados y bordes', async () => {
  const rows = [
    {
      id: 's1',
      fecha: '2026-12-01',
      paciente: 'López, María',
      obraSocial: 'Swiss Medical',
      nombreProfesional: 'Dra. Díaz',
      observacionesGestion: 'No debe aparecer',
      notasDoctor: 'Tampoco debe aparecer',
    },
  ];

  const workbook = await buildAuthorizedSurgeriesWorkbook(rows);
  const ws = workbook.worksheets[0];

  assert.equal(ws.columnCount, 5);
  assert.deepEqual(ws.getRow(1).values.slice(1, 6), [
    'Fecha',
    'Paciente',
    'Obra social',
    'Profesional',
    'Observaciones',
  ]);

  // Encabezado destacado
  const headerCell = ws.getRow(1).getCell(1);
  assert.equal(headerCell.font?.bold, true);
  assert.ok(headerCell.fill?.fgColor?.argb);
  assert.ok(headerCell.border?.bottom?.style);

  // Columna Observaciones con mayor ancho
  const w1 = ws.getColumn(1).width;
  const w2 = ws.getColumn(2).width;
  const w3 = ws.getColumn(3).width;
  const w4 = ws.getColumn(4).width;
  const w5 = ws.getColumn(5).width;
  assert.ok(w5 > w1 && w5 > w2 && w5 > w3 && w5 > w4);

  // Fila de datos y Observaciones completamente vacía
  const dataRow = ws.getRow(2);
  assert.deepEqual(dataRow.values.slice(1, 6), [
    '01/12/2026',
    'López, María',
    'Swiss Medical',
    'Dra. Díaz',
    '',
  ]);
  assert.ok(dataRow.getCell(5).border?.top?.style);
  assert.ok(dataRow.getCell(5).border?.bottom?.style);
});

test('buildAuthorizedSurgeriesFilename cumple el formato Cirugias_Autorizadas_DESDE_HASTA.xlsx', () => {
  assert.equal(
    buildAuthorizedSurgeriesFilename('2026-12-01', '2026-12-15'),
    'Cirugias_Autorizadas_2026-12-01_2026-12-15.xlsx',
  );
});

test('exportAuthorizedSurgeriesToExcel retorna exported: false cuando no hay cirugías autorizadas en el período', async () => {
  const result = await exportAuthorizedSurgeriesToExcel(
    [{ id: '1', fecha: '2026-12-01', estado: 'ENVIADA', tipoProcedimiento: 'CIRUGIA' }],
    '2026-12-01',
    '2026-12-05',
  );
  assert.deepEqual(result, { exported: false, count: 0 });
});

test('SurgeryApp.jsx y ExportAuthorizedExcelModal.jsx integran el botón en Gestión junto a Grilla Quirófano y las opciones del modal', () => {
  const appSource = fs.readFileSync(path.join(FRONTEND_DIR, 'src', 'SurgeryApp.jsx'), 'utf8');
  const modalSource = fs.readFileSync(
    path.join(FRONTEND_DIR, 'src', 'components', 'ExportAuthorizedExcelModal.jsx'),
    'utf8',
  );

  assert.match(appSource, /currentTab === 'Gestión'/);
  assert.match(appSource, /Grilla Quirófano/);
  assert.match(appSource, /Exportar Excel/);
  assert.match(appSource, /<ExportAuthorizedExcelModal/);

  assert.match(modalSource, /Fecha desde/);
  assert.match(modalSource, /Fecha hasta/);
  assert.match(modalSource, /Descargar Excel/);
  assert.match(modalSource, /Cancelar/);
  assert.match(modalSource, /No existen cirugías autorizadas en el período seleccionado\./);
});
