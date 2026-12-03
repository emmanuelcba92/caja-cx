import { isSameProf } from './profUtils.js';

const roles = [
  ['prof_1', 'showSecondary_1'],
  ['prof_2', 'showSecondary_2'],
  ['prof_3', 'showSecondary_3'],
  ['anestesista', 'showSecondaryAnes'],
];

export function professionalSettlement(entries, professional) {
  const rows = [];
  const seen = new Set();
  let totalPesos = 0;
  let totalDolares = 0;
  entries.forEach((entry, index) => {
    const isManual = Boolean(entry.isManualLiquidation || entry.paciente?.toLowerCase().includes('(liq. manual)'));
    const source = entry.isManualLiquidation ? 'manual' : 'caja';
    const identified = entry.id != null && String(entry.id).trim() !== '';
    const recordKey = JSON.stringify([source, identified ? String(entry.id) : null, identified ? null : index]);
    if (seen.has(recordKey)) return;
    seen.add(recordKey);
    let first = true;
    for (const [role, secondaryEnabled] of roles) {
      if (!isSameProf(entry[role], professional)) continue;
      for (const secondary of [false, true]) {
        if (secondary && !entry[secondaryEnabled]) continue;
        const suffix = secondary ? '_secondary' : '';
        const liqAmount = Number.parseFloat(entry[`liq_${role}${suffix}`]) || 0;
        if (!(liqAmount > 0) && !(isManual && !secondary)) continue;
        const liqCurrency = entry[`liq_${role}_currency${suffix}`] || 'ARS';
        const key = JSON.stringify([recordKey, role, entry[role], entry.fecha, secondary, liqCurrency, liqAmount, Boolean(entry.isTransfer)]);
        rows.push({ ...entry, key, recordKey, identified, isManual, isTransfer: Boolean(entry.isTransfer),
          displayName: isManual ? entry.paciente?.replace(/\s*\(\s*Liq\.?\s*Manual\s*\)/gi, '').trim() : entry.paciente,
          cobroPesos: first ? Number.parseFloat(entry.pesos) || 0 : 0,
          cobroDolares: first ? Number.parseFloat(entry.dolares) || 0 : 0,
          liqAmount, liqCurrency });
        first = false;
        if (!entry.isTransfer) {
          if (liqCurrency === 'USD') totalDolares += liqAmount;
          else totalPesos += liqAmount;
        }
      }
    }
  });
  rows.sort((a, b) => Number(a.isManual) - Number(b.isManual));
  return { rows, totalPesos, totalDolares };
}

export function settlementGroups(rows) {
  const groups = new Map();
  for (const row of rows) {
    if (!groups.has(row.recordKey)) groups.set(row.recordKey, { ...row, components: [] });
    groups.get(row.recordKey).components.push(row);
  }
  return Array.from(groups.values(), group => ({
    ...group,
    key: JSON.stringify(group.components.map(component => component.key)),
  }));
}
