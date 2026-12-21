const UNIDADES = ['', 'UN', 'DOS', 'TRES', 'CUATRO', 'CINCO', 'SEIS', 'SIETE', 'OCHO', 'NUEVE', 'DIEZ', 'ONCE', 'DOCE', 'TRECE', 'CATORCE', 'QUINCE',
  'DIECISÉIS', 'DIECISIETE', 'DIECIOCHO', 'DIECINUEVE', 'VEINTE', 'VEINTIÚN', 'VEINTIDÓS', 'VEINTITRÉS', 'VEINTICUATRO', 'VEINTICINCO', 'VEINTISÉIS',
  'VEINTISIETE', 'VEINTIOCHO', 'VEINTINUEVE'];
const DECENAS = ['', '', '', 'TREINTA', 'CUARENTA', 'CINCUENTA', 'SESENTA', 'SETENTA', 'OCHENTA', 'NOVENTA'];
const CENTENAS = ['', 'CIENTO', 'DOSCIENTOS', 'TRESCIENTOS', 'CUATROCIENTOS', 'QUINIENTOS', 'SEISCIENTOS', 'SETECIENTOS', 'OCHOCIENTOS', 'NOVECIENTOS'];

function hasta999(n: number): string {
  if (n === 100) return 'CIEN';
  const c = Math.floor(n / 100);
  const r = n % 100;
  const resto = r < 30 ? UNIDADES[r] : DECENAS[Math.floor(r / 10)] + (r % 10 ? ` Y ${UNIDADES[r % 10]}` : '');
  return [CENTENAS[c], resto].filter(Boolean).join(' ');
}

/** 1.250.300,50 → "UN MILLÓN DOSCIENTOS CINCUENTA MIL TRESCIENTOS PESOS CON 50/100 M/CTE" */
export function valorEnLetras(valor: number): string {
  const centavos = Math.round(Math.abs(valor) * 100);
  let n = Math.floor(centavos / 100);
  if (n === 0) return `CERO PESOS CON ${String(centavos % 100).padStart(2, '0')}/100 M/CTE`;
  const grupos: string[] = [];
  const millones = Math.floor(n / 1_000_000);
  n %= 1_000_000;
  if (millones) grupos.push(millones === 1 ? 'UN MILLÓN' : `${millones >= 1000 ? `${hasta999(Math.floor(millones / 1000))} MIL ` : ''}${millones % 1000 ? hasta999(millones % 1000) : ''} MILLONES`.replace(/\s+/g, ' ').trim());
  const miles = Math.floor(n / 1000);
  if (miles) grupos.push(miles === 1 ? 'MIL' : `${hasta999(miles)} MIL`);
  if (n % 1000) grupos.push(hasta999(n % 1000));
  // "un millón de pesos" cuando no hay miles ni unidades
  const de = !n && millones ? ' DE' : '';
  return `${grupos.join(' ')}${de} PESOS CON ${String(centavos % 100).padStart(2, '0')}/100 M/CTE`;
}
