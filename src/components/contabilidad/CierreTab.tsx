import React, { useCallback, useEffect, useState } from 'react';
import { Download, Lock, LockOpen, Printer } from 'lucide-react';
import {
  cierreApi, descargarCsv, hoy, movimientosApi, NIVELES, saldo, valor,
  type CierreAnual, type Comparado, type EstadoResultados, type EstadoSituacion, type FilaEstado, type Periodo, type Verificacion
} from './contabilidad.api';
import { fecha, MESES } from '../recaudo/recaudo.api';
import { errorMsg, MotivoBox, Pill, type Notify } from '../recaudo/recaudo.shared';
import { Encabezado, Rango, useReporte } from './LibrosTab';

type Props = { token: string; notify: Notify; puedeConfigurar: boolean; abrirComprobante: (id: number) => void };
type Seccion = 'mensual' | 'anual' | 'situacion' | 'resultados';
const SECCIONES: Array<[Seccion, string]> = [
  ['mensual', 'Cierre mensual'], ['anual', 'Cierre anual'], ['situacion', 'Situación financiera'], ['resultados', 'Estado de resultados']
];
const anioActual = Number(hoy().slice(0, 4));
const ANIOS = Array.from({ length: 6 }, (_, i) => anioActual - i);

/** Ciclo contable: cierre de meses con verificaciones, cierre anual por 5905 y estados financieros. */
export const CierreTab: React.FC<Props> = (props) => {
  const [seccion, setSeccion] = useState<Seccion>('mensual');
  return (
    <>
      <Encabezado titulo="Cierre y estados financieros" hint="Cierra cada mes cuando Créditos, la causación y los bancos estén al día; al final del año, el cierre anual lleva las cuentas de resultado a utilidad o pérdida." />
      <div className="pc-chips cb-secciones" role="group" aria-label="Secciones del cierre">
        {SECCIONES.map(([k, label]) => (
          <button key={k} type="button" className={seccion === k ? 'active' : ''} aria-pressed={seccion === k} onClick={() => setSeccion(k)}>{label}</button>
        ))}
      </div>
      {seccion === 'mensual' && <CierreMensual {...props} />}
      {seccion === 'anual' && <CierreAnualSeccion {...props} />}
      {seccion === 'situacion' && <Situacion token={props.token} />}
      {seccion === 'resultados' && <Resultados token={props.token} />}
    </>
  );
};

const SelectorAnio: React.FC<{ id: string; anio: number; onChange: (a: number) => void }> = ({ id, anio, onChange }) => (
  <label className="rec-field" htmlFor={id}><span>Año</span>
    <select id={id} value={anio} onChange={(e) => onChange(Number(e.target.value))}>{ANIOS.map((a) => <option key={a} value={a}>{a}</option>)}</select>
  </label>
);

const ListaVerificaciones: React.FC<{ items: Verificacion[] }> = ({ items }) => (
  <ul className="ci-checks">
    {items.map((v) => (
      <li key={v.codigo}><Pill tone={v.ok ? 'good' : 'bad'}>{v.ok ? 'OK' : 'Pendiente'}</Pill><strong>{v.titulo}</strong><span className="rec-muted">{v.detalle}</span></li>
    ))}
  </ul>
);

/* ---------- Cierre mensual ---------- */
const CierreMensual: React.FC<Props> = ({ token, notify, puedeConfigurar }) => {
  const [anio, setAnio] = useState(anioActual);
  const [periodos, setPeriodos] = useState<Periodo[] | null>(null);
  const [sel, setSel] = useState<{ mes: number; verificaciones: Verificacion[] | null; accion: 'cerrar' | 'reabrir' } | null>(null);
  const cargar = useCallback(async () => {
    try { setPeriodos(await movimientosApi.periodos(token)); }
    catch (e) { notify(errorMsg(e, 'No se pudieron cargar los periodos'), 'error'); }
  }, [token, notify]);
  useEffect(() => { void cargar(); }, [cargar]);

  const abrir = async (mes: number, accion: 'cerrar' | 'reabrir') => {
    setSel({ mes, verificaciones: null, accion });
    if (accion === 'reabrir') return;
    try { const v = await cierreApi.verificar(token, anio, mes); setSel((s) => (s?.mes === mes ? { ...s, verificaciones: v } : s)); }
    catch (e) { notify(errorMsg(e, 'No se pudo verificar el mes'), 'error'); setSel(null); }
  };
  const ejecutar = async (motivo?: string) => {
    if (!sel) return;
    try {
      await movimientosApi.periodo(token, anio, sel.mes, sel.accion, motivo);
      notify(`${MESES[sel.mes - 1]} ${anio} ${sel.accion === 'cerrar' ? 'cerrado' : 'reabierto'}`, 'success');
      setSel(null);
      await cargar();
    } catch (e) { notify(errorMsg(e, 'No se pudo cambiar el periodo'), 'error'); }
  };

  const delAnio = new Map((periodos ?? []).filter((p) => p.anio === anio).map((p) => [p.mes, p]));
  const pendientes = sel?.verificaciones?.filter((v) => !v.ok).length ?? 0;
  return (
    <section className="rec-panel flush">
      <div className="pc-toolbar cb-filtros"><SelectorAnio id="cm-anio" anio={anio} onChange={(a) => { setAnio(a); setSel(null); }} /></div>
      <div className="rec-tscroll">
        <table className="rec-table">
          <thead><tr><th>Mes</th><th className="num">Comprobantes</th><th>Estado</th><th>Motivo</th>{puedeConfigurar && <th><span className="sr-only">Acciones</span></th>}</tr></thead>
          <tbody>
            {MESES.map((nombre, i) => {
              const mes = i + 1;
              const p = delAnio.get(mes);
              const cerrado = p?.estado === 'CERRADO';
              return (
                <tr key={mes} className={sel?.mes === mes ? 'is-selected' : ''}>
                  <td>{nombre}</td>
                  <td className="num">{p?.comprobantes ?? 0}</td>
                  <td>{p ? <Pill tone={cerrado ? 'neutral' : 'good'}>{cerrado ? 'Cerrado' : 'Abierto'}</Pill> : <span className="rec-muted">Sin movimiento</span>}</td>
                  <td className="rec-muted">{(cerrado ? p?.motivoCierre : p?.motivoReapertura) ?? ''}</td>
                  {puedeConfigurar && (
                    <td><div className="rec-row-actions">
                      <button type="button" className="rec-btn link" onClick={() => void abrir(mes, cerrado ? 'reabrir' : 'cerrar')}>
                        {cerrado ? <><LockOpen size={14} aria-hidden="true" /> Reabrir</> : <><Lock size={14} aria-hidden="true" /> Cerrar</>}
                      </button>
                    </div></td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sel && (
        <div className="cb-inset">
          <h3>{sel.accion === 'cerrar' ? 'Cerrar' : 'Reabrir'} {MESES[sel.mes - 1]} {anio}</h3>
          {sel.accion === 'reabrir' && (
            <MotivoBox id="cm-reabrir" label="¿Por qué se reabre?" boton="Reabrir" onConfirm={(m) => ejecutar(m)} onCancel={() => setSel(null)} />
          )}
          {sel.accion === 'cerrar' && !sel.verificaciones && <div className="rec-empty">Verificando…</div>}
          {sel.accion === 'cerrar' && sel.verificaciones && (
            <>
              <ListaVerificaciones items={sel.verificaciones} />
              {pendientes === 0 ? (
                <div className="rec-actions">
                  <button type="button" className="rec-btn primary" onClick={() => void ejecutar()}><Lock size={15} aria-hidden="true" /> Cerrar el mes</button>
                  <button type="button" className="rec-btn link" onClick={() => setSel(null)}>Cancelar</button>
                </div>
              ) : (
                <MotivoBox id="cm-cerrar" label={`Hay ${pendientes} verificaciones pendientes. Para cerrar de todas formas, escribe el motivo`} boton="Cerrar con pendientes" onConfirm={(m) => ejecutar(m)} onCancel={() => setSel(null)} />
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
};

/* ---------- Cierre anual ---------- */
const CierreAnualSeccion: React.FC<Props> = ({ token, notify, puedeConfigurar, abrirComprobante }) => {
  const [anio, setAnio] = useState(anioActual - 1);
  const [data, setData] = useState<CierreAnual | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const cargar = useCallback(async () => {
    setData(null);
    try { setData(await cierreApi.anual(token, anio)); }
    catch (e) { notify(errorMsg(e, 'No se pudo cargar el cierre anual'), 'error'); }
  }, [token, notify, anio]);
  useEffect(() => { void cargar(); setConfirmar(false); }, [cargar]);

  const accion = async (fn: () => Promise<CierreAnual>, ok: string) => {
    try { setData(await fn()); setConfirmar(false); notify(ok, 'success'); }
    catch (e) { notify(errorMsg(e, 'No se pudo completar el cierre anual'), 'error'); }
  };
  const pendientes = data?.verificaciones.filter((v) => !v.ok).length ?? 0;
  const resultado = data && (data.utilidad >= 0 ? `Utilidad de ${saldo(data.utilidad)} a 360505` : `Pérdida de ${saldo(-data.utilidad)} a 361005`);
  return (
    <section className="rec-panel flush">
      <div className="pc-toolbar cb-filtros"><SelectorAnio id="ca-anio" anio={anio} onChange={setAnio} /></div>
      {!data && <div className="rec-empty">Cargando…</div>}
      {data?.activo && (
        <div className="cb-inset">
          <p className="rec-callout good">
            {anio} está cerrado{data.activo.comprobante ? ` con el comprobante ${data.activo.comprobante}` : ' (sin cuentas de resultado)'} el {data.activo.fecha}.{' '}
            {data.activo.utilidad >= 0 ? 'Utilidad' : 'Pérdida'}: {saldo(Math.abs(data.activo.utilidad))}.{data.activo.motivo ? ` Motivo: ${data.activo.motivo}.` : ''}
          </p>
          <div className="rec-actions">
            {data.activo.idComprobante && <button type="button" className="rec-btn" onClick={() => abrirComprobante(data.activo!.idComprobante!)}>Ver comprobante</button>}
            {puedeConfigurar && !confirmar && <button type="button" className="rec-btn danger" onClick={() => setConfirmar(true)}><LockOpen size={15} aria-hidden="true" /> Anular cierre</button>}
          </div>
          {confirmar && (
            <MotivoBox id="ca-anular" label="¿Por qué se anula el cierre? Diciembre queda abierto" boton="Anular cierre"
              onConfirm={(m) => accion(() => cierreApi.anularAnio(token, anio, m), `Cierre de ${anio} anulado`)} onCancel={() => setConfirmar(false)} />
          )}
        </div>
      )}
      {data && !data.activo && (
        <div className="cb-inset">
          <ListaVerificaciones items={data.verificaciones} />
          <p className="rec-hint">El comprobante CC al 31/12/{anio} lleva las clases 4 a 7 a 590505 y su saldo a {resultado}. Después quedan cerrados los 12 meses.</p>
          {puedeConfigurar && data.lineas.length > 0 && (pendientes === 0 && !confirmar ? (
            <div className="rec-actions"><button type="button" className="rec-btn primary" onClick={() => setConfirmar(true)}><Lock size={15} aria-hidden="true" /> Cerrar {anio}</button></div>
          ) : !confirmar ? (
            <div className="rec-actions"><button type="button" className="rec-btn" onClick={() => setConfirmar(true)}><Lock size={15} aria-hidden="true" /> Cerrar con pendientes…</button></div>
          ) : pendientes === 0 ? (
            <div className="rec-confirm"><span>¿Registrar el cierre de {anio}? {resultado}.</span><div className="rec-actions">
              <button type="button" className="rec-btn primary" onClick={() => void accion(() => cierreApi.cerrarAnio(token, anio), `${anio} cerrado`)}>Confirmar cierre</button>
              <button type="button" className="rec-btn link" onClick={() => setConfirmar(false)}>Cancelar</button>
            </div></div>
          ) : (
            <MotivoBox id="ca-cerrar" label={`Hay ${pendientes} verificaciones pendientes. Motivo para cerrar de todas formas`} boton="Cerrar con pendientes"
              onConfirm={(m) => accion(() => cierreApi.cerrarAnio(token, anio, m), `${anio} cerrado`)} onCancel={() => setConfirmar(false)} />
          ))}
        </div>
      )}
      {data && data.lineas.length > 0 && (
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>Cuenta</th><th>Tercero</th><th>Detalle</th><th className="num">Débito</th><th className="num">Crédito</th></tr></thead>
            <tbody>
              {data.lineas.map((l, i) => (
                <tr key={i}><td className="pc-code">{l.cuenta}</td><td>{l.terceroNombre ?? '—'}{l.terceroIdentificacion && <small>{l.terceroIdentificacion}</small>}</td><td>{l.descripcion}</td><td className="num">{valor(l.debito)}</td><td className="num">{valor(l.credito)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && !data.activo && !data.lineas.length && <div className="rec-empty">{anio} no tiene saldos en cuentas de resultado: no hay nada que cerrar.</div>}
    </section>
  );
};

/* ---------- Estados financieros ---------- */
const SelectorNivel: React.FC<{ id: string; nivel: number; onChange: (n: number) => void }> = ({ id, nivel, onChange }) => (
  <label className="rec-field" htmlFor={id}><span>Nivel de detalle</span>
    <select id={id} value={nivel} onChange={(e) => onChange(Number(e.target.value))}>
      {Object.entries(NIVELES).slice(0, 4).map(([n, label]) => <option key={n} value={n}>Hasta {label.toLowerCase()}</option>)}
    </select>
  </label>
);

const Acciones: React.FC<{ csv: () => void }> = ({ csv }) => (
  <div className="rec-actions">
    <button type="button" className="rec-btn" onClick={() => window.print()}><Printer size={15} aria-hidden="true" /> Imprimir</button>
    <button type="button" className="rec-btn" onClick={csv}><Download size={15} aria-hidden="true" /> Excel (CSV)</button>
  </div>
);

const TablaEstado: React.FC<{ titulo: string; columnas: [string, string]; filas: FilaEstado[]; totales: Array<[string, Comparado]> }> = ({ titulo, columnas, filas, totales }) => (
  <div className="cb-print">
    <h2 className="cb-print-only">{titulo}</h2>
    <div className="rec-tscroll pc-scroll">
      <table className="rec-table pc-table">
        <thead><tr><th>Código</th><th>Cuenta</th><th className="num">{columnas[0]}</th><th className="num">{columnas[1]}</th></tr></thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.codigo} className={`pc-n${f.nivel}`}>
              <td className="pc-code" style={{ paddingLeft: 14 + (f.nivel - 1) * 14 }}>{f.codigo}</td>
              <td className="pc-name">{f.nombre}</td>
              <td className={`num ${f.saldo < 0 ? 'cb-contra' : ''}`}>{saldo(f.saldo)}</td>
              <td className={`num ${f.anterior < 0 ? 'cb-contra' : ''}`}>{saldo(f.anterior)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          {totales.map(([label, t]) => <tr key={label}><td colSpan={2}>{label}</td><td className="num">{saldo(t.actual)}</td><td className="num">{saldo(t.anterior)}</td></tr>)}
        </tfoot>
      </table>
    </div>
  </div>
);

const csvEstado = (nombre: string, columnas: [string, string], filas: FilaEstado[], totales: Array<[string, Comparado]>) =>
  descargarCsv(nombre, [['Código', 'Cuenta', ...columnas], ...filas.map((f) => [f.codigo, f.nombre, f.saldo, f.anterior]), ...totales.map(([l, t]) => ['', l, t.actual, t.anterior])]);

const Situacion: React.FC<{ token: string }> = ({ token }) => {
  const [corte, setCorte] = useState(hoy());
  const [nivel, setNivel] = useState(2);
  const { data, error } = useReporte<EstadoSituacion>(() => cierreApi.situacion(token, { fecha: corte, nivel }), [token, corte, nivel], Boolean(corte));
  const columnas: [string, string] = data ? [fecha(data.fecha), fecha(data.fechaAnterior)] : ['', ''];
  const t = data?.totales;
  const totales: Array<[string, Comparado]> = t ? [
    ['Total activo', t.activo], ['Total pasivo', t.pasivo], ['Resultado del ejercicio sin cerrar', t.resultado], ['Total patrimonio (con el resultado)', t.patrimonio],
    ['Pasivo + patrimonio', { actual: (Math.round(t.pasivo.actual * 100) + Math.round(t.patrimonio.actual * 100)) / 100, anterior: (Math.round(t.pasivo.anterior * 100) + Math.round(t.patrimonio.anterior * 100)) / 100 }]
  ] : [];
  const cuadra = t ? Math.round(t.activo.actual * 100) === Math.round(t.pasivo.actual * 100) + Math.round(t.patrimonio.actual * 100) : true;
  return (
    <section className="rec-panel flush">
      <div className="pc-toolbar cb-filtros">
        <label className="rec-field" htmlFor="es-fecha"><span>Fecha de corte</span><input id="es-fecha" type="date" value={corte} onChange={(e) => setCorte(e.target.value)} /></label>
        <SelectorNivel id="es-nivel" nivel={nivel} onChange={setNivel} />
        {data && <Acciones csv={() => csvEstado(`situacion-financiera-${data.fecha}.csv`, columnas, data.filas, totales)} />}
      </div>
      {error && <p className="rec-callout bad cb-inset" role="alert">{error}</p>}
      {!data && !error && <div className="rec-empty">Generando…</div>}
      {data && !cuadra && <p className="rec-callout bad cb-inset">El activo no es igual a pasivo + patrimonio: revisa los saldos de las clases 8 y 9 o los comprobantes.</p>}
      {data && <TablaEstado titulo={`Estado de situación financiera al ${fecha(data.fecha)}`} columnas={columnas} filas={data.filas} totales={totales} />}
    </section>
  );
};

const Resultados: React.FC<{ token: string }> = ({ token }) => {
  const [r, setR] = useState({ desde: `${anioActual}-01-01`, hasta: hoy() });
  const [nivel, setNivel] = useState(2);
  const { data, error } = useReporte<EstadoResultados>(() => cierreApi.resultados(token, { ...r, nivel }), [token, r.desde, r.hasta, nivel], Boolean(r.desde && r.hasta));
  const columnas: [string, string] = data ? [`${fecha(data.desde)} a ${fecha(data.hasta)}`, `${fecha(data.desdeAnterior)} a ${fecha(data.hastaAnterior)}`] : ['', ''];
  const t = data?.totales;
  const totales: Array<[string, Comparado]> = t ? [['Ingresos', t.ingresos], ['Gastos', t.gastos], ['Costos', t.costos], [t.utilidad.actual >= 0 ? 'Utilidad del periodo' : 'Pérdida del periodo', t.utilidad]] : [];
  return (
    <section className="rec-panel flush">
      <Rango id="er" {...r} onChange={setR}>
        <SelectorNivel id="er-nivel" nivel={nivel} onChange={setNivel} />
        {data && <Acciones csv={() => csvEstado(`estado-resultados-${data.desde}-${data.hasta}.csv`, columnas, data.filas, totales)} />}
      </Rango>
      {error && <p className="rec-callout bad cb-inset" role="alert">{error}</p>}
      {!data && !error && <div className="rec-empty">Generando…</div>}
      {data && <TablaEstado titulo={`Estado de resultados del ${columnas[0]}`} columnas={columnas} filas={data.filas} totales={totales} />}
      <p className="rec-hint cb-inset">No incluye el comprobante de cierre anual, así que muestra el resultado aunque el año ya esté cerrado.</p>
    </section>
  );
};
