import React, { useEffect, useState } from 'react';
import { API_URL, request } from '../../api';
import { descargar } from '../recaudo/recaudo.shared';

type Tramo = 'PREVENTIVA' | 'ADMINISTRATIVA' | 'PREJURIDICA' | 'JURIDICA';
type Causa = 'NOVEDAD' | 'NO_DESCONTO' | 'POR_IDENTIFICAR';
type EstadoPromesa = 'PENDIENTE' | 'CUMPLIDA' | 'PARCIAL' | 'INCUMPLIDA';
type CreditoMora = {
  creditoId: number; consecutivo: string; cliente: string; identificacion: string; empresa: string | null; dias: number; tramo: Tramo;
  cuotas: number; vencido: number; causa: Causa; detalleCausa: string | null;
  ultimaGestion: { canal: string; resultado: string; fecha: string; gestor: string | null } | null;
  proximoContacto: string | null; gestionHoy: boolean; promesa: { fecha: string; valor: number } | null;
};
type Cartera = { resumen: { creditos: number; vencido: number; indiceMora: number; tramos: Array<{ tramo: Tramo; creditos: number; vencido: number }> }; creditos: CreditoMora[] };
type Ficha = {
  creditoId: number; consecutivo: string; cliente: string; identificacion: string; empresa: string | null; correoEmpresa: string | null;
  contacto: { telefono: string | null; correo: string | null }; dias: number; tramo: Tramo | null; totalVencido: number; saldoCapital: number;
  cuotasPendientes: number; plazo: number | null; causa: Causa; detalleCausa: string | null;
  gastosCobranza: number; totalConGastos: number; reportableCentralesDesde: string | null;
  juridico: { motivo: string; fecha: string; usuario: string | null } | null;
  avisos: Array<{ id: number; codigo: string; referencia: string; destino: string | null; enviado: boolean; detalle: string | null; fecha: string }>;
  cuotas: Array<{ numero: number; vencimiento: string; dias: number; valorCuota: number; mora: number; pagado: number; pendiente: number }>;
  gestiones: Array<{ id: number; canal: string; resultado: string; observacion: string; proximoContacto: string | null; fecha: string; gestor: string | null }>;
  promesas: Array<{ id: number; fecha: string; valor: number; pagado: number; estado: EstadoPromesa }>;
};
type Agenda = {
  indicadores: { promesasMes: number; cumplidasPct: number | null; recuperadoMes: number };
  promesas: Array<{ id: number; creditoId: number; consecutivo: string; cliente: string; gestor: string | null; canal: string; fecha: string; valor: number; pagado: number; estado: EstadoPromesa }>;
};
type AvisoRegla = { activo: boolean; dias: number };
type Config = {
  diasPrejuridico: number; diasJuridico: number; gastos: { activo: boolean; porcentaje: number; desdeDias: number };
  avisos: { recordatorio: AvisoRegla; moraCliente: AvisoRegla; pagaduria: AvisoRegla; cartaPrejuridica: { activo: boolean }; avisoCentrales: AvisoRegla };
};
type AvisoPendiente = { creditoId: number; codigo: string; referencia: string; activo: boolean; nombre: string; consecutivo: string; cliente: string };
type Props = { token: string; notify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void };

const TRAMO: Record<Tramo, { nombre: string; rango: string; tono: string }> = {
  PREVENTIVA: { nombre: 'Preventiva', rango: '1 a 30 días', tono: 'rec-info' },
  ADMINISTRATIVA: { nombre: 'Administrativa', rango: '31 a 60 días', tono: 'rec-warn' },
  PREJURIDICA: { nombre: 'Prejurídica', rango: '61 a 90 días', tono: 'rec-warn' },
  JURIDICA: { nombre: 'Jurídica', rango: 'Más de 90 días', tono: 'rec-bad' }
};
const CAUSA: Record<Causa, { nombre: string; tono: string }> = {
  NOVEDAD: { nombre: 'Novedad de nómina', tono: 'rec-bad' },
  NO_DESCONTO: { nombre: 'Empresa no descontó', tono: 'rec-warn' },
  POR_IDENTIFICAR: { nombre: 'Por identificar', tono: 'rec-neutral' }
};
const CANAL: Record<string, string> = { LLAMADA: 'Llamada', WHATSAPP: 'WhatsApp', CORREO: 'Correo', VISITA: 'Visita', PAGADURIA: 'Pagaduría' };
const RESULTADO: Record<string, string> = {
  PROMESA_PAGO: 'Promesa de pago', CONTACTADO: 'Contactado', NO_CONTESTA: 'No contesta', NUMERO_ERRADO: 'Número errado',
  SE_NIEGA: 'Se niega a pagar', REMITIDO_JURIDICO: 'Remitido a jurídico'
};
// Written by the system (notices); not offered in the form.
const RESULTADO_SISTEMA: Record<string, string> = { AVISO_ENVIADO: 'Aviso enviado' };
const NOMBRE_AVISO: Record<string, string> = {
  RECORDATORIO: 'Recordatorio de cuota', MORA_CLIENTE: 'Aviso de mora al cliente', PAGADURIA: 'Aviso a la pagaduría',
  CARTA_PREJURIDICA: 'Carta prejurídica', AVISO_CENTRALES: 'Aviso previo a centrales'
};
const PROMESA: Record<EstadoPromesa, { nombre: string; tono: string }> = {
  PENDIENTE: { nombre: 'Pendiente', tono: 'rec-neutral' }, CUMPLIDA: { nombre: 'Cumplida', tono: 'rec-good' },
  PARCIAL: { nombre: 'Pago parcial', tono: 'rec-warn' }, INCUMPLIDA: { nombre: 'Incumplida', tono: 'rec-bad' }
};

const pesos = (v: number) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(v);
const fecha = (v: string) => v.slice(0, 10).split('-').reverse().join('/');
const fechaHora = (v: string) => new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(v));
const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());
const sumarDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const error = (err: unknown, texto: string) => (err instanceof Error ? err.message : texto);

/** Collections: past-due portfolio by stage, each credit's file and the promises agenda. Everything is computed by the API. */
export const CobranzaView: React.FC<Props> = ({ token, notify }) => {
  const [vista, setVista] = useState<'cartera' | 'promesas' | 'config'>('cartera');
  const [abierto, setAbierto] = useState<number | null>(null);
  const [recarga, setRecarga] = useState(0);

  if (abierto) return <FichaCobranza token={token} notify={notify} creditoId={abierto} onVolver={() => { setAbierto(null); setRecarga((n) => n + 1); }} />;
  return (
    <div className="rec-stack">
      <div className="rec-head">
        <div>
          <h1 className="cob-title">Cobranza</h1>
          <p className="rec-hint">Los días de mora se cuentan desde el vencimiento de la cuota más antigua sin pagar.</p>
        </div>
        <div className="rec-chips" role="tablist" aria-label="Vista de cobranza">
          <button type="button" role="tab" aria-selected={vista === 'cartera'} className={`rec-btn ${vista === 'cartera' ? 'primary' : ''}`} onClick={() => setVista('cartera')}>Cartera vencida</button>
          <button type="button" role="tab" aria-selected={vista === 'promesas'} className={`rec-btn ${vista === 'promesas' ? 'primary' : ''}`} onClick={() => setVista('promesas')}>Promesas de pago</button>
          <button type="button" role="tab" aria-selected={vista === 'config'} className={`rec-btn ${vista === 'config' ? 'primary' : ''}`} onClick={() => setVista('config')}>Reglas y avisos</button>
        </div>
      </div>
      {vista === 'cartera' && <><AvisosHoy key={`a${recarga}`} token={token} notify={notify} /><CarteraVencida key={recarga} token={token} notify={notify} onAbrir={setAbierto} /></>}
      {vista === 'promesas' && <AgendaPromesas key={recarga} token={token} notify={notify} onAbrir={setAbierto} />}
      {vista === 'config' && <ConfigCobranza token={token} notify={notify} />}
    </div>
  );
};

const CarteraVencida: React.FC<Props & { onAbrir: (id: number) => void }> = ({ token, notify, onAbrir }) => {
  const [data, setData] = useState<Cartera | null>(null);
  const [tramo, setTramo] = useState<Tramo | null>(null);
  const [causa, setCausa] = useState<Causa | ''>('');
  const [buscar, setBuscar] = useState('');
  const [soloHoy, setSoloHoy] = useState(false);

  useEffect(() => {
    request<Cartera>('/api/v1/cobranza/cartera', {}, token).then(setData).catch((err) => notify(error(err, 'No se pudo cargar la cartera'), 'error'));
  }, [token]); // notify is not stable in App; reloading on it would loop

  if (!data) return <p className="rec-hint">Cargando cartera…</p>;
  const q = buscar.trim().toLowerCase();
  const filas = data.creditos.filter((c) => (!tramo || c.tramo === tramo) && (!causa || c.causa === causa) && (!soloHoy || c.gestionHoy)
    && (!q || `${c.cliente} ${c.identificacion} ${c.consecutivo}`.toLowerCase().includes(q)));
  const total = data.resumen.vencido || 1;
  return (
    <>
      <section className="rec-panel" aria-label="Saldo vencido por tramo">
        <div className="rec-panel-head cob-flat">
          <h2>Saldo vencido por tramo</h2>
          <span>Total vencido <strong className="cob-big">{pesos(data.resumen.vencido)}</strong> · índice de mora <strong className="cob-bad">{data.resumen.indiceMora.toLocaleString('es-CO')} %</strong></span>
        </div>
        <div className="cob-barra" aria-hidden="true">
          {data.resumen.tramos.map((t) => <span key={t.tramo} className={`cob-t-${t.tramo}`} style={{ flexGrow: t.vencido / total }} />)}
        </div>
        <div className="rec-tiles">
          {data.resumen.tramos.map((t) => (
            <button key={t.tramo} type="button" aria-pressed={tramo === t.tramo} className={`cob-tramo ${tramo === t.tramo ? 'on' : ''}`} onClick={() => setTramo(tramo === t.tramo ? null : t.tramo)}>
              <span className={`cob-dot cob-t-${t.tramo}`} />{TRAMO[t.tramo].rango}
              <strong>{pesos(t.vencido)}</strong>
              <small>{t.creditos} crédito(s) · {TRAMO[t.tramo].nombre.toLowerCase()}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="rec-panel flush" aria-label="Créditos en mora">
        <div className="rec-panel-head">
          <div className="rec-actions">
            <label className="rec-field"><span>Buscar</span><input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Cliente, cédula o CR-" /></label>
            <label className="rec-field"><span>Causa</span>
              <select value={causa} onChange={(e) => setCausa(e.target.value as Causa | '')}>
                <option value="">Todas</option>
                {(Object.keys(CAUSA) as Causa[]).map((k) => <option key={k} value={k}>{CAUSA[k].nombre}</option>)}
              </select>
            </label>
          </div>
          <label className="cob-check"><input type="checkbox" checked={soloHoy} onChange={(e) => setSoloHoy(e.target.checked)} />Solo con gestión para hoy</label>
        </div>
        {filas.length === 0
          ? <p className="rec-empty">{data.creditos.length ? 'Ningún crédito coincide con los filtros.' : 'No hay créditos con cuotas vencidas.'}</p>
          : (
            <div className="rec-tscroll">
              <table className="rec-table">
                <thead><tr><th>Cliente / crédito</th><th>Pagaduría</th><th className="num">Días</th><th className="num">Vencido</th><th>Causa</th><th>Última gestión</th><th>Próximo paso</th></tr></thead>
                <tbody>
                  {filas.map((c) => (
                    <tr key={c.creditoId}>
                      <td><button type="button" className="rec-btn link cob-link" onClick={() => onAbrir(c.creditoId)}>{c.cliente}</button><br /><small className="rec-muted">{c.consecutivo} · CC {c.identificacion}</small></td>
                      <td>{c.empresa ?? '—'}</td>
                      <td className={`num cob-dias cob-d-${c.tramo}`}>{c.dias}</td>
                      <td className="num">{pesos(c.vencido)}</td>
                      <td><span className={`rec-pill ${CAUSA[c.causa].tono}`} title={c.detalleCausa ?? undefined}>{CAUSA[c.causa].nombre}</span></td>
                      <td>{c.ultimaGestion
                        ? <><small>{CANAL[c.ultimaGestion.canal]} · {RESULTADO[c.ultimaGestion.resultado] ?? RESULTADO_SISTEMA[c.ultimaGestion.resultado]}</small><br /><small className="rec-muted">{fechaHora(c.ultimaGestion.fecha)}{c.ultimaGestion.gestor ? ` · ${c.ultimaGestion.gestor}` : ''}</small></>
                        : <small className="rec-muted">Sin gestión</small>}</td>
                      <td><small>{c.promesa ? <span className="cob-good">Promesa {pesos(c.promesa.valor)} · {fecha(c.promesa.fecha)}</span>
                        : c.proximoContacto ? `Contactar ${fecha(c.proximoContacto)}` : 'Contactar hoy'}</small></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        <p className="rec-hint cob-foot">Mostrando {filas.length} de {data.creditos.length}. La causa sale del último archivo de nómina conciliado en Pagos y facturación.</p>
      </section>
    </>
  );
};

const FichaCobranza: React.FC<Props & { creditoId: number; onVolver: () => void }> = ({ token, notify, creditoId, onVolver }) => {
  const [f, setF] = useState<Ficha | null>(null);
  const [canal, setCanal] = useState('LLAMADA');
  const [resultado, setResultado] = useState('CONTACTADO');
  const [observacion, setObservacion] = useState('');
  const [promesaFecha, setPromesaFecha] = useState(sumarDias(hoy(), 5));
  const [promesaValor, setPromesaValor] = useState('');
  const [proximo, setProximo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [accion, setAccion] = useState<'juridico' | 'salir' | null>(null);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    request<Ficha>(`/api/v1/cobranza/creditos/${creditoId}`, {}, token).then(setF).catch((err) => notify(error(err, 'No se pudo cargar el crédito'), 'error'));
  }, [token, creditoId]); // notify is not stable in App

  const esPromesa = resultado === 'PROMESA_PAGO';
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      const body = { canal, resultado, observacion, proximoContacto: proximo || null, promesa: esPromesa ? { fecha: promesaFecha, valor: Number(promesaValor) } : null };
      setF(await request<Ficha>(`/api/v1/cobranza/creditos/${creditoId}/gestiones`, { method: 'POST', body: JSON.stringify(body) }, token));
      setObservacion(''); setPromesaValor(''); setProximo('');
      notify('Gestión guardada', 'success');
    } catch (err) {
      notify(error(err, 'No se pudo guardar la gestión'), 'error');
    } finally {
      setGuardando(false);
    }
  };

  const enviar = async (ruta: 'carta-prejuridica' | 'aviso-centrales', nombre: string) => {
    setOcupado(true);
    try {
      const r = await request<{ enviado: boolean; detalle: string; ficha: Ficha }>(`/api/v1/cobranza/creditos/${creditoId}/${ruta}`, { method: 'POST' }, token);
      setF(r.ficha);
      notify(r.enviado ? `${nombre}: ${r.detalle}` : `${nombre} no enviada: ${r.detalle}`, r.enviado ? 'success' : 'warning');
    } catch (err) {
      notify(error(err, `No se pudo enviar: ${nombre}`), 'error');
    } finally {
      setOcupado(false);
    }
  };
  const verCarta = async () => {
    try {
      const res = await fetch(`${API_URL}/api/v1/cobranza/creditos/${creditoId}/carta-prejuridica`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('No se pudo generar la carta');
      descargar(await res.blob(), `cobro-prejuridico_${f?.consecutivo ?? creditoId}.pdf`);
    } catch (err) { notify(error(err, 'No se pudo generar la carta'), 'error'); }
  };
  const juridico = async () => {
    setOcupado(true);
    try {
      setF(await request<Ficha>(`/api/v1/cobranza/creditos/${creditoId}/juridico`, { method: accion === 'salir' ? 'DELETE' : 'POST', body: JSON.stringify({ motivo }) }, token));
      notify(accion === 'salir' ? 'El crédito salió de cobro jurídico' : 'Crédito remitido a cobro jurídico', 'success');
      setAccion(null); setMotivo('');
    } catch (err) {
      notify(error(err, 'No se pudo cambiar la etapa'), 'error');
    } finally {
      setOcupado(false);
    }
  };

  if (!f) return <p className="rec-hint">Cargando…</p>;
  const tel = f.contacto.telefono?.replace(/\D/g, '');
  return (
    <div className="rec-stack">
      <button type="button" className="rec-btn link cob-back" onClick={onVolver}>‹ Volver a cobranza</button>
      <div className="rec-head">
        <div>
          <h1 className="cob-title">{f.cliente} {f.tramo && <span className={`rec-pill ${TRAMO[f.tramo].tono}`}>{f.dias} días · {TRAMO[f.tramo].nombre.toLowerCase()}</span>}</h1>
          <p className="rec-hint">{f.consecutivo} · CC {f.identificacion} · {f.empresa ?? 'Sin pagaduría'}</p>
        </div>
        <div className="rec-actions">
          <button type="button" className="rec-btn" onClick={() => void verCarta()}>Ver carta prejurídica</button>
          <button type="button" className="rec-btn" disabled={ocupado || !f.cuotas.length} onClick={() => void enviar('carta-prejuridica', 'Carta prejurídica')}>Enviar carta prejurídica</button>
          <button type="button" className="rec-btn" disabled={ocupado || !f.cuotas.length} onClick={() => void enviar('aviso-centrales', 'Aviso a centrales')}>Aviso previo a centrales</button>
          {f.juridico
            ? <button type="button" className="rec-btn" disabled={ocupado} onClick={() => { setAccion('salir'); setMotivo(''); }}>Sacar de jurídico</button>
            : <button type="button" className="rec-btn danger" disabled={ocupado} onClick={() => { setAccion('juridico'); setMotivo(''); }}>Pasar a jurídico</button>}
        </div>
      </div>
      {accion && (
        <div className="rec-confirm">
          <label className="rec-field"><span>{accion === 'salir' ? 'Por qué sale de cobro jurídico (por ejemplo, pagó o firmó un acuerdo)' : 'Por qué se remite a cobro jurídico'}</span>
            <textarea rows={2} value={motivo} onChange={(e) => setMotivo(e.target.value)} maxLength={1000} /></label>
          <div className="rec-actions">
            <button type="button" className="rec-btn link" onClick={() => setAccion(null)} disabled={ocupado}>Cancelar</button>
            <button type="button" className={`rec-btn ${accion === 'salir' ? 'primary' : 'danger'}`} disabled={ocupado || motivo.trim().length < 5} onClick={() => void juridico()}>{accion === 'salir' ? 'Sacar de jurídico' : 'Remitir a jurídico'}</button>
          </div>
        </div>
      )}
      {f.juridico && <p className="rec-callout bad">En cobro jurídico desde el {fechaHora(f.juridico.fecha)}{f.juridico.usuario ? `, por ${f.juridico.usuario}` : ''}: {f.juridico.motivo}. No recibe avisos automáticos.</p>}
      {f.reportableCentralesDesde && <p className="rec-callout warn">Aviso a centrales enviado. Si no paga, se puede reportar desde el {fecha(f.reportableCentralesDesde)} (20 días después del aviso, Ley 1266).</p>}
      <div className="rec-kpis">
        <div className="rec-kpi"><small className="rec-muted">Total vencido</small><strong className="cob-big cob-bad">{pesos(f.totalVencido)}</strong><small className="rec-muted">{f.cuotas.length} cuota(s), mora incluida</small></div>
        {f.gastosCobranza > 0 && <div className="rec-kpi"><small className="rec-muted">Con gastos de cobranza</small><strong className="cob-big">{pesos(f.totalConGastos)}</strong><small className="rec-muted">gastos {pesos(f.gastosCobranza)}</small></div>}
        <div className="rec-kpi"><small className="rec-muted">Saldo de capital</small><strong className="cob-big">{pesos(f.saldoCapital)}</strong><small className="rec-muted">quedan {f.cuotasPendientes}{f.plazo ? ` de ${f.plazo}` : ''} cuotas</small></div>
        <div className="rec-kpi"><small className="rec-muted">Causa</small><strong>{CAUSA[f.causa].nombre}</strong><small className="rec-muted">{f.detalleCausa ?? 'Sin archivo de nómina conciliado'}</small></div>
      </div>

      <div className="cob-cols">
        <div className="rec-stack">
          <section className="rec-panel flush">
            <div className="rec-panel-head"><h2>Cuotas vencidas</h2></div>
            {f.cuotas.length === 0 ? <p className="rec-empty">El crédito está al día.</p> : (
              <div className="rec-tscroll">
                <table className="rec-table">
                  <thead><tr><th>Cuota</th><th>Vencimiento</th><th className="num">Días</th><th className="num">Valor cuota</th><th className="num">Mora</th><th className="num">Abonado</th><th className="num">Pendiente</th></tr></thead>
                  <tbody>{f.cuotas.map((q) => (
                    <tr key={q.numero}><td>{q.numero}</td><td>{fecha(q.vencimiento)}</td><td className="num">{q.dias}</td><td className="num">{pesos(q.valorCuota)}</td><td className="num">{pesos(q.mora)}</td><td className="num">{pesos(q.pagado)}</td><td className="num"><strong>{pesos(q.pendiente)}</strong></td></tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </section>

          {f.promesas.length > 0 && (
            <section className="rec-panel flush">
              <div className="rec-panel-head"><h2>Promesas de pago</h2></div>
              <div className="rec-tscroll">
                <table className="rec-table">
                  <thead><tr><th>Fecha</th><th className="num">Prometido</th><th className="num">Pagado</th><th>Estado</th></tr></thead>
                  <tbody>{f.promesas.map((p) => (
                    <tr key={p.id}><td>{fecha(p.fecha)}</td><td className="num">{pesos(p.valor)}</td><td className="num">{pesos(p.pagado)}</td><td><span className={`rec-pill ${PROMESA[p.estado].tono}`}>{PROMESA[p.estado].nombre}</span></td></tr>
                  ))}</tbody>
                </table>
              </div>
            </section>
          )}

          <section className="rec-panel">
            <h2>Historial de gestiones</h2>
            {f.gestiones.length === 0 ? <p className="rec-hint">Todavía no hay gestiones registradas.</p> : (
              <ol className="cob-historial">
                {f.gestiones.map((g) => (
                  <li key={g.id}>
                    <small className="rec-muted">{fechaHora(g.fecha)}</small>
                    <div>
                      <strong>{CANAL[g.canal]} · {RESULTADO[g.resultado] ?? RESULTADO_SISTEMA[g.resultado]}</strong>
                      <p>{g.observacion}</p>
                      <small className="rec-muted">{g.gestor ?? 'Sin usuario'}{g.proximoContacto ? ` · próximo contacto ${fecha(g.proximoContacto)}` : ''}</small>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="rec-stack">
          <form className="rec-panel" onSubmit={(e) => void guardar(e)}>
            <h2>Registrar gestión</h2>
            <div className="cob-two">
              <label className="rec-field"><span>Canal</span>
                <select value={canal} onChange={(e) => setCanal(e.target.value)}>{Object.entries(CANAL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
              <label className="rec-field"><span>Resultado</span>
                <select value={resultado} onChange={(e) => setResultado(e.target.value)}>{Object.entries(RESULTADO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
              </label>
            </div>
            {esPromesa && (
              <fieldset className="cob-promesa">
                <legend>Promesa de pago</legend>
                <label className="rec-field"><span>Fecha</span><input type="date" required min={hoy()} value={promesaFecha} onChange={(e) => setPromesaFecha(e.target.value)} /></label>
                <label className="rec-field"><span>Valor</span><input type="number" required min={1} step={1} value={promesaValor} onChange={(e) => setPromesaValor(e.target.value)} placeholder={String(Math.round(f.cuotas[0]?.pendiente ?? 0))} /></label>
              </fieldset>
            )}
            <label className="rec-field"><span>Qué pasó</span><textarea rows={3} required minLength={5} maxLength={2000} value={observacion} onChange={(e) => setObservacion(e.target.value)} /></label>
            <label className="rec-field"><span>Próximo contacto {esPromesa && <small className="rec-muted">(si lo dejas vacío, el día de la promesa)</small>}</span><input type="date" min={hoy()} value={proximo} onChange={(e) => setProximo(e.target.value)} /></label>
            <button type="submit" className="rec-btn primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar gestión'}</button>
          </form>

          {f.avisos.length > 0 && (
            <section className="rec-panel">
              <h2>Avisos enviados</h2>
              <ol className="cob-historial">
                {f.avisos.map((a) => (
                  <li key={a.id}><small className="rec-muted">{fechaHora(a.fecha)}</small><div><strong>{NOMBRE_AVISO[a.codigo] ?? a.codigo}</strong><p className={a.enviado ? '' : 'cob-bad'}>{a.detalle}</p></div></li>
                ))}
              </ol>
            </section>
          )}

          <section className="rec-panel">
            <h2>Contacto</h2>
            <dl className="cob-dl">
              <dt>Celular</dt><dd>{f.contacto.telefono ? <>{f.contacto.telefono}{tel && <> · <a href={`https://wa.me/57${tel.slice(-10)}`} target="_blank" rel="noreferrer">WhatsApp</a></>}</> : '—'}</dd>
              <dt>Correo</dt><dd>{f.contacto.correo ? <a href={`mailto:${f.contacto.correo}`}>{f.contacto.correo}</a> : '—'}</dd>
              <dt>Pagaduría</dt><dd>{f.empresa ?? '—'}{f.correoEmpresa && <> · <a href={`mailto:${f.correoEmpresa}`}>{f.correoEmpresa}</a></>}</dd>
            </dl>
          </section>
        </div>
      </div>
    </div>
  );
};

const AgendaPromesas: React.FC<Props & { onAbrir: (id: number) => void }> = ({ token, notify, onAbrir }) => {
  const [data, setData] = useState<Agenda | null>(null);
  const [filtro, setFiltro] = useState<'hoy' | 'semana' | 'incumplidas'>('hoy');

  useEffect(() => {
    request<Agenda>('/api/v1/cobranza/promesas', {}, token).then(setData).catch((err) => notify(error(err, 'No se pudieron cargar las promesas'), 'error'));
  }, [token]); // notify is not stable in App

  if (!data) return <p className="rec-hint">Cargando promesas…</p>;
  const h = hoy(), semana = sumarDias(h, 7);
  const grupos = {
    hoy: data.promesas.filter((p) => p.fecha === h),
    semana: data.promesas.filter((p) => p.fecha > h && p.fecha <= semana),
    incumplidas: data.promesas.filter((p) => p.estado === 'INCUMPLIDA')
  };
  const filas = grupos[filtro];
  const { indicadores: i } = data;
  return (
    <>
      <div className="rec-kpis">
        <div className="rec-kpi"><small className="rec-muted">Promesas del mes</small><strong className="cob-big">{i.promesasMes}</strong></div>
        <div className="rec-kpi"><small className="rec-muted">Cumplidas (ya vencidas este mes)</small><strong className="cob-big cob-good">{i.cumplidasPct === null ? '—' : `${i.cumplidasPct} %`}</strong></div>
        <div className="rec-kpi"><small className="rec-muted">Recaudado este mes en créditos gestionados</small><strong className="cob-big">{pesos(i.recuperadoMes)}</strong></div>
      </div>
      <section className="rec-panel flush">
        <div className="rec-panel-head">
          <div className="rec-chips" role="tablist" aria-label="Filtrar promesas">
            <button type="button" role="tab" aria-selected={filtro === 'hoy'} className={`rec-btn ${filtro === 'hoy' ? 'primary' : ''}`} onClick={() => setFiltro('hoy')}>Vencen hoy · {grupos.hoy.length}</button>
            <button type="button" role="tab" aria-selected={filtro === 'semana'} className={`rec-btn ${filtro === 'semana' ? 'primary' : ''}`} onClick={() => setFiltro('semana')}>Próximos 7 días · {grupos.semana.length}</button>
            <button type="button" role="tab" aria-selected={filtro === 'incumplidas'} className={`rec-btn ${filtro === 'incumplidas' ? 'primary' : 'danger'}`} onClick={() => setFiltro('incumplidas')}>Incumplidas · {grupos.incumplidas.length}</button>
          </div>
        </div>
        {filas.length === 0 ? <p className="rec-empty">No hay promesas en este grupo.</p> : (
          <div className="rec-tscroll">
            <table className="rec-table">
              <thead><tr><th>Cliente / crédito</th><th>Fecha</th><th className="num">Prometido</th><th className="num">Pagado</th><th>Estado</th><th>Gestor</th></tr></thead>
              <tbody>{filas.map((p) => (
                <tr key={p.id}>
                  <td><button type="button" className="rec-btn link cob-link" onClick={() => onAbrir(p.creditoId)}>{p.cliente}</button><br /><small className="rec-muted">{p.consecutivo} · {CANAL[p.canal]}</small></td>
                  <td>{fecha(p.fecha)}</td><td className="num">{pesos(p.valor)}</td><td className="num">{p.pagado ? pesos(p.pagado) : '—'}</td>
                  <td><span className={`rec-pill ${PROMESA[p.estado].tono}`}>{PROMESA[p.estado].nombre}</span></td><td>{p.gestor ?? '—'}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <p className="rec-hint cob-foot">Una promesa se cumple con los pagos registrados desde que se hizo hasta su fecha; si vence sin pagos, queda incumplida.</p>
      </section>
    </>
  );
};

/** Today's notices: what the daily run sends with the rules that are on, and what the rules that are off would send. */
const AvisosHoy: React.FC<Props> = ({ token, notify }) => {
  const [lista, setLista] = useState<AvisoPendiente[] | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const cargar = () => request<AvisoPendiente[]>('/api/v1/cobranza/avisos/pendientes', {}, token).then(setLista).catch((err) => notify(error(err, 'No se pudieron cargar los avisos'), 'error'));
  useEffect(() => { void cargar(); }, [token]); // notify is not stable in App

  if (!lista) return null;
  const activos = lista.filter((a) => a.activo);
  const porCodigo = Object.keys(NOMBRE_AVISO).map((k) => ({ codigo: k, total: lista.filter((a) => a.codigo === k).length, activo: lista.find((a) => a.codigo === k)?.activo ?? false })).filter((x) => x.total);
  const ejecutar = async () => {
    setEnviando(true);
    try {
      const r = await request<{ enviados: number; sinCorreo: number; fallidos: number; pendientes: number }>('/api/v1/cobranza/avisos/ejecutar', { method: 'POST' }, token);
      notify(`Avisos enviados: ${r.enviados}. Sin correo: ${r.sinCorreo}. Fallidos: ${r.fallidos}.${r.pendientes ? ` Quedan ${r.pendientes} para la próxima ejecución.` : ''}`, r.fallidos ? 'warning' : 'success');
      await cargar();
    } catch (err) {
      notify(error(err, 'No se pudieron enviar los avisos'), 'error');
    } finally {
      setEnviando(false);
    }
  };
  return (
    <section className="rec-panel">
      <div className="rec-panel-head cob-flat">
        <h2>Avisos de hoy</h2>
        <div className="rec-actions">
          <button type="button" className="rec-btn link" onClick={() => setAbierto(!abierto)} aria-expanded={abierto}>{abierto ? 'Ocultar detalle' : 'Ver detalle'}</button>
          <button type="button" className="rec-btn primary" disabled={enviando || !activos.length} onClick={() => void ejecutar()}>{enviando ? 'Enviando…' : `Enviar avisos activos (${activos.length})`}</button>
        </div>
      </div>
      {porCodigo.length === 0 ? <p className="rec-hint">No hay avisos para hoy.</p> : (
        <div className="rec-chips">
          {porCodigo.map((x) => <span key={x.codigo} className={`rec-pill ${x.activo ? 'rec-info' : 'rec-neutral'}`}>{NOMBRE_AVISO[x.codigo]}: {x.total}{x.activo ? '' : ' · apagado'}</span>)}
        </div>
      )}
      <p className="rec-hint">Salen solos cada día a las 5:00 a. m. con el cálculo de mora. Los apagados se muestran para que veas qué saldría antes de activarlos en Reglas y avisos.</p>
      {abierto && lista.length > 0 && (
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>Cliente / crédito</th><th>Aviso</th><th>Estado</th></tr></thead>
            <tbody>{lista.map((a) => (
              <tr key={`${a.creditoId}-${a.codigo}-${a.referencia}`}><td>{a.cliente}<br /><small className="rec-muted">{a.consecutivo}</small></td><td>{a.nombre}</td>
                <td><span className={`rec-pill ${a.activo ? 'rec-info' : 'rec-neutral'}`}>{a.activo ? 'Sale hoy' : 'Apagado'}</span></td></tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </section>
  );
};

const ConfigCobranza: React.FC<Props> = ({ token, notify }) => {
  const [c, setC] = useState<Config | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    request<Config>('/api/v1/cobranza/config', {}, token).then(setC).catch((err) => notify(error(err, 'No se pudo cargar la configuración'), 'error'));
  }, [token]); // notify is not stable in App

  if (!c) return <p className="rec-hint">Cargando…</p>;
  const n = (v: string) => (v === '' ? 0 : Number(v));
  const aviso = (k: keyof Config['avisos'], cambio: Partial<AvisoRegla>) => setC({ ...c, avisos: { ...c.avisos, [k]: { ...c.avisos[k], ...cambio } } });
  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try {
      setC(await request<Config>('/api/v1/cobranza/config', { method: 'PUT', body: JSON.stringify(c) }, token));
      notify('Reglas de cobranza guardadas', 'success');
    } catch (err) {
      notify(error(err, 'No se pudieron guardar las reglas'), 'error');
    } finally {
      setGuardando(false);
    }
  };
  const fila = (k: keyof Config['avisos'], titulo: string, detalle: string, dias?: string) => (
    <li className="cob-regla">
      <label className="cob-check"><input type="checkbox" checked={c.avisos[k].activo} onChange={(e) => aviso(k, { activo: e.target.checked })} /><strong>{titulo}</strong></label>
      <span className="rec-hint">{detalle}</span>
      {dias && 'dias' in c.avisos[k] && (
        <label className="cob-dias-input">{dias}<input type="number" min={0} max={365} value={(c.avisos[k] as AvisoRegla).dias} onChange={(e) => aviso(k, { dias: n(e.target.value) })} /></label>
      )}
    </li>
  );
  return (
    <form className="rec-stack" onSubmit={(e) => void guardar(e)}>
      <section className="rec-panel">
        <h2>Etapas</h2>
        <div className="rec-form-grid">
          <label className="rec-field"><span>Prejurídico después de (días de mora)</span><input type="number" min={31} max={365} required value={c.diasPrejuridico} onChange={(e) => setC({ ...c, diasPrejuridico: n(e.target.value) })} /></label>
          <label className="rec-field"><span>Jurídico después de (días de mora)</span><input type="number" min={32} max={720} required value={c.diasJuridico} onChange={(e) => setC({ ...c, diasJuridico: n(e.target.value) })} /></label>
        </div>
        <p className="rec-hint">Hasta 30 días es cobranza preventiva y de ahí al prejurídico, administrativa. Un crédito remitido a jurídico desde su ficha queda en jurídico sin importar los días.</p>
      </section>
      <section className="rec-panel">
        <h2>Gastos de cobranza</h2>
        <label className="cob-check"><input type="checkbox" checked={c.gastos.activo} onChange={(e) => setC({ ...c, gastos: { ...c.gastos, activo: e.target.checked } })} />Cobrar gastos de cobranza</label>
        <div className="rec-form-grid">
          <label className="rec-field"><span>Porcentaje sobre el valor vencido (máximo 20 %)</span><input type="number" min={0} max={20} step={0.1} required value={c.gastos.porcentaje} onChange={(e) => setC({ ...c, gastos: { ...c.gastos, porcentaje: n(e.target.value) } })} /></label>
          <label className="rec-field"><span>Desde (días de mora)</span><input type="number" min={1} max={720} required value={c.gastos.desdeDias} onChange={(e) => setC({ ...c, gastos: { ...c.gastos, desdeDias: n(e.target.value) } })} /></label>
        </div>
        <p className="rec-hint">Se informan en la ficha, en los avisos y en la carta prejurídica. Deben estar pactados en el contrato o el pagaré y corresponder a una gestión real de cobro.</p>
      </section>
      <section className="rec-panel">
        <h2>Avisos automáticos por correo</h2>
        <ul className="cob-reglas">
          {fila('recordatorio', 'Recordatorio de cuota', 'Al cliente, antes de que venza la cuota.', 'Días antes')}
          {fila('moraCliente', 'Aviso de mora al cliente', 'Una vez por cada cuota vencida, con el valor para ponerse al día.', 'A los días de mora')}
          {fila('pagaduria', 'Aviso a la pagaduría', 'A la empresa, para que confirme el descuento o informe la novedad.', 'A los días de mora')}
          {fila('cartaPrejuridica', 'Carta prejurídica', `PDF por correo al cliente cuando pasa los ${c.diasPrejuridico} días de mora. Una sola vez.`)}
          {fila('avisoCentrales', 'Aviso previo a centrales de riesgo', 'Ley 1266: el reporte negativo solo se puede hacer 20 días después de este aviso. Una sola vez.', 'A los días de mora')}
        </ul>
        <p className="rec-hint">Los créditos en cobro jurídico no reciben avisos automáticos. WhatsApp se agrega cuando esté la cuenta de WhatsApp Business.</p>
      </section>
      <div className="rec-actions"><button type="submit" className="rec-btn primary" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar reglas'}</button></div>
    </form>
  );
};
