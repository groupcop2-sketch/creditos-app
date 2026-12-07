import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { api, type FiltroParametros, type MensajeParametro, type PanelParametros, type VigenciaParametro, type VigenciaParametroInput } from '../../api';
import { CatalogFormDrawer } from '../creditos/CatalogFormDrawer';

type Props = { token: string; notify: (text: string, tone?: 'info' | 'success' | 'warning' | 'error') => void };
type Form = Omit<VigenciaParametroInput, 'valor' | 'vigenciaHasta'> & { valor: string; vigenciaHasta: string };
type Drawer = { id?: number; codigoFijo: boolean; titulo: string; form: Form };

const FILTROS: { key: FiltroParametros; label: string }[] = [
  { key: 'todos', label: 'Todos' }, { key: 'por_vencer', label: 'Por vencer' }, { key: 'conflictos', label: 'Con conflictos' }
];
const hoyLocal = () => new Date().toLocaleDateString('en-CA');
const aInput = (f: Form): VigenciaParametroInput => ({ ...f, valor: Number(f.valor), vigenciaHasta: f.vigenciaHasta || null });
const Etiqueta = ({ tono, texto }: { tono: string; texto: string }) => <span className={`param-chip ${tono}`}>{texto}</span>;
const Mensajes = ({ items }: { items: MensajeParametro[] }) => <ul className="param-mensajes">{items.map((m) => <li key={m.texto} className={m.tono}>{m.texto}</li>)}</ul>;

export function ParametrosFinancierosView({ token, notify }: Props) {
  const [filtro, setFiltro] = useState<FiltroParametros>('todos');
  const [search, setSearch] = useState('');
  const [panel, setPanel] = useState<PanelParametros | null>(null);
  const [error, setError] = useState('');
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const [preview, setPreview] = useState<{ errores: string[]; mensajes: MensajeParametro[] } | null>(null);
  const [mensaje, setMensaje] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmacion, setConfirmacion] = useState<VigenciaParametro | null>(null);
  // One flat list, no grouping by parameter: by code, newest period first.
  const filas = (panel?.grupos.flatMap((g) => g.vigencias) ?? [])
    .sort((a, b) => a.codigo.localeCompare(b.codigo) || b.vigenciaDesde.localeCompare(a.vigenciaDesde));

  const cargar = useCallback(async () => {
    try { setPanel(await api.panelParametros(token, filtro, search)); setError(''); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar los parámetros'); }
  }, [token, filtro, search]);

  useEffect(() => { const t = setTimeout(cargar, search ? 300 : 0); return () => clearTimeout(t); }, [cargar, search]);

  // The API says what saving will do (closing periods, clashes); re-ask as the form changes.
  useEffect(() => {
    if (!drawer) return;
    const f = drawer.form;
    if (!f.codigo || !f.nombre || f.valor === '' || !f.vigenciaDesde) { setPreview(null); return; }
    const t = setTimeout(() => {
      api.vistaPreviaParametro(token, { ...aInput(f), id: drawer.id }).then(setPreview).catch(() => setPreview(null));
    }, 350);
    return () => clearTimeout(t);
  }, [drawer, token]);

  const abrir = (d: Drawer) => { setMensaje(''); setPreview(null); setDrawer(d); };
  const nuevoParametro = () => abrir({ codigoFijo: false, titulo: 'Parámetro nuevo', form: { codigo: '', nombre: '', valor: '', unidad: 'VALOR', vigenciaDesde: hoyLocal(), vigenciaHasta: '', activo: true } });
  const editar = (v: VigenciaParametro) => abrir({ id: v.id, codigoFijo: true, titulo: v.nombre, form: {
    codigo: v.codigo, nombre: v.nombre, valor: String(v.valor), unidad: v.unidad === 'PORCENTAJE' ? 'PORCENTAJE' : 'VALOR',
    vigenciaDesde: v.vigenciaDesde.slice(0, 10), vigenciaHasta: v.vigenciaHasta?.slice(0, 10) ?? '', activo: v.activo
  } });
  const set = (patch: Partial<Form>) => setDrawer((d) => d && { ...d, form: { ...d.form, ...patch } });

  const guardar = async (event: FormEvent) => {
    event.preventDefault();
    if (!drawer) return;
    setBusy(true); setMensaje('');
    try {
      await api.guardarParametro(token, aInput(drawer.form), drawer.id);
      notify(drawer.id ? 'Vigencia actualizada' : 'Vigencia registrada', 'success');
      setDrawer(null);
      await cargar();
    } catch (e) { setMensaje(e instanceof Error ? e.message : 'No se pudo guardar'); }
    finally { setBusy(false); }
  };

  const confirmar = async () => {
    if (!confirmacion) return;
    setBusy(true);
    try {
      await api.eliminarParametro(token, confirmacion.id);
      notify('Vigencia eliminada', 'success');
      setConfirmacion(null);
      await cargar();
    } catch (e) { notify(e instanceof Error ? e.message : 'No se pudo completar la acción', 'error'); }
    finally { setBusy(false); }
  };

  return (
    <section className="param-view">
      <header className="param-header">
        <div>
          <span className="section-kicker">Valores legales</span>
          <h2>Parámetros financieros</h2>
          <p>Valores que usan los cálculos de crédito. Cada parámetro tiene un código y un historial de vigencias: el cálculo toma la vigente en su fecha.</p>
        </div>
        <button type="button" className="requests-button" onClick={nuevoParametro}><Plus size={16} />Parámetro nuevo</button>
      </header>

      {error && <p className="param-error" role="alert">{error}</p>}

      {panel?.aviso && (
        <div className="param-aviso" role="status">
          <AlertTriangle size={20} aria-hidden="true" />
          <div><strong>{panel.aviso.titulo}</strong><span>{panel.aviso.detalle}</span></div>
        </div>
      )}

      {panel && (
        <div className="param-tarjetas">
          {panel.tarjetas.map((t) => (
            <article key={t.codigo} className="param-tarjeta">
              <div><span>{t.nombre} · {t.codigo}</span><Etiqueta tono={t.tono} texto={t.etiqueta} /></div>
              <strong>{t.valorTexto}</strong>
              <small>{t.vigenciaTexto}</small>
            </article>
          ))}
          {panel.proximoCambio && (
            <article className="param-tarjeta proximo">
              <div><span>Próximo cambio</span><Etiqueta tono="warning" texto={panel.proximoCambio.etiqueta} /></div>
              <b>{panel.proximoCambio.titulo}</b>
              <small>{panel.proximoCambio.texto}</small>
            </article>
          )}
        </div>
      )}

      <div className="param-tabla surface">
        <div className="param-toolbar">
          <div className="param-filtros" role="group" aria-label="Filtrar parámetros">
            {FILTROS.map((f) => (
              <button key={f.key} type="button" aria-pressed={filtro === f.key} className={filtro === f.key ? 'active' : ''} onClick={() => setFiltro(f.key)}>
                {f.label} · {panel?.conteos[f.key] ?? 0}
              </button>
            ))}
          </div>
          <label className="param-buscar"><Search size={16} aria-hidden="true" /><span className="sr-only">Buscar parámetro</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por código o nombre" />
          </label>
        </div>

        {panel && !filas.length && <p className="param-vacio">No hay parámetros con este filtro.</p>}

        {filas.length > 0 && (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Código</th><th>Nombre</th><th>Valor</th><th>Vigencia</th><th>Estado</th><th><span className="sr-only">Acciones</span></th></tr></thead>
              <tbody>
                {filas.map((v) => (
                  <tr key={v.id} className={v.seUsaHoy ? 'param-en-uso' : undefined}>
                    <td><code>{v.codigo}</code></td>
                    <td>{v.nombre}</td>
                    <td className="param-num">{v.valorTexto}</td>
                    <td>{v.vigenciaTexto}</td>
                    <td><Etiqueta tono={v.tono} texto={v.etiqueta} /></td>
                    <td className="param-acciones">
                      <button type="button" className="btn-icon-action edit" aria-label={`Editar vigencia ${v.vigenciaTexto} de ${v.codigo}`} onClick={() => editar(v)}><Pencil size={16} /></button>
                      <button type="button" className="btn-icon-action delete" aria-label={`Eliminar vigencia ${v.vigenciaTexto} de ${v.codigo}`} onClick={() => setConfirmacion(v)}><Trash2 size={16} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {drawer && (
        <CatalogFormDrawer kind="parametro" editing={Boolean(drawer.id)} busy={busy} message={mensaje} messageTone="error" onDismissMessage={() => setMensaje('')} onClose={() => { if (!busy) setDrawer(null); }} onSubmit={guardar}>
          <div className="param-form">
            <p className="param-form-titulo">{drawer.titulo}</p>
            <div className="field-grid">
              <label className="product-field"><span>Código *</span>
                <input required value={drawer.form.codigo} readOnly={drawer.codigoFijo} onChange={(e) => set({ codigo: e.target.value.toUpperCase() })} placeholder="SMLMV" />
              </label>
              <label className="product-field"><span>Nombre *</span>
                <input required value={drawer.form.nombre} onChange={(e) => set({ nombre: e.target.value })} placeholder="Salario mínimo" />
              </label>
              <label className="product-field"><span>Valor *</span>
                <input required type="number" step="any" min="0" value={drawer.form.valor} onChange={(e) => set({ valor: e.target.value })} />
              </label>
              <label className="product-field"><span>Unidad</span>
                <select value={drawer.form.unidad} onChange={(e) => set({ unidad: e.target.value as Form['unidad'] })}><option value="VALOR">Valor en pesos</option><option value="PORCENTAJE">Porcentaje</option></select>
              </label>
              <label className="product-field"><span>Vigente desde *</span>
                <input required type="date" value={drawer.form.vigenciaDesde} onChange={(e) => set({ vigenciaDesde: e.target.value })} />
              </label>
              <label className="product-field"><span>Vigente hasta (opcional)</span>
                <input type="date" value={drawer.form.vigenciaHasta} onChange={(e) => set({ vigenciaHasta: e.target.value })} />
              </label>
            </div>
            {drawer.id && <label className="inline-check"><input type="checkbox" checked={drawer.form.activo} onChange={(e) => set({ activo: e.target.checked })} />Activa</label>}
            {preview && (
              <section className="param-preview" aria-live="polite">
                <strong>Qué va a pasar al guardar</strong>
                <Mensajes items={[...preview.errores.map((texto) => ({ tono: 'danger' as const, texto })), ...preview.mensajes]} />
              </section>
            )}
          </div>
        </CatalogFormDrawer>
      )}

      {confirmacion && (
        <div className="modal-backdrop">
          <div className="modal-dialog modal-sm" role="alertdialog" aria-modal="true" aria-labelledby="param-confirmar-titulo">
            <div className="modal-header">
              <h3 id="param-confirmar-titulo">Eliminar vigencia</h3>
              <button type="button" className="btn-close-modal" aria-label="Cerrar" onClick={() => setConfirmacion(null)}><X size={16} /></button>
            </div>
            <div className="modal-body">
              <p>Se eliminará la vigencia {confirmacion.vigenciaTexto} de {confirmacion.codigo} ({confirmacion.valorTexto}). No se puede deshacer.</p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn-secondary" disabled={busy} onClick={() => setConfirmacion(null)}>Cancelar</button>
              <button type="button" className="btn-danger" disabled={busy} onClick={confirmar}>
                {busy ? 'Procesando…' : 'Eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
