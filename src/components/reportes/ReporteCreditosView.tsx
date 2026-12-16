import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Banknote, Building2, ChevronLeft, ChevronRight, Download, FileText, HandCoins, Layers, Package, Search, SlidersHorizontal, Wallet } from 'lucide-react';
import { api, type AddressCatalogItem, type LineaNegocio, type ReporteCreditos, type ReporteCreditosFiltros, type ReporteCreditosGrupo } from '../../api';
import { SearchableDropdown, type DropdownOption } from '../creditos/SearchableDropdown';
import { DateRangePicker } from '../creditos/DateRangePicker';

type Props = { token: string; notify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void };

const ESTADOS = [['SOLICITADO', 'Solicitado'], ['EN_ESTUDIO', 'En estudio'], ['EN_PROCESO', 'En proceso'], ['EN_APROBACION', 'En aprobación'], ['DEVUELTO', 'Devuelto'],
  ['APROBADO', 'Aprobado'], ['DESEMBOLSADO', 'Desembolsado'], ['PAGADO', 'Pagado'], ['RECHAZADO', 'Rechazado'], ['ANULADO', 'Anulado']] as const;

const money = (value: number | null) => (value == null ? '—' : new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(value));
const date = (value: string | null) => (value ? new Date(`${value}T00:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
const opciones = (todos: string, items: { id: number; nombre: string }[]): DropdownOption[] =>
  [{ value: '', label: todos }, ...items.map((item) => ({ value: String(item.id), label: item.nombre }))];

function Desglose({ titulo, grupos }: { titulo: string; grupos: ReporteCreditosGrupo[] }) {
  return (
    <article className="reporte-desglose">
      <h3>{titulo}</h3>
      <table>
        <thead><tr><th>Nombre</th><th>Créditos</th><th>Solicitado</th><th>Desembolsado</th></tr></thead>
        <tbody>
          {grupos.map((g) => <tr key={g.nombre}><td>{g.nombre}</td><td>{g.cantidad}</td><td>{money(g.montoSolicitado)}</td><td>{money(g.desembolsado)}</td></tr>)}
          {!grupos.length && <tr><td colSpan={4}>Sin datos</td></tr>}
        </tbody>
      </table>
    </article>
  );
}

export function ReporteCreditosView({ token, notify }: Props) {
  const [filtros, setFiltros] = useState<ReporteCreditosFiltros>({});
  const [busqueda, setBusqueda] = useState('');
  const [reporte, setReporte] = useState<ReporteCreditos | null>(null);
  const [loading, setLoading] = useState(false);
  const [catalogos, setCatalogos] = useState<{ empresas: AddressCatalogItem[]; productos: AddressCatalogItem[]; lineas: LineaNegocio[] }>({ empresas: [], productos: [], lineas: [] });
  const [clientes, setClientes] = useState<DropdownOption[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const ultimaConsulta = useRef(0);

  useEffect(() => {
    Promise.all([api.listCreditosCatalogs(token), api.listLineasNegocio(token).catch(() => [])])
      .then(([c, lineas]) => setCatalogos({ empresas: c.empresas, productos: c.productos, lineas }))
      .catch((err: unknown) => notify(err instanceof Error ? err.message : 'No se pudieron cargar los filtros', 'error'));
  }, [token]);

  useEffect(() => {
    const id = window.setTimeout(() => setFiltros((f) => ({ ...f, q: busqueda.trim() || undefined })), 350);
    return () => window.clearTimeout(id);
  }, [busqueda]);

  useEffect(() => {
    const consulta = ++ultimaConsulta.current;
    setLoading(true);
    api.getReporteCreditos(token, filtros)
      .then((data) => {
        if (consulta !== ultimaConsulta.current) return;
        setReporte(data); setPage(1);
        // The unfiltered load lists every client the user can see; it feeds the client filter.
        if (!Object.values(filtros).some(Boolean)) {
          const unicos = new Map(data.creditos.map((c) => [c.identificacion, `${c.cliente} · ${c.identificacion}`]));
          setClientes([...unicos].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label)));
        }
      })
      .catch((err: unknown) => { if (consulta === ultimaConsulta.current) notify(err instanceof Error ? err.message : 'No se pudo cargar el reporte', 'error'); })
      .finally(() => { if (consulta === ultimaConsulta.current) setLoading(false); });
  }, [token, filtros]);

  const set = (campo: keyof ReporteCreditosFiltros, valor: string) => setFiltros((f) => ({ ...f, [campo]: valor || undefined }));
  const limpiar = () => { setBusqueda(''); setFiltros({}); };
  const seleccionados = filtros.clientes?.split(',') ?? [];
  const toggleCliente = (valor: string) => {
    const siguiente = !valor ? [] : seleccionados.includes(valor) ? seleccionados.filter((x) => x !== valor) : [...seleccionados, valor];
    set('clientes', siguiente.join(','));
  };
  const creditos = reporte?.creditos ?? [];
  const r = reporte?.resumen;
  const pages = Math.max(1, Math.ceil(creditos.length / pageSize));
  const currentPage = Math.min(page, pages);
  const rows = creditos.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const exportar = () => {
    const cell = (value: unknown) => `"${String(value ?? '').replace(/"/g, '""').replace(/^[=+@-]/, "'$&")}"`;
    const lines = [['Consecutivo', 'Estado', 'Fecha radicación', 'Identificación', 'Cliente', 'Correo', 'Teléfono', 'Pagaduría', 'Línea de crédito', 'Tipo de crédito', 'Línea de negocio',
      'Libranzera', 'Comercial', 'Monto solicitado', 'Monto aprobado', 'Valor crédito', 'Plazo', 'Tasa mensual %', 'Tipo tasa', 'Cuota', 'Desembolsado', 'Fecha desembolso',
      'Recaudado', 'Saldo por pagar', 'Saldo vencido', 'Cuotas pagadas', 'Cuotas totales', 'Días de mora'],
    ...creditos.map((c) => [c.consecutivo, c.estadoTexto, c.fechaRadicacion, c.identificacion, c.cliente, c.correo, c.telefono, c.pagaduria, c.lineaCredito, c.tipoCredito, c.lineaNegocio,
      c.libranzera, c.comercial, c.montoSolicitado, c.montoAprobado, c.valorCredito, c.plazo, c.tasa, c.tipoTasa, c.cuota, c.desembolsado, c.fechaDesembolso,
      c.recaudado, c.saldoPendiente, c.saldoVencido, c.cuotasPagadas, c.cuotasTotal, c.diasMora])];
    const url = URL.createObjectURL(new Blob(['﻿' + lines.map((line) => line.map(cell).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `reporte-creditos-${new Date().toISOString().slice(0, 10)}.csv`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const metrics = [
    { label: 'Créditos', value: r?.cantidad ?? 0, note: 'Según los filtros', icon: FileText, tone: 'blue' },
    { label: 'Monto solicitado', value: money(r?.montoSolicitado ?? 0), note: 'Total pedido por los clientes', icon: Wallet, tone: 'green' },
    { label: 'Desembolsado', value: money(r?.desembolsado ?? 0), note: 'Giros ejecutados', icon: Banknote, tone: 'blue' },
    { label: 'Recaudado', value: money(r?.recaudado ?? 0), note: 'Pagos aplicados', icon: HandCoins, tone: 'green' },
    { label: 'Saldo por pagar', value: money(r?.saldoPendiente ?? 0), note: 'Capital, intereses y cargos', icon: Layers, tone: 'blue' },
    { label: 'En mora', value: r?.enMora ?? 0, note: `${money(r?.saldoVencido ?? 0)} vencido`, icon: AlertTriangle, tone: 'red' }
  ];

  return (
    <div className="credit-requests-view">
      <header className="requests-heading">
        <div><h1>Reporte de créditos</h1><p>Consulta los créditos por estado, pagaduría y línea, con sus montos, desembolsos, recaudo y mora.</p></div>
        <div className="requests-actions"><button className="requests-button secondary" type="button" onClick={exportar} disabled={!creditos.length}><Download size={16} />Exportar CSV</button></div>
      </header>
      <div className="requests-metrics">
        {metrics.map(({ label, value, note, icon: Icon, tone }) => <article className="requests-metric" key={label}><span className={`requests-metric-icon ${tone}`}><Icon size={22} /></span><div><span>{label}</span><strong title={String(value)}>{value}</strong><small>{note}</small></div></article>)}
      </div>
      <section className="requests-filters" aria-label="Filtros del reporte">
        <div className="requests-filter-grid">
          <label className="requests-search"><Search size={17} /><input aria-label="Buscar créditos" placeholder="Buscar por cliente, documento o consecutivo…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
          <SearchableDropdown label="Cliente" multiple values={seleccionados} placeholder="Todos" options={[{ value: '', label: 'Todos (quitar selección)' }, ...clientes]} searchPlaceholder="Buscar por nombre o cédula…" onChange={toggleCliente} />
          <SearchableDropdown label="Estado" value={filtros.estado ?? ''} options={[{ value: '', label: 'Todos' }, ...ESTADOS.map(([value, label]) => ({ value, label }))]} onChange={(v) => set('estado', v)} />
          <SearchableDropdown label="Pagaduría" value={filtros.idEmpresa ?? ''} options={opciones('Todas', catalogos.empresas)} searchPlaceholder="Buscar pagaduría…" onChange={(v) => set('idEmpresa', v)} />
          <SearchableDropdown label="Línea de crédito" value={filtros.idProducto ?? ''} options={opciones('Todas', catalogos.productos)} searchPlaceholder="Buscar línea…" onChange={(v) => set('idProducto', v)} />
          {catalogos.lineas.length > 1 && <SearchableDropdown label="Línea de negocio" value={filtros.idLineaNegocio ?? ''} options={opciones('Todas', catalogos.lineas)} onChange={(v) => set('idLineaNegocio', v)} />}
          <DateRangePicker fromLabel="Radicado desde" from={filtros.fechaInicio ?? ''} to={filtros.fechaFin ?? ''} onChange={(start, end) => setFiltros((f) => ({ ...f, fechaInicio: start || undefined, fechaFin: end || undefined }))} />
          <button className="requests-button secondary" type="button" onClick={limpiar}><SlidersHorizontal size={15} />Limpiar</button>
        </div>
      </section>
      {r && (
        <section className="reporte-desgloses" aria-label="Resumen por grupo">
          <Desglose titulo="Por estado" grupos={r.porEstado} />
          <Desglose titulo="Por pagaduría" grupos={r.porPagaduria} />
          <Desglose titulo="Por línea de crédito" grupos={r.porLineaCredito} />
          {r.porLineaNegocio.length > 1 && <Desglose titulo="Por línea de negocio" grupos={r.porLineaNegocio} />}
        </section>
      )}
      <section className="requests-list" aria-busy={loading}>
        <div className="requests-list-heading"><div><h2>Detalle de créditos <span>({creditos.length})</span></h2><p>{loading ? 'Actualizando…' : 'Un registro por crédito. Exporta a CSV para ver todas las columnas.'}</p></div></div>
        <div className="requests-table-scroll"><table><thead><tr><th>#</th><th>Cliente</th><th>Estado</th><th>Pagaduría</th><th>Línea de crédito</th><th>Solicitado</th><th>Aprobado</th><th>Desembolsado</th><th>Plazo / cuota</th><th>Saldo por pagar</th><th>Mora</th><th>Radicado</th></tr></thead><tbody>
          {rows.map((c) => <tr key={c.id}>
            <td><strong>#{c.consecutivo}</strong></td>
            <td><strong>{c.cliente}</strong><small>{c.identificacion}</small></td>
            <td><span className={`requests-state ${c.estadoGrupo.toLowerCase()}`}><i />{c.estadoTexto}</span></td>
            <td><Building2 size={13} aria-hidden="true" /> {c.pagaduria ?? 'Sin pagaduría'}</td>
            <td><Package size={13} aria-hidden="true" /> {c.lineaCredito}{c.lineaNegocio && <small>{c.lineaNegocio}</small>}</td>
            <td className="requests-amount">{money(c.montoSolicitado)}</td>
            <td className="requests-amount">{money(c.montoAprobado)}</td>
            <td className="requests-amount">{c.desembolsado ? money(c.desembolsado) : '—'}{c.fechaDesembolso && <small>{date(c.fechaDesembolso)}</small>}</td>
            <td>{c.plazo} meses<small>{money(c.cuota)}</small></td>
            <td className="requests-amount">{c.cuotasTotal ? money(c.saldoPendiente) : '—'}{c.cuotasTotal > 0 && <small>{c.cuotasPagadas}/{c.cuotasTotal} cuotas</small>}</td>
            <td>{c.diasMora > 0 ? <span className="requests-state rechazada"><i />{c.diasMora} días</span> : '—'}</td>
            <td>{date(c.fechaRadicacion)}</td>
          </tr>)}
          {!rows.length && <tr><td colSpan={12} className="requests-empty"><FileText size={30} /><strong>{loading ? 'Cargando reporte…' : 'No hay créditos con estos filtros'}</strong>{!loading && <button className="requests-button secondary" type="button" onClick={limpiar}>Limpiar filtros</button>}</td></tr>}
        </tbody></table></div>
        <footer className="requests-pagination"><span>Mostrando {creditos.length ? (currentPage - 1) * pageSize + 1 : 0} a {Math.min(currentPage * pageSize, creditos.length)} de {creditos.length} créditos</span><div><label>Filas por página <select aria-label="Filas por página" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}><option>20</option><option>50</option><option>100</option></select></label><button type="button" aria-label="Página anterior" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={16} /></button><span className="requests-page">{currentPage} / {pages}</span><button type="button" aria-label="Página siguiente" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={16} /></button></div></footer>
      </section>
    </div>
  );
}
