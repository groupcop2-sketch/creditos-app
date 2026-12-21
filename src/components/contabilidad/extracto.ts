/** Lectura de extractos bancarios en CSV (o pegados desde Excel): separador, fechas y valores en formato colombiano. */

export function leerCsv(texto: string): string[][] {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  if (!lineas.length) return [];
  const primera = lineas[0];
  const sep = ['\t', ';', ',', '|'].map((s) => [s, primera.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  return lineas.map((l) => {
    const celdas: string[] = [];
    let actual = '';
    let comillas = false;
    for (let i = 0; i < l.length; i++) {
      const ch = l[i];
      if (ch === '"') {
        if (comillas && l[i + 1] === '"') { actual += '"'; i++; } else comillas = !comillas;
      } else if (ch === sep && !comillas) { celdas.push(actual.trim()); actual = ''; } else actual += ch;
    }
    celdas.push(actual.trim());
    return celdas;
  });
}

/** 31/12/2026, 31-12-26, 2026-12-31 o 2026/12/31 → "2026-12-31"; null si no es una fecha válida. */
export function leerFecha(texto: string): string | null {
  const t = texto.trim().slice(0, 10);
  let m = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/.exec(t);
  let [y, mo, d] = m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
  if (!m) {
    m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(t);
    if (!m) return null;
    [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3].length === 2 ? `20${m[3]}` : m[3])];
  }
  const f = new Date(Date.UTC(y, mo - 1, d));
  if (f.getUTCFullYear() !== y || f.getUTCMonth() !== mo - 1 || f.getUTCDate() !== d) return null;
  return f.toISOString().slice(0, 10);
}

/**
 * "$ 1.234.567,89", "1,234,567.89", "-15.000", "(15.000)" o "15.000-" → número; null si no es un valor.
 * Con un solo tipo de separador, un último grupo de 3 dígitos es de miles (los extractos en pesos rara vez traen 3 decimales).
 */
export function leerValor(texto: string): number | null {
  let t = texto.trim().replace(/[$\s]|COP/gi, '');
  if (!t) return null;
  let negativo = false;
  if (/^\(.*\)$/.test(t)) { negativo = true; t = t.slice(1, -1); }
  if (t.endsWith('-')) { negativo = true; t = t.slice(0, -1); }
  if (t.startsWith('-')) { negativo = !negativo; t = t.slice(1); }
  if (!/^[\d.,]+$/.test(t)) return null;
  const punto = t.lastIndexOf('.');
  const coma = t.lastIndexOf(',');
  let decimal: '.' | ',' | null = null;
  if (punto >= 0 && coma >= 0) decimal = punto > coma ? '.' : ',';
  else if (punto >= 0 || coma >= 0) {
    const sep = punto >= 0 ? '.' : ',';
    const partes = t.split(sep);
    decimal = partes.length === 2 && partes[1].length !== 3 ? sep : null;
  }
  const limpio = decimal ? t.split(decimal).map((p, i, arr) => (i < arr.length - 1 ? p.replace(/[.,]/g, '') : p)).join('.') : t.replace(/[.,]/g, '');
  const n = Number(limpio);
  return Number.isFinite(n) ? (negativo ? -n : n) : null;
}

export type Mapeo = { fecha: number; descripcion: number; referencia: number | null; valor: number | null; entradas: number | null; salidas: number | null };

/** Adivina las columnas por el encabezado. */
export function adivinarMapeo(encabezado: string[]): Mapeo {
  const n = encabezado.map((h) => h.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
  const col = (...claves: string[]) => { const i = n.findIndex((h) => claves.some((k) => h.includes(k))); return i >= 0 ? i : null; };
  return {
    fecha: col('fecha') ?? 0,
    descripcion: col('descrip', 'concepto', 'detalle', 'transacc') ?? 1,
    referencia: col('referencia', 'documento', 'ref'),
    entradas: col('credito', 'abono', 'entrada', 'deposito', 'consignac'),
    salidas: col('debito', 'cargo', 'salida', 'retiro'),
    valor: col('valor', 'monto', 'importe')
  };
}

export type FilaExtracto = { fecha: string; descripcion: string; referencia?: string; valor: number };

/** Convierte las filas (sin encabezado) con el mapeo; devuelve las válidas y los errores por fila. */
export function filasExtracto(filas: string[][], m: Mapeo) {
  const lineas: FilaExtracto[] = [];
  const errores: string[] = [];
  filas.forEach((f, i) => {
    const fila = i + 2; // +1 encabezado, +1 base 1
    const fecha = leerFecha(f[m.fecha] ?? '');
    let valor: number | null;
    if (m.valor !== null) valor = leerValor(f[m.valor] ?? '');
    else {
      const e = m.entradas !== null ? leerValor(f[m.entradas] ?? '') ?? 0 : 0;
      const s = m.salidas !== null ? leerValor(f[m.salidas] ?? '') ?? 0 : 0;
      valor = Math.abs(e) - Math.abs(s);
    }
    if (!fecha) { errores.push(`Fila ${fila}: fecha inválida (${f[m.fecha] ?? ''})`); return; }
    if (valor === null || Math.round(valor * 100) === 0) { errores.push(`Fila ${fila}: sin valor`); return; }
    lineas.push({
      fecha, valor: Math.round(valor * 100) / 100,
      descripcion: (f[m.descripcion] || 'Sin descripción').slice(0, 300),
      ...(m.referencia !== null && f[m.referencia] ? { referencia: f[m.referencia].slice(0, 60) } : {})
    });
  });
  return { lineas, errores };
}
