/** Reads the first sheet of an .xlsx in the browser (it is a zip of XML files) as ';' text, one line per Excel row. */
const LIMITE = 20_000_000;

async function descomprimir(datos: Uint8Array<ArrayBuffer>) {
  const lector = new Blob([datos]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder();
  let texto = '', total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) return texto + decoder.decode();
    total += value.length;
    if (total > LIMITE) { await lector.cancel(); throw new Error('El archivo de Excel es demasiado grande'); }
    texto += decoder.decode(value, { stream: true });
  }
}

async function abrirZip(buffer: ArrayBuffer) {
  const v = new DataView(buffer);
  let fin = buffer.byteLength - 22;
  while (fin >= 0 && v.getUint32(fin, true) !== 0x06054b50) fin--;
  if (fin < 0) throw new Error('El archivo no es un Excel válido o tiene contraseña. Guárdalo como .xlsx sin contraseña.');
  const entradas = new Map<string, { metodo: number; tamano: number; inicio: number }>();
  for (let i = 0, p = v.getUint32(fin + 16, true); i < v.getUint16(fin + 10, true); i++) {
    const largo = v.getUint16(p + 28, true);
    entradas.set(new TextDecoder().decode(new Uint8Array(buffer, p + 46, largo)), { metodo: v.getUint16(p + 10, true), tamano: v.getUint32(p + 20, true), inicio: v.getUint32(p + 42, true) });
    p += 46 + largo + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return async (nombre: string) => {
    const e = entradas.get(nombre);
    if (!e) return null;
    const datos = new Uint8Array(buffer, e.inicio + 30 + v.getUint16(e.inicio + 26, true) + v.getUint16(e.inicio + 28, true), e.tamano);
    const xml = e.metodo === 0 ? new TextDecoder().decode(datos) : await descomprimir(datos);
    return new DOMParser().parseFromString(xml, 'application/xml');
  };
}

const hijos = (n: Document | Element | null | undefined, tag: string) => Array.from(n?.getElementsByTagNameNS('*', tag) ?? []);
// Rich text comes in several <t>; <rPh> is phonetic help, not content.
const textoDe = (n: Element) => hijos(n, 't').filter((t) => (t.parentNode as Element).localName !== 'rPh').map((t) => t.textContent ?? '').join('');
const columna = (ref: string) => [...ref.replace(/\d/g, '')].reduce((n, l) => n * 26 + l.charCodeAt(0) - 64, 0) - 1;

export async function xlsxATexto(buffer: ArrayBuffer) {
  const leer = await abrirZip(buffer);
  const libro = await leer('xl/workbook.xml');
  const rid = hijos(libro, 'sheet').find((s) => (s.getAttribute('state') ?? 'visible') === 'visible')?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const destino = hijos(await leer('xl/_rels/workbook.xml.rels'), 'Relationship').find((r) => r.getAttribute('Id') === rid)?.getAttribute('Target');
  const hoja = destino ? await leer(destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`) : null;
  if (!hoja) throw new Error('No se pudo leer la primera hoja del Excel. Guárdalo como .xlsx o CSV y súbelo de nuevo.');
  const compartidos = hijos(await leer('xl/sharedStrings.xml'), 'si').map(textoDe);

  // Dates are plain numbers; only the cell style says they are dates.
  const estilos = await leer('xl/styles.xml');
  const propios = new Map(hijos(estilos, 'numFmt').map((f) => [Number(f.getAttribute('numFmtId')), f.getAttribute('formatCode') ?? '']));
  const esFecha = hijos(hijos(estilos, 'cellXfs')[0], 'xf').map((x) => {
    const id = Number(x.getAttribute('numFmtId'));
    return (id >= 14 && id <= 17) || id === 22 || /[yd]/i.test((propios.get(id) ?? '').replace(/"[^"]*"|\[[^\]]*\]/g, ''));
  });
  const base = ['1', 'true'].includes(hijos(libro, 'workbookPr')[0]?.getAttribute('date1904') ?? '') ? Date.UTC(1904, 0, 1) : Date.UTC(1899, 11, 30);

  const valor = (c: Element) => {
    const tipo = c.getAttribute('t');
    if (tipo === 'inlineStr') return textoDe(c);
    const v = hijos(c, 'v')[0]?.textContent ?? '';
    if (tipo === 's') return compartidos[Number(v)] ?? '';
    if (tipo === 'b') return v === '1' ? 'SI' : 'NO';
    if (tipo || !v || !Number.isFinite(Number(v))) return v;
    if (esFecha[Number(c.getAttribute('s') ?? 0)]) return new Date(base + Math.floor(Number(v)) * 86_400_000).toISOString().slice(0, 10);
    // Two decimals: 3 would be read as thousands (1234.567).
    return String(Math.round(Number(v) * 100) / 100);
  };
  const lineas: string[] = [];
  for (const fila of hijos(hoja, 'row')) {
    const celdas: string[] = [];
    hijos(fila, 'c').forEach((c, i) => {
      const ref = c.getAttribute('r');
      celdas[ref ? columna(ref) : i] = valor(c).replace(/[;"\r\n\t]+/g, ' ').trim();
    });
    // Same line number as in Excel, so the errors point to the right row.
    lineas[Number(fila.getAttribute('r') ?? lineas.length + 1) - 1] = Array.from(celdas, (x) => x ?? '').join(';');
  }
  return Array.from(lineas, (l) => l ?? '').join('\n');
}
