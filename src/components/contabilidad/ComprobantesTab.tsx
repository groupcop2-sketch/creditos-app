import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, FileText, Plus, Printer, RotateCcw, Search, Trash2, XCircle } from 'lucide-react';
import {
  contableApi, finMes, hoy, inicioMes, movimientosApi, numeroComprobante, valor,
  type Catalogo, type Comprobante, type ComprobanteDetalle, type Cuenta, type Tercero
} from './contabilidad.api';
import { fecha } from '../recaudo/recaudo.api';
import { errorMsg, MotivoBox, Pill, type Notify } from '../recaudo/recaudo.shared';
import { Recibo } from './Recibo';

type Ctx = { token: string; notify: Notify; puedeRegistrar: boolean; inicial?: number };
type Modo = { vista: 'lista' } | { vista: 'detalle'; id: number } | { vista: 'nuevo' };

/** Comprobantes contables: consulta, registro con partida doble, anulación y reversión. */
export const ComprobantesTab: React.FC<Ctx> = (ctx) => {
  const [modo, setModo] = useState<Modo>(ctx.inicial ? { vista: 'detalle', id: ctx.inicial } : { vista: 'lista' });
  const [tipos, setTipos] = useState<Catalogo[]>([]);
  useEffect(() => { movimientosApi.catalogo(ctx.token, 'tipos-comprobante').then(setTipos).catch(() => setTipos([])); }, [ctx.token]);

  if (modo.vista === 'nuevo') return <NuevoComprobante ctx={ctx} tipos={tipos.filter((t) => t.activo)} onCancel={() => setModo({ vista: 'lista' })} onCreado={(id) => setModo({ vista: 'detalle', id })} />;
  if (modo.vista === 'detalle') return <DetalleComprobante ctx={ctx} id={modo.id} onVolver={() => setModo({ vista: 'lista' })} onAbrir={(id) => setModo({ vista: 'detalle', id })} />;
  return <ListaComprobantes ctx={ctx} tipos={tipos} onNuevo={() => setModo({ vista: 'nuevo' })} onAbrir={(id) => setModo({ vista: 'detalle', id })} />;
};

const Estado: React.FC<{ c: Comprobante }> = ({ c }) =>
  c.estado === 'ANULADO' ? <Pill tone="bad">Anulado</Pill> : c.reversadoPor ? <Pill tone="warn">Reversado</Pill> : <Pill tone="good">Contabilizado</Pill>;

/* ---------- Lista ---------- */
const ListaComprobantes: React.FC<{ ctx: Ctx; tipos: Catalogo[]; onNuevo: () => void; onAbrir: (id: number) => void }> = ({ ctx, tipos, onNuevo, onAbrir }) => {
  const [f, setF] = useState({ desde: inicioMes(), hasta: finMes(), tipo: '', estado: '', q: '' });
  const [filas, setFilas] = useState<Comprobante[] | null>(null);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    try { setFilas(await movimientosApi.comprobantes(ctx.token, f)); setError(''); }
    catch (e) { setError(errorMsg(e, 'No se pudieron cargar los comprobantes')); }
  }, [ctx.token, f]);
  useEffect(() => { const t = setTimeout(() => void cargar(), 250); return () => clearTimeout(t); }, [cargar]);

  const vigentes = filas?.filter((c) => c.estado === 'CONTABILIZADO') ?? [];
  return (
    <>
      <header className="rec-head">
        <div>
          <span className="section-kicker">Contabilidad</span>
          <h1>Comprobantes</h1>
          <p className="rec-hint">Cada comprobante cuadra débitos y créditos. Para corregir uno se anula o se reversa; nunca se borra.</p>
        </div>
        {ctx.puedeRegistrar && <button type="button" className="rec-btn primary" onClick={onNuevo}><Plus size={16} aria-hidden="true" /> Nuevo comprobante</button>}
      </header>
      {error && <p className="rec-callout bad" role="alert">{error}</p>}
      <section className="rec-panel flush">
        <div className="pc-toolbar cb-filtros">
          <label className="rec-field" htmlFor="cb-desde"><span>Desde</span><input id="cb-desde" type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} /></label>
          <label className="rec-field" htmlFor="cb-hasta"><span>Hasta</span><input id="cb-hasta" type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} /></label>
          <label className="rec-field" htmlFor="cb-tipo"><span>Tipo</span>
            <select id="cb-tipo" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}>
              <option value="">Todos</option>
              {tipos.map((t) => <option key={t.codigo} value={t.codigo}>{t.codigo} · {t.nombre}</option>)}
            </select>
          </label>
          <label className="rec-field" htmlFor="cb-estado"><span>Estado</span>
            <select id="cb-estado" value={f.estado} onChange={(e) => setF({ ...f, estado: e.target.value })}>
              <option value="">Todos</option><option value="CONTABILIZADO">Contabilizados</option><option value="ANULADO">Anulados</option>
            </select>
          </label>
          <label className="pc-search" htmlFor="cb-q">
            <Search size={16} aria-hidden="true" /><span className="sr-only">Buscar</span>
            <input id="cb-q" type="search" value={f.q} placeholder="Número, descripción, cuenta o tercero" onChange={(e) => setF({ ...f, q: e.target.value })} />
          </label>
        </div>
        {!filas && !error && <div className="rec-empty">Cargando comprobantes…</div>}
        {filas && !filas.length && (
          <div className="rec-empty"><FileText size={26} aria-hidden="true" /><span>No hay comprobantes en este rango{f.q ? ' con ese filtro' : ''}.</span></div>
        )}
        {filas && filas.length > 0 && (
          <div className="rec-tscroll">
            <table className="rec-table cb-table">
              <thead><tr><th>Número</th><th>Fecha</th><th>Descripción</th><th className="num">Total</th><th>Estado</th><th>Registró</th></tr></thead>
              <tbody>
                {filas.map((c) => (
                  <tr key={c.id} className={c.estado === 'ANULADO' ? 'pc-off' : ''}>
                    <td><button type="button" className="rec-btn link cb-num" onClick={() => onAbrir(c.id)}>{numeroComprobante(c)}</button><small>{c.tipoNombre}</small></td>
                    <td>{fecha(c.fecha)}</td>
                    <td>{c.descripcion}</td>
                    <td className="num">{valor(c.total)}</td>
                    <td><Estado c={c} /></td>
                    <td>{c.creadoPor ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={3}>{vigentes.length} contabilizados{filas.length === 500 ? ' · se muestran los primeros 500, afina el filtro' : ''}</td><td className="num">{valor(vigentes.reduce((s, c) => s + c.total, 0))}</td><td colSpan={2} /></tr></tfoot>
            </table>
          </div>
        )}
      </section>
    </>
  );
};

/* ---------- Detalle ---------- */
export const TablaLineas: React.FC<{ lineas: ComprobanteDetalle['lineas'] }> = ({ lineas }) => {
  const d = lineas.reduce((s, l) => s + l.debito, 0);
  const c = lineas.reduce((s, l) => s + l.credito, 0);
  return (
    <div className="rec-tscroll">
      <table className="rec-table">
        <thead><tr><th>Cuenta</th><th>Tercero</th><th>C. costo</th><th>Detalle</th><th className="num">Débito</th><th className="num">Crédito</th></tr></thead>
        <tbody>
          {lineas.map((l, i) => (
            <tr key={i}>
              <td><span className="pc-code">{l.cuenta}</span><small>{l.cuentaNombre}</small></td>
              <td>{l.terceroNombre ?? '—'}{l.terceroIdentificacion && <small>{l.terceroIdentificacion}</small>}</td>
              <td>{l.centroCosto ?? '—'}</td>
              <td>{l.descripcion ?? ''}</td>
              <td className="num">{valor(l.debito)}</td>
              <td className="num">{valor(l.credito)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={4}>Sumas iguales</td><td className="num">{valor(d)}</td><td className="num">{valor(c)}</td></tr></tfoot>
      </table>
    </div>
  );
};

const DetalleComprobante: React.FC<{ ctx: Ctx; id: number; onVolver: () => void; onAbrir: (id: number) => void }> = ({ ctx, id, onVolver, onAbrir }) => {
  const [c, setC] = useState<ComprobanteDetalle | null>(null);
  const [error, setError] = useState('');
  const [accion, setAccion] = useState<'anular' | 'reversar' | null>(null);
  const [fechaRev, setFechaRev] = useState(hoy());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setC(null); setAccion(null);
    movimientosApi.comprobante(ctx.token, id).then((r) => { setC(r); setError(''); }).catch((e) => setError(errorMsg(e, 'No se pudo cargar el comprobante')));
  }, [ctx.token, id]);

  const anular = async (motivo: string) => {
    try { setC(await movimientosApi.anular(ctx.token, id, motivo)); setAccion(null); ctx.notify('Comprobante anulado', 'success'); }
    catch (e) { ctx.notify(errorMsg(e, 'No se pudo anular'), 'error'); }
  };
  const reversar = async () => {
    setBusy(true);
    try { const r = await movimientosApi.reversar(ctx.token, id, fechaRev); ctx.notify(`Reversión ${numeroComprobante(r)} registrada`, 'success'); onAbrir(r.id); }
    catch (e) { ctx.notify(errorMsg(e, 'No se pudo reversar'), 'error'); }
    finally { setBusy(false); }
  };

  const activo = c?.estado === 'CONTABILIZADO' && !c.reversadoPor && c.origen === 'MANUAL';
  return (
    <>
      <div><button type="button" className="rec-btn link" onClick={onVolver}><ArrowLeft size={15} aria-hidden="true" /> Volver a comprobantes</button></div>
      {error && <p className="rec-callout bad" role="alert">{error}</p>}
      {!c && !error && <p className="muted-note">Cargando comprobante…</p>}
      {c && (
        <section className="rec-panel">
          <div className="rec-doc-head">
            <div>
              <span className="section-kicker">{c.tipoNombre}</span>
              <h2>{numeroComprobante(c)}</h2>
              <small>{c.descripcion}</small>
            </div>
            <dl className="rec-dl">
              <dt>Fecha</dt><dt>Total</dt><dt>Estado</dt>
              <dd>{fecha(c.fecha)}</dd><dd>{valor(c.total)}</dd><dd><Estado c={c} /></dd>
            </dl>
          </div>
          {c.estado === 'ANULADO' && <p className="rec-callout bad">Anulado: {c.motivoAnulacion}. No afecta los libros.</p>}
          {c.reversaDe && <p className="rec-callout warn"><span>Este comprobante reversa a <button type="button" className="rec-btn link" onClick={() => onAbrir(c.reversaDe!)}>otro comprobante</button>.</span></p>}
          {c.reversadoPor && <p className="rec-callout warn"><span>Reversado. <button type="button" className="rec-btn link" onClick={() => onAbrir(c.reversadoPor!)}>Ver la reversión</button></span></p>}
          {c.origen === 'CREDITOS' && <p className="rec-callout good">Generado por la integración con Créditos ({c.referencia}). Se corrige desde Créditos: reverso del pago o anulación del desembolso.</p>}
          <TablaLineas lineas={c.lineas} />
          <p className="rec-hint">Registrado por {c.creadoPor ?? 'el sistema'} el {new Date(c.creadoEn).toLocaleString('es-CO')}.</p>
          <div className="rec-actions"><button type="button" className="rec-btn" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Imprimir</button></div>
          <div className="cb-print cb-print-only"><Recibo c={c} /></div>
          {ctx.puedeRegistrar && activo && !accion && (
            <div className="rec-actions">
              <button type="button" className="rec-btn" onClick={() => setAccion('reversar')}><RotateCcw size={15} aria-hidden="true" /> Reversar</button>
              <button type="button" className="rec-btn danger" onClick={() => setAccion('anular')}><XCircle size={15} aria-hidden="true" /> Anular</button>
              <span className="rec-hint">Anular solo se puede en un periodo abierto. Si el periodo está cerrado, reversa con fecha de un periodo abierto.</span>
            </div>
          )}
          {accion === 'anular' && <MotivoBox id="cb-motivo" label="Motivo de la anulación" boton="Anular comprobante" onConfirm={anular} onCancel={() => setAccion(null)} />}
          {accion === 'reversar' && (
            <div className="rec-confirm cb-reversa">
              <label className="rec-field" htmlFor="cb-fecha-rev"><span>Fecha de la reversión</span><input id="cb-fecha-rev" type="date" min={c.fecha} value={fechaRev} onChange={(e) => setFechaRev(e.target.value)} /></label>
              <div className="rec-actions">
                <button type="button" className="rec-btn primary" disabled={busy || !fechaRev} onClick={() => void reversar()}>{busy ? 'Registrando…' : 'Registrar reversión'}</button>
                <button type="button" className="rec-btn link" onClick={() => setAccion(null)}>Cancelar</button>
                <small className="rec-hint">Se crea un comprobante nuevo con débitos y créditos intercambiados.</small>
              </div>
            </div>
          )}
        </section>
      )}
    </>
  );
};

/* ---------- Nuevo ---------- */
type LineaForm = { key: number; cuenta: string; terceroIdentificacion: string; terceroNombre: string; centroCosto: string; descripcion: string; debito: string; credito: string };
let siguienteKey = 1;
const lineaVacia = (): LineaForm => ({ key: siguienteKey++, cuenta: '', terceroIdentificacion: '', terceroNombre: '', centroCosto: '', descripcion: '', debito: '', credito: '' });
// Con coma decimal (1.250,50) los puntos son separadores de miles
const num = (v: string) => Number(v.includes(',') ? v.replace(/\./g, '').replace(',', '.') : v) || 0;
const centavos = (v: string) => Math.round(num(v) * 100);

const NuevoComprobante: React.FC<{ ctx: Ctx; tipos: Catalogo[]; onCancel: () => void; onCreado: (id: number) => void }> = ({ ctx, tipos, onCancel, onCreado }) => {
  const [tipo, setTipo] = useState('CD');
  const [fechaC, setFechaC] = useState(hoy());
  const [descripcion, setDescripcion] = useState('');
  const [lineas, setLineas] = useState<LineaForm[]>([lineaVacia(), lineaVacia()]);
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [centros, setCentros] = useState<Catalogo[]>([]);
  const [terceros, setTerceros] = useState<Tercero[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const busqueda = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    contableApi.cuentas(ctx.token).then(setCuentas).catch(() => setCuentas([]));
    movimientosApi.catalogo(ctx.token, 'centros-costo').then((cs) => setCentros(cs.filter((c) => c.activo))).catch(() => setCentros([]));
  }, [ctx.token]);
  useEffect(() => { if (tipos.length && !tipos.some((t) => t.codigo === tipo)) setTipo(tipos[0].codigo); }, [tipos, tipo]);

  const todas = useMemo(() => new Map(cuentas.map((c) => [c.codigo, c])), [cuentas]);
  const movibles = useMemo(() => cuentas.filter((c) => c.activa && c.aceptaMovimiento), [cuentas]);
  const porCodigo = useMemo(() => new Map(movibles.map((c) => [c.codigo, c])), [movibles]);
  // Los nombres del PUC se repiten ("NACIONALES"): se muestran junto al de la cuenta padre
  const nombreLargo = (c: Cuenta) => [c.codigoPadre && todas.get(c.codigoPadre)?.nombre, c.nombre].filter(Boolean).join(' › ');
  const debitos = lineas.reduce((s, l) => s + centavos(l.debito), 0);
  const creditos = lineas.reduce((s, l) => s + centavos(l.credito), 0);
  const diferencia = debitos - creditos;

  const cambiar = (key: number, cambio: Partial<LineaForm>) => setLineas((ls) => ls.map((l) => (l.key === key ? { ...l, ...cambio } : l)));
  const buscarTercero = (key: number, identificacion: string) => {
    const conocido = terceros.find((t) => t.identificacion === identificacion);
    cambiar(key, { terceroIdentificacion: identificacion, ...(conocido ? { terceroNombre: conocido.nombre } : {}) });
    clearTimeout(busqueda.current);
    if (identificacion.trim().length >= 2 && !conocido) {
      busqueda.current = setTimeout(() => { movimientosApi.terceros(ctx.token, identificacion.trim()).then(setTerceros).catch(() => undefined); }, 250);
    }
  };
  // Cuadra la última línea vacía con la diferencia pendiente
  const cuadrar = (l: LineaForm) => {
    const resto = diferencia + centavos(l.credito) - centavos(l.debito);
    const texto = (Math.abs(resto) / 100).toFixed(2).replace('.', ',');
    cambiar(l.key, resto > 0 ? { credito: texto, debito: '' } : { debito: texto, credito: '' });
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    const usadas = lineas.filter((l) => l.cuenta || l.debito || l.credito);
    if (diferencia !== 0) { setError('Débitos y créditos deben ser iguales antes de guardar'); return; }
    setBusy(true); setError('');
    try {
      const creado = await movimientosApi.crear(ctx.token, {
        tipo, fecha: fechaC, descripcion,
        lineas: usadas.map((l) => ({
          cuenta: l.cuenta, terceroIdentificacion: l.terceroIdentificacion.trim() || null, terceroNombre: l.terceroNombre.trim() || null,
          centroCosto: l.centroCosto || null, descripcion: l.descripcion.trim() || null, debito: num(l.debito), credito: num(l.credito)
        }))
      });
      ctx.notify(`Comprobante ${numeroComprobante(creado)} registrado`, 'success');
      onCreado(creado.id);
    } catch (err) {
      setError(errorMsg(err, 'No se pudo registrar el comprobante'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="rec-stack" onSubmit={guardar}>
      <div><button type="button" className="rec-btn link" onClick={onCancel}><ArrowLeft size={15} aria-hidden="true" /> Volver a comprobantes</button></div>
      <header className="rec-head">
        <div><span className="section-kicker">Contabilidad</span><h1>Nuevo comprobante</h1></div>
      </header>
      <section className="rec-panel">
        <div className="rec-form-grid">
          <label className="rec-field" htmlFor="nc-tipo"><span>Tipo *</span>
            <select id="nc-tipo" required value={tipo} onChange={(e) => setTipo(e.target.value)}>
              {tipos.map((t) => <option key={t.codigo} value={t.codigo}>{t.codigo} · {t.nombre}</option>)}
            </select>
          </label>
          <label className="rec-field" htmlFor="nc-fecha"><span>Fecha *</span><input id="nc-fecha" type="date" required value={fechaC} onChange={(e) => setFechaC(e.target.value)} /></label>
          <label className="rec-field cb-span2" htmlFor="nc-desc"><span>Descripción *</span>
            <input id="nc-desc" required minLength={3} maxLength={300} value={descripcion} placeholder="Ej: Pago de arriendo de diciembre" onChange={(e) => setDescripcion(e.target.value)} />
          </label>
        </div>
      </section>

      <section className="rec-panel flush">
        <div className="rec-panel-head"><h2>Movimientos</h2><span className="rec-hint">Solo cuentas que reciben movimiento. Si la cuenta lo exige, indica tercero o centro de costo.</span></div>
        <datalist id="nc-cuentas">{movibles.map((c) => <option key={c.codigo} value={c.codigo}>{nombreLargo(c)}</option>)}</datalist>
        <datalist id="nc-terceros">{terceros.map((t) => <option key={t.identificacion} value={t.identificacion}>{t.nombre} · {t.origen}</option>)}</datalist>
        <div className="rec-tscroll">
          <table className="rec-table cb-lineas">
            <thead><tr><th>#</th><th>Cuenta</th><th>Tercero</th><th>C. costo</th><th>Detalle</th><th className="num">Débito</th><th className="num">Crédito</th><th><span className="sr-only">Acciones</span></th></tr></thead>
            <tbody>
              {lineas.map((l, i) => {
                const cuenta = porCodigo.get(l.cuenta);
                const n = i + 1;
                return (
                  <tr key={l.key}>
                    <td className="rec-muted">{n}</td>
                    <td className="cb-cuenta">
                      <input list="nc-cuentas" inputMode="numeric" aria-label={`Cuenta de la línea ${n}`} value={l.cuenta} placeholder="Código"
                        aria-invalid={Boolean(l.cuenta) && !cuenta} onChange={(e) => cambiar(l.key, { cuenta: e.target.value.replace(/\D/g, '') })} />
                      <small>{cuenta ? nombreLargo(cuenta) : l.cuenta ? 'No existe o no recibe movimiento' : ''}</small>
                    </td>
                    <td className="cb-tercero">
                      <input list="nc-terceros" aria-label={`Identificación del tercero, línea ${n}`} value={l.terceroIdentificacion} placeholder={cuenta?.exigeTercero ? 'Obligatorio' : 'Identificación'}
                        required={cuenta?.exigeTercero} maxLength={20} onChange={(e) => buscarTercero(l.key, e.target.value)} />
                      <input aria-label={`Nombre del tercero, línea ${n}`} value={l.terceroNombre} placeholder="Nombre" maxLength={200}
                        required={Boolean(l.terceroIdentificacion)} onChange={(e) => cambiar(l.key, { terceroNombre: e.target.value })} />
                    </td>
                    <td>
                      <select aria-label={`Centro de costo, línea ${n}`} value={l.centroCosto} required={cuenta?.exigeCentroCosto} onChange={(e) => cambiar(l.key, { centroCosto: e.target.value })}>
                        <option value="">{cuenta?.exigeCentroCosto ? 'Elige…' : '—'}</option>
                        {centros.map((c) => <option key={c.codigo} value={c.codigo}>{c.codigo} · {c.nombre}</option>)}
                      </select>
                    </td>
                    <td><input aria-label={`Detalle, línea ${n}`} value={l.descripcion} maxLength={300} onChange={(e) => cambiar(l.key, { descripcion: e.target.value })} /></td>
                    <td className="num"><input className="cb-valor" inputMode="decimal" aria-label={`Débito, línea ${n}`} value={l.debito} placeholder="0,00"
                      onChange={(e) => cambiar(l.key, { debito: e.target.value.replace(/[^\d.,]/g, ''), ...(e.target.value ? { credito: '' } : {}) })} /></td>
                    <td className="num"><input className="cb-valor" inputMode="decimal" aria-label={`Crédito, línea ${n}`} value={l.credito} placeholder="0,00"
                      onChange={(e) => cambiar(l.key, { credito: e.target.value.replace(/[^\d.,]/g, ''), ...(e.target.value ? { debito: '' } : {}) })} /></td>
                    <td>
                      <div className="rec-row-actions">
                        {diferencia !== 0 && !l.debito && !l.credito && <button type="button" className="rec-btn link" onClick={() => cuadrar(l)}>Cuadrar</button>}
                        <button type="button" className="rec-btn link danger" disabled={lineas.length <= 2} aria-label={`Quitar línea ${n}`} title="Quitar línea"
                          onClick={() => setLineas((ls) => ls.filter((x) => x.key !== l.key))}><Trash2 size={14} aria-hidden="true" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5}>
                  <button type="button" className="rec-btn" onClick={() => setLineas((ls) => [...ls, lineaVacia()])}><Plus size={15} aria-hidden="true" /> Agregar línea</button>
                </td>
                <td className="num">{valor(debitos / 100)}</td>
                <td className="num">{valor(creditos / 100)}</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {error && <p className="rec-callout bad" role="alert">{error}</p>}
      <div className="rec-actions">
        <span className={`rec-pill ${diferencia === 0 && debitos > 0 ? 'rec-good' : 'rec-warn'}`} role="status">
          {diferencia === 0 ? (debitos > 0 ? 'Cuadrado' : 'Sin valores') : `Diferencia ${valor(Math.abs(diferencia) / 100)}`}
        </span>
        <span className="rec-spacer" />
        <button type="button" className="rec-btn" disabled={busy} onClick={onCancel}>Cancelar</button>
        <button type="submit" className="rec-btn primary" disabled={busy || diferencia !== 0 || debitos === 0}>{busy ? 'Registrando…' : 'Registrar comprobante'}</button>
      </div>
    </form>
  );
};
