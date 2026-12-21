import { request } from '../../api';

/** API contable (ms-contable-app). Usa el mismo token de sesión del backoffice. */
export const CONTABLE_URL = import.meta.env.VITE_CONTABLE_API_URL || 'http://localhost:4001';

export type Naturaleza = 'D' | 'C';
export type Cuenta = {
  codigo: string;
  nombre: string;
  nivel: number;
  codigoPadre: string | null;
  naturaleza: Naturaleza;
  aceptaMovimiento: boolean;
  exigeTercero: boolean;
  exigeCentroCosto: boolean;
  activa: boolean;
  origen: 'PUC' | 'ENTIDAD';
};
export type NuevaAuxiliar = {
  codigoPadre: string; sufijo: string; nombre: string; naturaleza?: Naturaleza; exigeTercero: boolean; exigeCentroCosto: boolean;
};
export type CambioCuenta = Partial<Pick<Cuenta, 'nombre' | 'naturaleza' | 'exigeTercero' | 'exigeCentroCosto' | 'activa'>>;

export const NIVELES: Record<number, string> = { 1: 'Clase', 2: 'Grupo', 3: 'Cuenta', 4: 'Subcuenta', 5: 'Auxiliar' };

const json = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) });

export const contableApi = {
  cuentas: (token: string) => request<Cuenta[]>('/api/v1/plan-cuentas', {}, token, CONTABLE_URL),
  crearAuxiliar: (token: string, input: NuevaAuxiliar) =>
    request<Cuenta>('/api/v1/plan-cuentas', json('POST', input), token, CONTABLE_URL),
  actualizar: (token: string, codigo: string, cambio: CambioCuenta) =>
    request<Cuenta>(`/api/v1/plan-cuentas/${codigo}`, json('PATCH', cambio), token, CONTABLE_URL)
};

/* ---------- Movimientos: comprobantes, catálogos y libros ---------- */

export type EstadoComprobante = 'CONTABILIZADO' | 'ANULADO';
export type Linea = {
  cuenta: string; cuentaNombre?: string; terceroIdentificacion: string | null; terceroNombre: string | null;
  centroCosto: string | null; descripcion: string | null; debito: number; credito: number;
};
export type Comprobante = {
  id: number; tipo: string; tipoNombre: string; numero: number; fecha: string; descripcion: string; total: number;
  estado: EstadoComprobante; motivoAnulacion: string | null; reversaDe: number | null; reversadoPor: number | null;
  origen: 'MANUAL' | 'CREDITOS'; referencia: string | null;
  creadoPor: string | null; creadoEn: string;
};
export type ComprobanteDetalle = Comprobante & { lineas: Linea[] };
export type NuevoComprobante = { tipo: string; fecha: string; descripcion: string; lineas: Array<Omit<Linea, 'cuentaNombre'>> };
export type Catalogo = { codigo: string; nombre: string; activo: boolean; consecutivo?: number };
export type CatalogoTipo = 'tipos-comprobante' | 'centros-costo';
export type Periodo = { anio: number; mes: number; estado: 'ABIERTO' | 'CERRADO'; comprobantes: number; motivoCierre: string | null; motivoReapertura: string | null };
export type Tercero = { identificacion: string; nombre: string; origen: string };
export type DiarioComprobante = Pick<Comprobante, 'id' | 'tipo' | 'numero' | 'fecha' | 'descripcion' | 'total'> & { lineas: Linea[] };
export type Mayor = {
  cuenta: { codigo: string; nombre: string; naturaleza: Naturaleza }; truncado: boolean;
  movimientos: Array<Omit<Linea, 'cuentaNombre'> & { id: number; fecha: string; tipo: string; numero: number; saldo: number }>;
  saldoInicial: number; debitos: number; creditos: number; saldoFinal: number;
};
export type FilaBalance = { codigo: string; nombre: string; nivel: number; naturaleza: Naturaleza; saldoInicial: number; debitos: number; creditos: number; saldoFinal: number };
export type Balance = { filas: FilaBalance[]; totales: { debitos: number; creditos: number } };

const qs = (params: Record<string, string | number | undefined>) =>
  new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString();
const get = <T,>(token: string, path: string) => request<T>(path, {}, token, CONTABLE_URL);
const send = <T,>(token: string, method: string, path: string, body: unknown = {}) => request<T>(path, json(method, body), token, CONTABLE_URL);

export const movimientosApi = {
  comprobantes: (token: string, f: { desde: string; hasta: string; tipo?: string; estado?: string; q?: string }) =>
    get<Comprobante[]>(token, `/api/v1/comprobantes?${qs(f)}`),
  comprobante: (token: string, id: number) => get<ComprobanteDetalle>(token, `/api/v1/comprobantes/${id}`),
  crear: (token: string, input: NuevoComprobante) => send<ComprobanteDetalle>(token, 'POST', '/api/v1/comprobantes', input),
  anular: (token: string, id: number, motivo: string) => send<ComprobanteDetalle>(token, 'POST', `/api/v1/comprobantes/${id}/anular`, { motivo }),
  reversar: (token: string, id: number, fecha: string) => send<ComprobanteDetalle>(token, 'POST', `/api/v1/comprobantes/${id}/reversar`, { fecha }),
  catalogo: (token: string, tipo: CatalogoTipo) => get<Catalogo[]>(token, `/api/v1/${tipo}`),
  crearCatalogo: (token: string, tipo: CatalogoTipo, input: { codigo: string; nombre: string }) => send<Catalogo>(token, 'POST', `/api/v1/${tipo}`, input),
  actualizarCatalogo: (token: string, tipo: CatalogoTipo, codigo: string, cambio: Partial<Pick<Catalogo, 'nombre' | 'activo'>>) =>
    send<Catalogo>(token, 'PATCH', `/api/v1/${tipo}/${encodeURIComponent(codigo)}`, cambio),
  periodos: (token: string) => get<Periodo[]>(token, '/api/v1/periodos'),
  periodo: (token: string, anio: number, mes: number, accion: 'cerrar' | 'reabrir', motivo?: string) =>
    send<Periodo>(token, 'POST', `/api/v1/periodos/${anio}/${mes}/${accion}`, motivo ? { motivo } : {}),
  terceros: (token: string, q: string) => get<Tercero[]>(token, `/api/v1/terceros?${qs({ q })}`),
  diario: (token: string, f: { desde: string; hasta: string; tipo?: string }) => get<DiarioComprobante[]>(token, `/api/v1/libros/diario?${qs(f)}`),
  mayor: (token: string, f: { cuenta: string; desde: string; hasta: string; tercero?: string }) => get<Mayor>(token, `/api/v1/libros/mayor?${qs(f)}`),
  balance: (token: string, f: { desde: string; hasta: string; nivel: number }) => get<Balance>(token, `/api/v1/libros/balance-comprobacion?${qs(f)}`)
};

/** Moneda con centavos: la contabilidad no redondea a pesos. */
const cop2 = new Intl.NumberFormat('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const valor = (n: number | null | undefined) => (n ? cop2.format(n) : '—');
export const saldo = (n: number) => cop2.format(n);
export const hoy = () => new Date().toLocaleDateString('en-CA');
export const inicioMes = () => hoy().slice(0, 8) + '01';
export const finMes = () => {
  const [y, m] = hoy().split('-').map(Number);
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
};
export const numeroComprobante = (c: { tipo: string; numero: number }) => `${c.tipo}-${c.numero}`;

/* ---------- Integración con Créditos ---------- */

export type EstadoEvento = 'PENDIENTE' | 'CONTABILIZADO' | 'OMITIDO' | 'ERROR';
export type EventoCredito = {
  id: number; idCredito: number; consecutivo: string; tipo: string; fecha: string; valor: number;
  estado: EstadoEvento; error: string | null; intentos: number | null; idComprobante: number | null; comprobante: string | null;
};
export type Regla = { cuentaDebito: string; cuentaCredito: string; centroCosto: string | null };
export type ReglasEvento = {
  evento: 'DESEMBOLSO' | 'RECAUDO' | 'CAUSACION'; nombre: string; tipoComprobante: string;
  conceptos: Array<{ concepto: string; nombre: string; ayuda: string; regla: Regla | null }>;
};
export type BancoEgreso = { idCuentaEgreso: number; banco: string; tipoCuenta: string; numeroCuenta: string; titular: string | null; activo: boolean; cuenta: string | null };
export type ResumenCorrida = { procesados: number; contabilizados: number; omitidos: number; errores: number; ocupado?: boolean };

export const integracionApi = {
  eventos: (token: string, f: { estado?: string; q?: string }) =>
    get<{ resumen: Partial<Record<EstadoEvento, number>>; eventos: EventoCredito[] }>(token, `/api/v1/integracion/eventos?${qs(f)}`),
  procesar: (token: string) => send<ResumenCorrida>(token, 'POST', '/api/v1/integracion/procesar'),
  reglas: (token: string) => get<ReglasEvento[]>(token, '/api/v1/integracion/reglas'),
  guardarRegla: (token: string, evento: string, concepto: string, regla: Regla | null) =>
    send<{ ok: boolean }>(token, 'PUT', `/api/v1/integracion/reglas/${evento}/${encodeURIComponent(concepto)}`, regla),
  bancos: (token: string) => get<BancoEgreso[]>(token, '/api/v1/integracion/bancos'),
  guardarBanco: (token: string, id: number, cuenta: string | null) => send<{ ok: boolean }>(token, 'PUT', `/api/v1/integracion/bancos/${id}`, { cuenta })
};

/* ---------- Causación de cartera (ms-creditos-app) ---------- */

export type ResultadoCausacion = {
  creditoId: number; consecutivo: string | null; cliente: string | null; cuotas: number;
  capital: number; interes: number; mora: number; cargos: number; total: number; error?: string;
};
export type CorridaCausacion = {
  fechaCorte: string; simulada: boolean; creditos: ResultadoCausacion[];
  totales: { creditos: number; errores: number; capital: number; interes: number; mora: number; cargos: number; total: number };
};
export type CausacionRegistrada = { fecha: string; creditos: number; interes: number; mora: number; cargos: number; total: number };

/** La causación cambia el estado de las cuotas, por eso vive en Créditos; la integración la contabiliza después. */
export const causacionApi = {
  listar: (token: string) => request<CausacionRegistrada[]>('/api/v1/creditos/causacion-cartera', {}, token),
  correr: (token: string, fechaCorte: string, simular: boolean) =>
    request<CorridaCausacion>('/api/v1/creditos/causacion-cartera', json('POST', { fechaCorte, simular }), token)
};
/** Último día del mes anterior: el corte habitual de la causación. */
export const finMesAnterior = () => new Date(Date.UTC(Number(hoy().slice(0, 4)), Number(hoy().slice(5, 7)) - 1, 0)).toISOString().slice(0, 10);

/* ---------- Tesorería ---------- */

export type CuentaTesoreria = { codigo: string; nombre: string; nombrePadre: string | null; tipo: 'CAJA' | 'BANCO'; saldo: number };
export type Arqueo = {
  id: number; cuenta: string; fecha: string; saldoLibros: number; contado: number; diferencia: number; denominaciones: Record<string, number>;
  otros: number; observacion: string | null; idComprobanteAjuste: number | null; comprobanteAjuste: string | null; usuario: string | null; creadoEn: string;
};
export type ResumenConciliacion = {
  saldoLibros: number; librosNoEnBancoEntradas: number; librosNoEnBancoSalidas: number; bancoNoEnLibrosEntradas: number;
  bancoNoEnLibrosSalidas: number; saldoCalculado: number; saldoExtracto: number; diferencia: number;
};
export type ConciliacionItem = { id: number; cuenta: string; nombreCuenta: string; anio: number; mes: number; saldoExtracto: number; estado: 'ABIERTA' | 'CERRADA'; fin: string };
export type LineaExtracto = { id: number; fecha: string; descripcion: string; referencia: string | null; valor: number; idLinea: number | null; idConciliacion: number };
export type LineaLibro = { id: number; fecha: string; comprobante: string; idComprobante: number; descripcion: string; tercero: string | null; valor: number; idExtracto: number | null; cruceEn: number | null };
export type Conciliacion = ConciliacionItem & { extracto: LineaExtracto[]; libro: LineaLibro[]; resumen: ResumenConciliacion };
export type PartidaInput = { cuenta: string; descripcion?: string; terceroIdentificacion?: string; terceroNombre?: string; centroCosto?: string };

const T = '/api/v1/tesoreria';
export const tesoreriaApi = {
  cuentas: (token: string) => get<CuentaTesoreria[]>(token, `${T}/cuentas`),
  arqueos: (token: string, cuenta?: string) => get<Arqueo[]>(token, `${T}/arqueos?${qs({ cuenta })}`),
  crearArqueo: (token: string, input: { cuenta: string; fecha: string; denominaciones: Record<string, number>; otros: number; observacion?: string; ajuste?: PartidaInput }) =>
    send<Arqueo>(token, 'POST', `${T}/arqueos`, input),
  conciliaciones: (token: string, cuenta?: string) => get<ConciliacionItem[]>(token, `${T}/conciliaciones?${qs({ cuenta })}`),
  crearConciliacion: (token: string, input: { cuenta: string; anio: number; mes: number; saldoExtracto: number }) => send<{ id: number }>(token, 'POST', `${T}/conciliaciones`, input),
  conciliacion: (token: string, id: number) => get<Conciliacion>(token, `${T}/conciliaciones/${id}`),
  saldoExtracto: (token: string, id: number, saldoExtracto: number) => send<Conciliacion>(token, 'PATCH', `${T}/conciliaciones/${id}`, { saldoExtracto }),
  cargarExtracto: (token: string, id: number, lineas: Array<{ fecha: string; descripcion: string; referencia?: string; valor: number }>, reemplazar: boolean) =>
    send<Conciliacion>(token, 'POST', `${T}/conciliaciones/${id}/extracto`, { lineas, reemplazar }),
  cruzar: (token: string, id: number, idExtracto: number, idLinea: number | null) => send<Conciliacion>(token, 'POST', `${T}/conciliaciones/${id}/cruces`, { idExtracto, idLinea }),
  auto: (token: string, id: number) => send<{ cruces: number; detalle: Conciliacion }>(token, 'POST', `${T}/conciliaciones/${id}/auto`),
  registrar: (token: string, id: number, idExtracto: number, input: PartidaInput) => send<Conciliacion>(token, 'POST', `${T}/conciliaciones/${id}/extracto/${idExtracto}/registrar`, input),
  cerrar: (token: string, id: number) => send<Conciliacion>(token, 'POST', `${T}/conciliaciones/${id}/cerrar`),
  reabrir: (token: string, id: number) => send<Conciliacion>(token, 'POST', `${T}/conciliaciones/${id}/reabrir`)
};


/* ---------- Ciclo contable ---------- */

export type Verificacion = { codigo: string; titulo: string; ok: boolean; detalle: string };
export type LineaCierre = { cuenta: string; terceroIdentificacion?: string | null; terceroNombre?: string | null; descripcion?: string | null; debito: number; credito: number };
export type CierreAnual = {
  anio: number; utilidad: number; lineas: LineaCierre[]; verificaciones: Verificacion[];
  activo: { idComprobante: number | null; comprobante: string | null; utilidad: number; motivo: string | null; fecha: string } | null;
};
export type Comparado = { actual: number; anterior: number };
export type FilaEstado = { codigo: string; nombre: string; nivel: number; saldo: number; anterior: number };
export type EstadoSituacion = { fecha: string; fechaAnterior: string; filas: FilaEstado[]; totales: Record<'activo' | 'pasivo' | 'patrimonio' | 'resultado', Comparado> };
export type EstadoResultados = {
  desde: string; hasta: string; desdeAnterior: string; hastaAnterior: string; filas: FilaEstado[];
  totales: Record<'ingresos' | 'gastos' | 'costos' | 'utilidad', Comparado>;
};

export const cierreApi = {
  verificar: (token: string, anio: number, mes: number) => get<Verificacion[]>(token, `/api/v1/cierre/meses/${anio}/${mes}/verificacion`),
  anual: (token: string, anio: number) => get<CierreAnual>(token, `/api/v1/cierre/anual/${anio}`),
  cerrarAnio: (token: string, anio: number, motivo?: string) => send<CierreAnual>(token, 'POST', `/api/v1/cierre/anual/${anio}`, motivo ? { motivo } : {}),
  anularAnio: (token: string, anio: number, motivo: string) => send<CierreAnual>(token, 'POST', `/api/v1/cierre/anual/${anio}/anular`, { motivo }),
  situacion: (token: string, f: { fecha: string; nivel: number }) => get<EstadoSituacion>(token, `/api/v1/cierre/estado-situacion?${qs(f)}`),
  resultados: (token: string, f: { desde: string; hasta: string; nivel: number }) => get<EstadoResultados>(token, `/api/v1/cierre/estado-resultados?${qs(f)}`)
};

/** CSV para Excel en español: separador ; decimales con coma y BOM para las tildes. */
export function descargarCsv(nombre: string, filas: Array<Array<string | number>>) {
  const celda = (v: string | number) => (typeof v === 'number' ? v.toFixed(2).replace('.', ',') : /[;"\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  const url = URL.createObjectURL(new Blob(['\ufeff' + filas.map((f) => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: nombre });
  a.click();
  URL.revokeObjectURL(url);
}
