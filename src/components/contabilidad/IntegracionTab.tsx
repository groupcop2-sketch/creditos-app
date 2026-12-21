import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarCheck, Link2, RefreshCw, Search } from 'lucide-react';
import {
  causacionApi, contableApi, finMesAnterior, hoy, integracionApi, movimientosApi, saldo, valor,
  type BancoEgreso, type CausacionRegistrada, type CorridaCausacion, type Catalogo, type Cuenta, type EstadoEvento, type EventoCredito, type Regla, type ReglasEvento
} from './contabilidad.api';
import { fecha, MESES } from '../recaudo/recaudo.api';
import { errorMsg, Pill, type Notify } from '../recaudo/recaudo.shared';

type Props = { token: string; notify: Notify; puedeConfigurar: boolean; abrirComprobante: (id: number) => void };
type Seccion = 'eventos' | 'causacion' | 'reglas' | 'bancos';

const ESTADOS: Record<EstadoEvento, [string, string]> = {
  PENDIENTE: ['Pendiente', 'info'], CONTABILIZADO: ['Contabilizado', 'good'], OMITIDO: ['Sin asiento', 'neutral'], ERROR: ['Con error', 'bad']
};
const TIPOS: Record<string, string> = {
  DESEMBOLSO: 'Desembolso', RECAUDO: 'Recaudo', CAUSACION: 'Causación', REVERSO_PAGO: 'Reverso de pago', REVERSO_DESEMBOLSO: 'Anulación de desembolso'
};

/** Cuentas que reciben movimiento, para los selectores de reglas y bancos. */
function useCuentasMovibles(token: string) {
  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  useEffect(() => { contableApi.cuentas(token).then(setCuentas).catch(() => setCuentas([])); }, [token]);
  return useMemo(() => {
    const todas = new Map(cuentas.map((c) => [c.codigo, c]));
    const movibles = cuentas.filter((c) => c.activa && c.aceptaMovimiento);
    const nombre = (codigo: string) => {
      const c = todas.get(codigo);
      return c ? [c.codigoPadre && todas.get(c.codigoPadre)?.nombre, c.nombre].filter(Boolean).join(' › ') : '';
    };
    return { movibles, esMovible: (codigo: string) => movibles.some((c) => c.codigo === codigo), nombre };
  }, [cuentas]);
}

/** Contabilización automática de Créditos: eventos y su estado, reglas por concepto y bancos de egreso. */
export const IntegracionTab: React.FC<Props> = (props) => {
  const [seccion, setSeccion] = useState<Seccion>('eventos');
  const cuentas = useCuentasMovibles(props.token);
  return (
    <>
      <header className="rec-head">
        <div>
          <span className="section-kicker">Contabilidad</span>
          <h1>Integración con Créditos</h1>
          <p className="rec-hint">Desembolsos, recaudos, causaciones y sus reversos se contabilizan solos cada minuto con las reglas de esta pantalla.</p>
        </div>
      </header>
      <div className="pc-chips cb-secciones" role="group" aria-label="Secciones de la integración">
        {([['eventos', 'Eventos'], ['causacion', 'Causación mensual'], ['reglas', 'Reglas contables'], ['bancos', 'Bancos de egreso']] as const).map(([k, label]) => (
          <button key={k} type="button" className={seccion === k ? 'active' : ''} aria-pressed={seccion === k} onClick={() => setSeccion(k)}>{label}</button>
        ))}
      </div>
      <datalist id="ig-cuentas">{cuentas.movibles.map((c) => <option key={c.codigo} value={c.codigo}>{cuentas.nombre(c.codigo)}</option>)}</datalist>
      {seccion === 'eventos' && <Eventos {...props} />}
      {seccion === 'causacion' && <Causacion {...props} />}
      {seccion === 'reglas' && <Reglas {...props} cuentas={cuentas} />}
      {seccion === 'bancos' && <Bancos {...props} cuentas={cuentas} />}
    </>
  );
};

type CuentasCtx = ReturnType<typeof useCuentasMovibles>;

/* ---------- Eventos ---------- */
const Eventos: React.FC<Props> = ({ token, notify, puedeConfigurar, abrirComprobante }) => {
  const [estado, setEstado] = useState<EstadoEvento | ''>('');
  const [q, setQ] = useState('');
  const [data, setData] = useState<{ resumen: Partial<Record<EstadoEvento, number>>; eventos: EventoCredito[] } | null>(null);
  const [error, setError] = useState('');
  const [procesando, setProcesando] = useState(false);

  const cargar = useCallback(async () => {
    try { setData(await integracionApi.eventos(token, { estado, q })); setError(''); }
    catch (e) { setError(errorMsg(e, 'No se pudieron cargar los eventos')); }
  }, [token, estado, q]);
  useEffect(() => { const t = setTimeout(() => void cargar(), 250); return () => clearTimeout(t); }, [cargar]);

  const procesar = async () => {
    setProcesando(true);
    try {
      const r = await integracionApi.procesar(token);
      notify(r.ocupado ? 'Ya hay una contabilización en curso; espera un momento.' : `${r.contabilizados} contabilizados, ${r.errores} con error, ${r.omitidos} sin asiento`, r.errores || r.ocupado ? 'warning' : 'success');
      await cargar();
    } catch (e) { notify(errorMsg(e, 'No se pudo procesar'), 'error'); }
    finally { setProcesando(false); }
  };

  const r = data?.resumen ?? {};
  return (
    <>
      {error && <p className="rec-callout bad" role="alert">{error}</p>}
      <div className="rec-tiles">
        {(Object.keys(ESTADOS) as EstadoEvento[]).map((k) => (
          <div key={k}><span>{ESTADOS[k][0]}</span><strong>{data ? (r[k] ?? 0).toLocaleString('es-CO') : '—'}</strong></div>
        ))}
      </div>
      {(r.ERROR ?? 0) > 0 && <p className="rec-callout warn">Hay eventos con error. Casi siempre falta una regla contable o el periodo está cerrado: corrígelo y los eventos se reintentan solos.</p>}
      <section className="rec-panel flush">
        <div className="pc-toolbar cb-filtros">
          <label className="rec-field" htmlFor="ig-estado"><span>Estado</span>
            <select id="ig-estado" value={estado} onChange={(e) => setEstado(e.target.value as EstadoEvento | '')}>
              <option value="">Todos</option>
              {(Object.keys(ESTADOS) as EstadoEvento[]).map((k) => <option key={k} value={k}>{ESTADOS[k][0]}</option>)}
            </select>
          </label>
          <label className="pc-search" htmlFor="ig-q">
            <Search size={16} aria-hidden="true" /><span className="sr-only">Buscar</span>
            <input id="ig-q" type="search" value={q} placeholder="Crédito o cliente" onChange={(e) => setQ(e.target.value)} />
          </label>
          {puedeConfigurar && (
            <button type="button" className="rec-btn primary" disabled={procesando} onClick={() => void procesar()}>
              <RefreshCw size={15} aria-hidden="true" /> {procesando ? 'Procesando…' : 'Procesar ahora'}
            </button>
          )}
        </div>
        {!data && !error && <div className="rec-empty">Cargando eventos…</div>}
        {data && !data.eventos.length && <div className="rec-empty"><Link2 size={26} aria-hidden="true" /><span>No hay eventos con este filtro.</span></div>}
        {data && data.eventos.length > 0 && (
          <div className="rec-tscroll">
            <table className="rec-table">
              <thead><tr><th>Fecha</th><th>Crédito</th><th>Evento</th><th className="num">Valor</th><th>Estado</th><th>Comprobante</th></tr></thead>
              <tbody>
                {data.eventos.map((e) => (
                  <tr key={e.id}>
                    <td>{fecha(e.fecha)}</td>
                    <td className="pc-code">{e.consecutivo}</td>
                    <td>{TIPOS[e.tipo] ?? e.tipo}</td>
                    <td className="num">{valor(e.valor)}</td>
                    <td className="ig-estado">
                      <Pill tone={ESTADOS[e.estado][1]}>{ESTADOS[e.estado][0]}</Pill>
                      {e.error && <small>{e.error}</small>}
                    </td>
                    <td>{e.idComprobante ? <button type="button" className="rec-btn link cb-num" onClick={() => abrirComprobante(e.idComprobante!)}>{e.comprobante}</button> : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.eventos.length === 500 && <p className="rec-hint pc-foot">Se muestran los 500 más recientes. Filtra por estado o crédito.</p>}
          </div>
        )}
      </section>
    </>
  );
};

/* ---------- Reglas ---------- */
type Fila = { cuentaDebito: string; cuentaCredito: string; centroCosto: string };
const vacia = (r: Regla | null): Fila => ({ cuentaDebito: r?.cuentaDebito ?? '', cuentaCredito: r?.cuentaCredito ?? '', centroCosto: r?.centroCosto ?? '' });

const Reglas: React.FC<Props & { cuentas: CuentasCtx }> = ({ token, notify, puedeConfigurar, cuentas }) => {
  const [eventos, setEventos] = useState<ReglasEvento[] | null>(null);
  const [filas, setFilas] = useState<Record<string, Fila>>({});
  const [centros, setCentros] = useState<Catalogo[]>([]);
  const [guardando, setGuardando] = useState('');

  const cargar = useCallback(async () => {
    try {
      const r = await integracionApi.reglas(token);
      setEventos(r);
      setFilas(Object.fromEntries(r.flatMap((e) => e.conceptos.map((c) => [`${e.evento}|${c.concepto}`, vacia(c.regla)]))));
    } catch (e) { notify(errorMsg(e, 'No se pudieron cargar las reglas'), 'error'); }
  }, [token, notify]);
  useEffect(() => { void cargar(); movimientosApi.catalogo(token, 'centros-costo').then((c) => setCentros(c.filter((x) => x.activo))).catch(() => setCentros([])); }, [cargar, token]);

  const guardar = async (evento: string, concepto: string, quitar = false) => {
    const k = `${evento}|${concepto}`;
    const f = filas[k];
    setGuardando(k);
    try {
      await integracionApi.guardarRegla(token, evento, concepto, quitar ? null : { cuentaDebito: f.cuentaDebito, cuentaCredito: f.cuentaCredito, centroCosto: f.centroCosto || null });
      notify(quitar ? 'Regla quitada' : 'Regla guardada; los eventos con error se reintentan en la próxima corrida', 'success');
      await cargar();
    } catch (e) { notify(errorMsg(e, 'No se pudo guardar la regla'), 'error'); }
    finally { setGuardando(''); }
  };

  if (!eventos) return <p className="muted-note">Cargando reglas…</p>;
  return (
    <>
      <p className="rec-hint">Cada concepto debita y acredita las cuentas de su regla. El tercero de cada línea es el cliente del crédito. Solo se aceptan cuentas que reciben movimiento.</p>
      {eventos.map((e) => (
        <section key={e.evento} className="rec-panel flush">
          <div className="rec-panel-head"><h2>{e.nombre}</h2><span className="rec-hint">Comprobante {e.tipoComprobante}</span></div>
          <div className="rec-tscroll">
            <table className="rec-table cb-lineas ig-reglas">
              <thead><tr><th>Concepto</th><th>Cuenta débito</th><th>Cuenta crédito</th><th>C. costo</th>{puedeConfigurar && <th><span className="sr-only">Acciones</span></th>}</tr></thead>
              <tbody>
                {e.conceptos.map((c) => {
                  const k = `${e.evento}|${c.concepto}`;
                  const f = filas[k] ?? vacia(null);
                  const cambio = JSON.stringify(f) !== JSON.stringify(vacia(c.regla));
                  const set = (p: Partial<Fila>) => setFilas((prev) => ({ ...prev, [k]: { ...f, ...p } }));
                  const completa = cuentas.esMovible(f.cuentaDebito) && cuentas.esMovible(f.cuentaCredito);
                  const celda = (campo: 'cuentaDebito' | 'cuentaCredito', label: string) => (
                    <td className="cb-cuenta">
                      <input list="ig-cuentas" inputMode="numeric" aria-label={`${label}, ${c.nombre}`} value={f[campo]} disabled={!puedeConfigurar}
                        aria-invalid={Boolean(f[campo]) && !cuentas.esMovible(f[campo])} onChange={(ev) => set({ [campo]: ev.target.value.replace(/\D/g, '') })} />
                      <small>{f[campo] ? cuentas.nombre(f[campo]) || 'No existe' : ''}</small>
                    </td>
                  );
                  return (
                    <tr key={k}>
                      <td className="ig-concepto">
                        <strong>{c.nombre}</strong>
                        {c.ayuda && <small>{c.ayuda}</small>}
                        {!c.regla && <span className="rec-pill rec-neutral">Sin regla</span>}
                      </td>
                      {celda('cuentaDebito', 'Cuenta débito')}
                      {celda('cuentaCredito', 'Cuenta crédito')}
                      <td>
                        <select aria-label={`Centro de costo, ${c.nombre}`} value={f.centroCosto} disabled={!puedeConfigurar} onChange={(ev) => set({ centroCosto: ev.target.value })}>
                          <option value="">—</option>
                          {centros.map((x) => <option key={x.codigo} value={x.codigo}>{x.codigo}</option>)}
                        </select>
                      </td>
                      {puedeConfigurar && (
                        <td><div className="rec-row-actions">
                          <button type="button" className="rec-btn link" disabled={!cambio || !completa || guardando === k} onClick={() => void guardar(e.evento, c.concepto)}>Guardar</button>
                          {c.regla && <button type="button" className="rec-btn link danger" disabled={guardando === k} onClick={() => void guardar(e.evento, c.concepto, true)}>Quitar</button>}
                        </div></td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </>
  );
};

/* ---------- Bancos ---------- */
const Bancos: React.FC<Props & { cuentas: CuentasCtx }> = ({ token, notify, puedeConfigurar, cuentas }) => {
  const [bancos, setBancos] = useState<BancoEgreso[] | null>(null);
  const [edicion, setEdicion] = useState<Record<number, string>>({});
  const cargar = useCallback(async () => {
    try { const b = await integracionApi.bancos(token); setBancos(b); setEdicion(Object.fromEntries(b.map((x) => [x.idCuentaEgreso, x.cuenta ?? '']))); }
    catch (e) { notify(errorMsg(e, 'No se pudieron cargar los bancos'), 'error'); }
  }, [token, notify]);
  useEffect(() => { void cargar(); }, [cargar]);

  const guardar = async (b: BancoEgreso) => {
    try {
      await integracionApi.guardarBanco(token, b.idCuentaEgreso, edicion[b.idCuentaEgreso] || null);
      notify('Banco asociado', 'success');
      await cargar();
    } catch (e) { notify(errorMsg(e, 'No se pudo guardar'), 'error'); }
  };

  return (
    <section className="rec-panel flush">
      <div className="rec-panel-head"><h2>Bancos de egreso</h2><span className="rec-hint">El giro de cada desembolso se acredita a la auxiliar del banco desde el que salió. Sin auxiliar, se usa la cuenta crédito de la regla “Giro al cliente”.</span></div>
      <div className="rec-tscroll">
        <table className="rec-table cb-lineas">
          <thead><tr><th>Cuenta de egreso</th><th>Auxiliar contable</th>{puedeConfigurar && <th><span className="sr-only">Acciones</span></th>}</tr></thead>
          <tbody>
            {bancos?.map((b) => {
              const v = edicion[b.idCuentaEgreso] ?? '';
              return (
                <tr key={b.idCuentaEgreso} className={b.activo ? '' : 'pc-off'}>
                  <td><strong>{b.banco}</strong><small>{b.tipoCuenta} {b.numeroCuenta}{b.titular ? ` · ${b.titular}` : ''}</small></td>
                  <td className="cb-cuenta">
                    <input list="ig-cuentas" inputMode="numeric" aria-label={`Auxiliar de ${b.banco} ${b.numeroCuenta}`} value={v} disabled={!puedeConfigurar}
                      placeholder="Ej: 11100501" aria-invalid={Boolean(v) && !cuentas.esMovible(v)}
                      onChange={(e) => setEdicion({ ...edicion, [b.idCuentaEgreso]: e.target.value.replace(/\D/g, '') })} />
                    <small>{v ? cuentas.nombre(v) || 'No existe' : 'Sin asociar'}</small>
                  </td>
                  {puedeConfigurar && (
                    <td><div className="rec-row-actions">
                      <button type="button" className="rec-btn link" disabled={v === (b.cuenta ?? '') || (Boolean(v) && !cuentas.esMovible(v))} onClick={() => void guardar(b)}>Guardar</button>
                    </div></td>
                  )}
                </tr>
              );
            })}
            {bancos && !bancos.length && <tr><td colSpan={3} className="rec-muted">Créditos no tiene cuentas de egreso registradas.</td></tr>}
          </tbody>
        </table>
      </div>
    </section>
  );
};

/* ---------- Causación mensual de la cartera ---------- */
const Causacion: React.FC<Props> = ({ token, notify, puedeConfigurar }) => {
  const [corte, setCorte] = useState(finMesAnterior());
  const [corrida, setCorrida] = useState<CorridaCausacion | null>(null);
  const [historial, setHistorial] = useState<CausacionRegistrada[]>([]);
  const [periodoCerrado, setPeriodoCerrado] = useState(false);
  const [busy, setBusy] = useState<'' | 'simular' | 'causar'>('');
  const [confirmar, setConfirmar] = useState(false);

  const cargarHistorial = useCallback(() => causacionApi.listar(token).then(setHistorial).catch(() => setHistorial([])), [token]);
  useEffect(() => { void cargarHistorial(); }, [cargarHistorial]);
  useEffect(() => {
    setCorrida(null); setConfirmar(false);
    const [y, m] = corte.split('-').map(Number);
    movimientosApi.periodos(token).then((ps) => setPeriodoCerrado(ps.some((p) => p.anio === y && p.mes === m && p.estado === 'CERRADO'))).catch(() => setPeriodoCerrado(false));
  }, [token, corte]);

  const correr = async (simular: boolean) => {
    setBusy(simular ? 'simular' : 'causar'); setConfirmar(false);
    try {
      const r = await causacionApi.correr(token, corte, simular);
      setCorrida(r);
      if (!simular) {
        notify(`Causación registrada: ${r.totales.creditos} créditos por ${saldo(r.totales.interes + r.totales.mora + r.totales.cargos)}`, r.totales.errores ? 'warning' : 'success');
        void cargarHistorial();
        // Contabiliza de una vez; si la corrida automática está ocupada, lo hará en el siguiente minuto
        integracionApi.procesar(token).catch(() => undefined);
      }
    } catch (e) { notify(errorMsg(e, 'No se pudo calcular la causación'), 'error'); }
    finally { setBusy(''); }
  };

  const t = corrida?.totales;
  const ingreso = t ? t.interes + t.mora + t.cargos : 0;
  const [y, m] = corte.split('-').map(Number);
  return (
    <>
      <section className="rec-panel">
        <div className="rec-panel-head cb-flush-head">
          <h2>Causación de fin de mes</h2>
          <span className="rec-hint">Causa el interés, los cargos y la mora corrida hasta el corte de las cuotas vencidas y no pagadas de todos los créditos desembolsados. Lo ya causado no se repite.</span>
        </div>
        <div className="rec-actions">
          <label className="rec-field" htmlFor="ca-corte"><span>Fecha de corte</span>
            <input id="ca-corte" type="date" required max={hoy()} value={corte} onChange={(e) => setCorte(e.target.value)} />
          </label>
          <button type="button" className="rec-btn" disabled={Boolean(busy) || !corte} onClick={() => void correr(true)}>
            <Search size={15} aria-hidden="true" /> {busy === 'simular' ? 'Calculando…' : 'Simular'}
          </button>
          {busy && <span className="rec-hint" role="status">Recorre crédito por crédito; puede tardar alrededor de un minuto.</span>}
        </div>
        {periodoCerrado && <p className="rec-callout warn">El periodo contable de {MESES[m - 1]} {y} está cerrado: la causación quedará registrada en Créditos, pero su contabilización quedará con error hasta reabrir el periodo.</p>}
        {corrida && t && (
          <>
            <div className="rec-tiles">
              <div><span>Créditos</span><strong>{t.creditos}</strong>{t.errores > 0 && <small className="cb-contra">{t.errores} con error</small>}</div>
              <div><span>Interés</span><strong>{saldo(t.interes)}</strong></div>
              <div><span>Mora</span><strong>{saldo(t.mora)}</strong></div>
              <div><span>Cargos</span><strong>{saldo(t.cargos)}</strong></div>
              <div><span>Ingreso a contabilizar</span><strong>{saldo(ingreso)}</strong><small className="rec-hint">Capital vencido: {saldo(t.capital)} (sin asiento)</small></div>
            </div>
            {corrida.simulada ? (
              puedeConfigurar && t.creditos > 0 && (
                confirmar ? (
                  <div className="rec-confirm">
                    <p>Se causarán {t.creditos} créditos con corte al {fecha(corrida.fechaCorte)} por {saldo(ingreso)}. Para deshacerlo habría que reversar crédito por crédito.</p>
                    <div className="rec-actions">
                      <button type="button" className="rec-btn primary" disabled={Boolean(busy)} onClick={() => void correr(false)}>{busy === 'causar' ? 'Causando…' : 'Confirmar causación'}</button>
                      <button type="button" className="rec-btn link" onClick={() => setConfirmar(false)}>Cancelar</button>
                    </div>
                  </div>
                ) : (
                  <div className="rec-actions"><button type="button" className="rec-btn primary" onClick={() => setConfirmar(true)}><CalendarCheck size={15} aria-hidden="true" /> Causar {t.creditos} créditos</button></div>
                )
              )
            ) : <p className="rec-callout good">Causación registrada. Las notas contables aparecen en Eventos en menos de un minuto.</p>}
            {corrida.simulada && t.creditos === 0 && !t.errores && <p className="rec-callout good">No hay nada pendiente por causar a esta fecha.</p>}
          </>
        )}
      </section>

      {corrida && corrida.creditos.length > 0 && (
        <section className="rec-panel flush">
          <div className="rec-panel-head"><h2>{corrida.simulada ? 'Simulación' : 'Causado'} por crédito</h2></div>
          <div className="rec-tscroll">
            <table className="rec-table">
              <thead><tr><th>Crédito</th><th>Cliente</th><th className="num">Cuotas</th><th className="num">Interés</th><th className="num">Mora</th><th className="num">Cargos</th><th className="num">Ingreso</th></tr></thead>
              <tbody>
                {corrida.creditos.map((c) => (
                  <tr key={c.creditoId}>
                    <td className="pc-code">{c.consecutivo ?? c.creditoId}</td>
                    <td>{c.cliente ?? '—'}{c.error && <small className="cb-contra">{c.error}</small>}</td>
                    <td className="num">{c.cuotas || '—'}</td>
                    <td className="num">{valor(c.interes)}</td><td className="num">{valor(c.mora)}</td><td className="num">{valor(c.cargos)}</td>
                    <td className="num">{valor(c.interes + c.mora + c.cargos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rec-panel flush">
        <div className="rec-panel-head"><h2>Causaciones registradas</h2><span className="rec-hint">Por fecha de corte; incluye las hechas crédito por crédito desde Créditos.</span></div>
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>Corte</th><th className="num">Créditos</th><th className="num">Interés</th><th className="num">Mora</th><th className="num">Cargos</th></tr></thead>
            <tbody>
              {historial.map((h) => (
                <tr key={h.fecha}><td>{fecha(h.fecha)}</td><td className="num">{h.creditos}</td><td className="num">{valor(h.interes)}</td><td className="num">{valor(h.mora)}</td><td className="num">{valor(h.cargos)}</td></tr>
              ))}
              {!historial.length && <tr><td colSpan={5} className="rec-muted">Aún no hay causaciones.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
};
