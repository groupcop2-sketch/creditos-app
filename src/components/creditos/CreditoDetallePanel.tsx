import React, { useEffect, useRef, useState } from 'react';
import { Award, Eye, FileSpreadsheet, Loader2, Paperclip, Printer, X } from 'lucide-react';
import { api, type CertificadosCredito, type CreditoCuotaRow, type CreditoExpediente, type TipoCertificado } from '../../api';
import { useBranding } from '../../branding';
import { openDocument } from '../DocumentViewer';
import { conceptosFinanciados, movimientosCredito, valorCreditoDe, type MovimientoCredito } from './detalleCredito';

type Money = (val?: number | null) => string;
type Props = { token: string; expediente: CreditoExpediente; formatMoney: Money };

const TIPO_DOC = { CE: 'Comprobante de egreso', AE: 'Anulación de egreso', RC: 'Recibo de caja' } as const;
const fecha = (iso?: string | null) => (iso ? iso.slice(0, 10).split('-').reverse().join('-') : '—');
const meses = (n: number) => `${n} ${n === 1 ? 'mes' : 'meses'}`;
const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Bogota' }).format(new Date());

/** Prints a rendered node with the app's own styles (the browser dialog also saves it as PDF). */
function imprimir(node: HTMLElement | null, titulo: string) {
  const w = node && window.open('', '_blank');
  if (!w) { window.alert('El navegador bloqueó la ventana de impresión. Permite las ventanas emergentes para este sitio.'); return; }
  const estilos = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'), (el) => el.outerHTML).join('');
  w.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8">${estilos}</head><body class="credito-impresion">${node.innerHTML}</body></html>`);
  w.document.title = titulo;
  w.addEventListener('load', () => w.print());
  w.document.close();
}

function descargarCsv(nombre: string, filas: Array<Array<string | number>>) {
  // Text starting with = + - @ would run as a formula in Excel; numbers stay numbers.
  const celda = (v: string | number) => (typeof v === 'number' ? String(Math.round(v)) : `"${v.replace(/"/g, '""').replace(/^[=+@-]/, "'$&")}"`);
  const url = URL.createObjectURL(new Blob(['﻿' + filas.map((f) => f.map(celda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url; link.download = nombre; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const Ficha: React.FC<{ titulo: string; filas: Array<[string, React.ReactNode]>; total: [string, React.ReactNode] }> = ({ titulo, filas, total }) => (
  <section className="credito-ficha">
    <h3>{titulo}</h3>
    <dl>
      {filas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
      <div className="total"><dt>{total[0]}</dt><dd>{total[1]}</dd></div>
    </dl>
  </section>
);

/** Credit statement: conditions, real movements with their vouchers, and the projected schedule. */
export const CreditoDetallePanel: React.FC<Props> = ({ token, expediente, formatMoney }) => {
  const { credito, liquidacionDefinitiva: liq, cuotas } = expediente;
  const [tab, setTab] = useState<'real' | 'proyectado'>('real');
  const [abierto, setAbierto] = useState<MovimientoCredito | null>(null);
  const [certificados, setCertificados] = useState(false);
  const hoja = useRef<HTMLDivElement>(null);
  const { nombreComercial } = useBranding();

  const movimientos = movimientosCredito(expediente);
  const conceptos = conceptosFinanciados(liq);
  // Requests have no settlement yet, only the estimated credit value.
  const cargosEstimados = liq ? 0 : valorCreditoDe(expediente) - credito.montoSolicitado;
  const vigente = expediente.desembolsos.find((d) => d.estadoDesembolso !== 'ANULADO');
  const pendientes = cuotas.filter((c) => c.estado !== 'PAGADA');
  const vencidas = pendientes.filter((c) => c.fechaVencimiento.slice(0, 10) < hoy());
  const suma = (campo: 'saldoCuota' | 'valorMora' | 'valorCuota') => cuotas.reduce((s, c) => s + c[campo], 0);
  const plazo = cuotas.length || liq?.plazo || credito.plazo;
  const saldoFavor = expediente.pagos.reduce((s, p) => s + (p.estadoPago === 'REVERSADO' ? 0 : p.saldoFavor), 0);

  const exportar = () => {
    const filas: Array<Array<string | number>> = tab === 'real'
      ? [['#', 'Tipo', 'N° documento', 'Fecha', 'Saldo inicial', 'Capital', 'Interés corriente', 'Interés de mora', 'Otros cargos', 'Saldo final', 'Total', 'Estado'],
        ...movimientos.map((m, i) => [i, m.tipo, m.documento, fecha(m.fecha), m.saldoInicial, m.capital, m.interes, m.mora, m.cargos, m.saldoFinal, m.total, m.reversado ? 'Reversado' : 'Aplicado'])]
      : [['Cuota', 'Vencimiento', 'Saldo inicial', 'Capital', 'Interés', 'Otros cargos', 'Valor cuota', 'Mora', 'Pagado', 'Por pagar', 'Saldo final', 'Estado'],
        ...cuotas.map((c) => [c.numero, fecha(c.fechaVencimiento), c.saldoInicial, c.capital, c.interes, c.cargos, c.valorCuota, c.valorMora, c.valorPagado, c.saldoCuota, c.saldoFinal, c.estado.replace(/_/g, ' ')])];
    descargarCsv(`${credito.consecutivo}-${tab}.csv`, filas);
  };

  return (
    <div className="credito-detalle">
      <div className="credito-detalle-barra">
        <div className="credito-vistas" role="group" aria-label="Plan de amortización">
          <button type="button" aria-pressed={tab === 'real'} onClick={() => setTab('real')}>Real</button>
          <button type="button" aria-pressed={tab === 'proyectado'} onClick={() => setTab('proyectado')}>Proyectado</button>
        </div>
        <div className="credito-detalle-acciones">
          <button type="button" className="stage-btn-outline" onClick={() => setCertificados(true)}><Award size={15} aria-hidden="true" /> Generar certificado</button>
          <button type="button" className="stage-btn-outline" onClick={() => imprimir(hoja.current, `${credito.consecutivo} - ${tab}`)}><Printer size={15} aria-hidden="true" /> Imprimir / PDF</button>
          <button type="button" className="stage-btn-outline" onClick={exportar}><FileSpreadsheet size={15} aria-hidden="true" /> Excel</button>
        </div>
      </div>

      <div ref={hoja}>
        <header className="credito-solo-impresion">
          <strong>{nombreComercial}</strong>
          <span>Estado del crédito {credito.consecutivo} · {credito.nombreCliente} · {credito.identificacionCliente} · {fecha(hoy())}</span>
        </header>
        <div className="credito-fichas">
          <Ficha
            titulo="Crédito"
            filas={[
              ['N° del crédito', credito.consecutivo],
              ['Estado', (credito.estadoSolicitud ?? credito.estado ?? '—').replace(/_/g, ' ')],
              ['Fecha de solicitud', fecha(credito.fechaRadicacion)],
              ...(vigente ? [['Fecha de desembolso', fecha(vigente.fechaDesembolso)] as [string, string]] : []),
              ['Línea', credito.producto],
              ['Pagaduría', credito.empresa ?? '—'],
              ['Valor de desembolso', formatMoney(liq?.valorDesembolso ?? credito.montoSolicitado)],
              ...conceptos.map((c): [string, string] => [c.nombre, formatMoney(c.valor)]),
              ...(cargosEstimados > 0 ? [['Cargos financiados', formatMoney(cargosEstimados)] as [string, string]] : [])
            ]}
            total={['Valor del crédito', formatMoney(valorCreditoDe(expediente))]}
          />
          <Ficha
            titulo="Cuota"
            filas={[
              ['Plazo', meses(plazo)],
              ['Interés corriente mensual', `${(liq?.tasaMensual ?? credito.tasa ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 5 })}%`],
              ['Primera cuota', fecha(cuotas[0]?.fechaVencimiento)],
              ['Próximo pago', fecha(pendientes[0]?.fechaVencimiento)],
              ['Cuotas pagadas', `${cuotas.length - pendientes.length} de ${plazo}`],
              ['Cuotas vencidas', vencidas.length ? <span className="credito-alerta">{vencidas.length}</span> : 0],
              ['Valor de la cuota', formatMoney(liq?.cuota ?? credito.cuotaEstimada)],
              ['Valor futuro', formatMoney(cuotas.length ? suma('valorCuota') : liq?.totalPagar)],
              ['Mora calculada', formatMoney(suma('valorMora'))],
              ...(saldoFavor ? [['Saldo a favor', formatMoney(saldoFavor)] as [string, string]] : []),
              ['Fecha de finalización', fecha(cuotas.at(-1)?.fechaVencimiento)]
            ]}
            total={['Total por pagar', cuotas.length ? formatMoney(suma('saldoCuota')) : '—']}
          />
        </div>

        <h3 className="credito-detalle-titulo">{tab === 'real' ? 'Movimientos del crédito' : 'Plan de amortización proyectado'}</h3>
        <div className="credito-tabla-wrap" tabIndex={0} role="region" aria-label={tab === 'real' ? 'Movimientos del crédito' : 'Plan de amortización'}>
          {tab === 'real'
            ? <TablaMovimientos movimientos={movimientos} formatMoney={formatMoney} onAbrir={setAbierto} />
            : <TablaCuotas cuotas={cuotas} formatMoney={formatMoney} />}
        </div>
      </div>

      {certificados && <CertificadosDialog token={token} creditoId={credito.id} consecutivo={credito.consecutivo} onClose={() => setCertificados(false)} />}
      {abierto && <ComprobanteDialog token={token} expediente={expediente} movimiento={abierto} formatMoney={formatMoney} onClose={() => setAbierto(null)} />}
    </div>
  );
};

const TablaMovimientos: React.FC<{ movimientos: MovimientoCredito[]; formatMoney: Money; onAbrir: (m: MovimientoCredito) => void }> = ({ movimientos, formatMoney, onAbrir }) => {
  if (!movimientos.length) return <p className="credito-tabla-vacia">Este crédito aún no tiene egresos ni pagos. Los movimientos aparecen aquí cuando se desembolsa.</p>;
  return (
    <table className="credito-tabla">
      <thead>
        <tr><th>#</th><th>Tipo</th><th>N° documento</th><th>Fecha</th><th className="num">Saldo inicial</th><th className="num">Capital</th><th className="num">Interés corriente</th><th className="num">Interés de mora</th><th className="num">Otros cargos</th><th className="num">Saldo final</th><th className="num">Total</th><th className="no-print"><span className="sr-only">Ver</span></th></tr>
      </thead>
      <tbody>
        {movimientos.map((m, i) => (
          <tr key={m.key} className={m.reversado ? 'reversado' : undefined}>
            <td>{i || '-'}</td>
            <td><abbr title={TIPO_DOC[m.tipo]}>{m.tipo}</abbr></td>
            <td><button type="button" className="credito-doc-link" onClick={() => onAbrir(m)}>{m.documento}</button>{m.reversado && <small> Reversado</small>}</td>
            <td>{fecha(m.fecha)}</td>
            {[m.saldoInicial, m.capital, m.interes, m.mora, m.cargos, m.saldoFinal, m.total].map((v, j) => <td key={j} className="num">{formatMoney(v)}</td>)}
            <td className="no-print"><button type="button" className="credito-ver" aria-label={`Ver ${TIPO_DOC[m.tipo].toLowerCase()} ${m.documento}`} title="Ver detalle" onClick={() => onAbrir(m)}><Eye size={17} aria-hidden="true" /></button></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const TablaCuotas: React.FC<{ cuotas: CreditoCuotaRow[]; formatMoney: Money }> = ({ cuotas, formatMoney }) => {
  if (!cuotas.length) return <p className="credito-tabla-vacia">El plan de cuotas se genera al registrar el desembolso.</p>;
  return (
    <table className="credito-tabla">
      <thead>
        <tr><th>Cuota</th><th>Vencimiento</th><th className="num">Saldo inicial</th><th className="num">Capital</th><th className="num">Interés</th><th className="num">Otros cargos</th><th className="num">Valor cuota</th><th className="num">Mora</th><th className="num">Pagado</th><th className="num">Por pagar</th><th className="num">Saldo final</th><th>Estado</th></tr>
      </thead>
      <tbody>
        {cuotas.map((c) => (
          <tr key={c.id}>
            <td>{c.numero}</td>
            <td>{fecha(c.fechaVencimiento)}</td>
            {[c.saldoInicial, c.capital, c.interes, c.cargos, c.valorCuota, c.valorMora, c.valorPagado, c.saldoCuota, c.saldoFinal].map((v, j) => <td key={j} className="num">{formatMoney(v)}</td>)}
            <td><span className={`credito-cuota-estado ${c.estado.toLowerCase()}`}>{c.estado.replace(/_/g, ' ').toLowerCase()}</span></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};

const ComprobanteDialog: React.FC<{ token: string; expediente: CreditoExpediente; movimiento: MovimientoCredito; formatMoney: Money; onClose: () => void }> = ({ token, expediente, movimiento: m, formatMoney, onClose }) => {
  const dialogo = useRef<HTMLDialogElement>(null);
  const hoja = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const { nombreComercial } = useBranding();
  useEffect(() => { dialogo.current?.showModal(); }, []);

  const verSoporte = async () => {
    if (!m.pago) return;
    try {
      const blob = await api.getCreditoPagoSoporte(token, m.pago.id);
      onClose(); // a modal dialog sits above the document viewer
      openDocument(blob, m.pago.soporteNombre ?? `soporte-${m.documento}`);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo abrir el soporte'); }
  };

  return (
    <dialog ref={dialogo} className="credito-comprobante" aria-labelledby="comprobante-titulo" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="credito-comprobante-caja">
        <div ref={hoja}>
          <header className="credito-comprobante-encabezado">
            <div><strong>{nombreComercial}</strong><span>Crédito {expediente.credito.consecutivo}</span></div>
            <div><span>{TIPO_DOC[m.tipo]}</span><h2 id="comprobante-titulo">{m.documento}</h2></div>
          </header>
          {m.desembolso && <Egreso expediente={expediente} m={m} formatMoney={formatMoney} />}
          {m.pago && <Recibo expediente={expediente} m={m} formatMoney={formatMoney} />}
        </div>
        {error && <p className="credito-comprobante-error" role="alert">{error}</p>}
        <footer>
          {Boolean(m.pago?.soportes) && <button type="button" className="stage-btn-outline" onClick={verSoporte}><Paperclip size={15} aria-hidden="true" /> Ver soporte</button>}
          <button type="button" className="stage-btn-outline" onClick={() => imprimir(hoja.current, m.documento)}><Printer size={15} aria-hidden="true" /> Imprimir / PDF</button>
          <button type="button" className="stage-btn-primary" onClick={onClose}><X size={15} aria-hidden="true" /> Cerrar</button>
        </footer>
      </div>
    </dialog>
  );
};

/** Lists the certificate types; the API decides which apply, explains why not, and builds the PDF. */
const CertificadosDialog: React.FC<{ token: string; creditoId: number; consecutivo: string; onClose: () => void }> = ({ token, creditoId, consecutivo, onClose }) => {
  const dialogo = useRef<HTMLDialogElement>(null);
  const [opciones, setOpciones] = useState<CertificadosCredito | null>(null);
  const [generando, setGenerando] = useState<TipoCertificado | null>(null);
  const [error, setError] = useState('');
  useEffect(() => { dialogo.current?.showModal(); }, []);
  useEffect(() => {
    api.certificadosCredito(token, creditoId).then(setOpciones).catch((e) => setError(e instanceof Error ? e.message : 'No se pudieron consultar los certificados'));
  }, [token, creditoId]);

  const generar = async (tipo: TipoCertificado, nombreArchivo: string) => {
    setGenerando(tipo); setError('');
    try {
      const blob = await api.generarCertificado(token, creditoId, tipo);
      onClose(); // a modal dialog sits above the document viewer
      openDocument(blob, nombreArchivo);
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo generar el certificado'); }
    finally { setGenerando(null); }
  };

  return (
    <dialog ref={dialogo} className="credito-comprobante credito-certificados" aria-labelledby="certificados-titulo" aria-busy={!opciones && !error} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget && !generando) onClose(); }}>
      <div className="credito-comprobante-caja">
        <header className="credito-comprobante-encabezado">
          <div><h2 id="certificados-titulo">Generar certificado</h2><span>Crédito {consecutivo}{opciones ? ` · corte al ${fecha(opciones.fechaCorte)}` : ''}</span></div>
        </header>
        {!opciones && !error && <p className="credito-certificados-cargando" role="status"><Loader2 size={16} className="spin" aria-hidden="true" /> Revisando el estado del crédito…</p>}
        {opciones && (
          <ul className="credito-certificados-lista">
            {opciones.tipos.map((t) => (
              <li key={t.tipo}>
                <div>
                  <strong>{t.titulo}</strong>
                  <span>{t.descripcion}</span>
                  {!t.disponible && t.motivo && <span className="credito-certificados-motivo">No disponible: {t.motivo}</span>}
                </div>
                <button type="button" className="stage-btn-primary" disabled={!t.disponible || generando !== null} aria-label={`Generar ${t.titulo.toLowerCase()}`} onClick={() => generar(t.tipo, t.nombreArchivo)}>
                  {generando === t.tipo ? <><Loader2 size={15} className="spin" aria-hidden="true" /> Generando…</> : 'Generar PDF'}
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && <p className="credito-comprobante-error" role="alert">{error}</p>}
        <footer>
          <button type="button" className="stage-btn-outline" disabled={generando !== null} onClick={onClose}><X size={15} aria-hidden="true" /> Cerrar</button>
        </footer>
      </div>
    </dialog>
  );
};

const Datos: React.FC<{ filas: Array<[string, React.ReactNode]> }> = ({ filas }) => (
  <dl className="credito-comprobante-datos">{filas.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || '—'}</dd></div>)}</dl>
);

const Egreso: React.FC<{ expediente: CreditoExpediente; m: MovimientoCredito; formatMoney: Money }> = ({ expediente, m, formatMoney }) => {
  const { credito, liquidacionDefinitiva: liq } = expediente;
  const d = m.desembolso!;
  const valor = Math.abs(m.capital);
  // Migrated vouchers are stored under whoever ran the migration, not who prepared them.
  const elaboro = d.numeroOrden?.startsWith('MIG-') ? null : d.usuario;
  return (
    <>
      {m.tipo === 'AE' && <p className="credito-comprobante-aviso">Este egreso fue anulado el {fecha(m.fecha)}.</p>}
      <Datos filas={[
        ['Beneficiario', credito.nombreCliente],
        ['Documento', credito.identificacionCliente],
        ['Fecha', fecha(d.fechaDesembolso)],
        ['Cuenta destino', [d.bancoDestino, d.tipoCuenta, d.numeroCuenta].filter(Boolean).join(' ')],
        ['Medio de pago', d.medioPago],
        ['Pagaduría', credito.empresa],
        ['Comercial', credito.comercial],
        ['Línea', credito.producto],
        ['Tasa mensual', `${(liq?.tasaMensual ?? credito.tasa ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 5 })}%`],
        ['Plazo', meses(liq?.plazo ?? credito.plazo)],
        ['Valor cuota', formatMoney(liq?.cuota ?? credito.cuotaEstimada)],
        ['Girado al cliente', formatMoney(d.valorDesembolso)]
      ]} />
      <div className="credito-tabla-wrap">
        <table className="credito-tabla">
          <thead><tr><th>Cuenta</th><th>Descripción</th><th className="num">Débito</th><th className="num">Crédito</th></tr></thead>
          <tbody>
            <tr><td>1305</td><td>{credito.producto} - {credito.nombreCliente}</td><td className="num">{formatMoney(valor)}</td><td /></tr>
            <tr><td>—</td><td>Valor desembolso cliente</td><td /><td className="num">{formatMoney(liq?.valorDesembolso ?? d.valorDesembolso)}</td></tr>
            {conceptosFinanciados(liq).map((c, i) => <tr key={i}><td>{c.cuenta ?? '—'}</td><td>{c.nombre}</td><td /><td className="num">{formatMoney(c.valor)}</td></tr>)}
          </tbody>
          <tfoot><tr><td colSpan={2}>Total comprobante</td><td className="num">{formatMoney(valor)}</td><td className="num">{formatMoney(valor)}</td></tr></tfoot>
        </table>
      </div>
      {d.observacion && <p className="credito-comprobante-nota"><strong>Observación:</strong> {d.observacion}</p>}
      <div className="credito-firmas credito-solo-impresion"><span>Elaborado por{elaboro ? `: ${elaboro}` : ''}</span><span>Revisó</span><span>Aprobó</span></div>
    </>
  );
};

const Recibo: React.FC<{ expediente: CreditoExpediente; m: MovimientoCredito; formatMoney: Money }> = ({ expediente, m, formatMoney }) => {
  const p = m.pago!;
  const columnas = (['capital', 'interes', 'mora', 'cargos'] as const);
  return (
    <>
      {m.reversado && <p className="credito-comprobante-aviso">Este pago fue reversado: no descuenta del saldo.</p>}
      <Datos filas={[
        ['Cliente', expediente.credito.nombreCliente],
        ['Documento', expediente.credito.identificacionCliente],
        ['Fecha del pago', fecha(p.fechaPago)],
        ['Medio de pago', p.medioPago],
        ['Tipo de recaudo', p.tipoRecaudo.toLowerCase()],
        ['Valor recibido', <strong key="v">{formatMoney(p.valorPago)}</strong>]
      ]} />
      <div className="credito-tabla-wrap">
        <table className="credito-tabla">
          <thead><tr><th>Aplicado a</th><th className="num">Capital</th><th className="num">Interés corriente</th><th className="num">Mora</th><th className="num">Otros cargos</th><th className="num">Total aplicado</th></tr></thead>
          <tbody>
            {p.aplicaciones.map((a, i) => <tr key={i}><td>Cuota {a.cuota}</td>{columnas.map((c) => <td key={c} className="num">{formatMoney(a[c])}</td>)}<td className="num">{formatMoney(a.total)}</td></tr>)}
            {p.saldoFavor > 0 && <tr><td colSpan={5}>Saldo a favor del cliente</td><td className="num">{formatMoney(p.saldoFavor)}</td></tr>}
          </tbody>
          <tfoot><tr><td>Total</td><td className="num">{formatMoney(m.capital)}</td><td className="num">{formatMoney(m.interes)}</td><td className="num">{formatMoney(m.mora)}</td><td className="num">{formatMoney(m.cargos)}</td><td className="num">{formatMoney(p.aplicaciones.reduce((s, a) => s + a.total, 0) + p.saldoFavor)}</td></tr></tfoot>
        </table>
      </div>
      {p.observacion && <p className="credito-comprobante-nota"><strong>Observación:</strong> {p.observacion}</p>}
    </>
  );
};
