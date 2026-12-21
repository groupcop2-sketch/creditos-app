import React, { useCallback, useEffect, useState } from 'react';
import { Check, Pencil, Plus, Power, X } from 'lucide-react';
import { movimientosApi, type Catalogo, type CatalogoTipo } from './contabilidad.api';
import { errorMsg, Pill, type Notify } from '../recaudo/recaudo.shared';

type Props = { token: string; notify: Notify; puedeConfigurar: boolean };

const TEXTOS: Record<CatalogoTipo, { titulo: string; hint: string; patron: string; ayuda: string; ejemplo: string }> = {
  'tipos-comprobante': { titulo: 'Tipos de comprobante', hint: 'Cada tipo lleva su propia numeración. El código no se cambia: lo usan los comprobantes ya registrados.', patron: '[A-Za-z]{1,5}', ayuda: '1 a 5 letras', ejemplo: 'Ej: NO' },
  'centros-costo': { titulo: 'Centros de costo', hint: 'Áreas o líneas a las que se cargan gastos e ingresos. El código no se cambia.', patron: '[A-Za-z0-9\\-]{1,10}', ayuda: '1 a 10 letras, números o guiones', ejemplo: 'Ej: ADM' }
};

/** Catálogo contable editable; también lo usa Utilitarios para los tipos de comprobante. onCargado: avisa las filas tras cada carga. */
export const CatalogoPanel: React.FC<Props & { tipo: CatalogoTipo; onCargado?: (filas: Catalogo[]) => void }> = ({ token, notify, puedeConfigurar, tipo, onCargado }) => {
  const t = TEXTOS[tipo];
  const [filas, setFilas] = useState<Catalogo[] | null>(null);
  const [nuevo, setNuevo] = useState({ codigo: '', nombre: '' });
  const [busy, setBusy] = useState(false);
  const [editando, setEditando] = useState<{ codigo: string; nombre: string } | null>(null);

  const cargar = useCallback(async () => {
    try { const f = await movimientosApi.catalogo(token, tipo); setFilas(f); onCargado?.(f); }
    catch (e) { notify(errorMsg(e, `No se pudieron cargar los ${t.titulo.toLowerCase()}`), 'error'); }
  }, [token, tipo, notify, t.titulo]);
  useEffect(() => { void cargar(); }, [cargar]);

  const crear = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await movimientosApi.crearCatalogo(token, tipo, { codigo: nuevo.codigo.toUpperCase(), nombre: nuevo.nombre });
      notify(`${nuevo.codigo.toUpperCase()} creado`, 'success');
      setNuevo({ codigo: '', nombre: '' });
      await cargar();
    } catch (err) { notify(errorMsg(err, 'No se pudo crear'), 'error'); }
    finally { setBusy(false); }
  };
  const alternar = async (c: Catalogo) => {
    try { await movimientosApi.actualizarCatalogo(token, tipo, c.codigo, { activo: !c.activo }); await cargar(); }
    catch (err) { notify(errorMsg(err, 'No se pudo cambiar el estado'), 'error'); }
  };

  const guardarNombre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    setBusy(true);
    try {
      await movimientosApi.actualizarCatalogo(token, tipo, editando.codigo, { nombre: editando.nombre.trim() });
      notify(`${editando.codigo} actualizado`, 'success');
      setEditando(null);
      await cargar();
    } catch (err) { notify(errorMsg(err, 'No se pudo guardar el nombre'), 'error'); }
    finally { setBusy(false); }
  };

  return (
    <section className="rec-panel flush">
      <div className="rec-panel-head"><h2>{t.titulo}</h2><span className="rec-hint">{t.hint}</span></div>
      <div className="rec-tscroll">
        <table className="rec-table">
          <thead><tr><th>Código</th><th>Nombre</th>{tipo === 'tipos-comprobante' && <th className="num">Último número</th>}<th>Estado</th>{puedeConfigurar && <th><span className="sr-only">Acciones</span></th>}</tr></thead>
          <tbody>
            {filas?.map((c) => (
              <tr key={c.codigo} className={c.activo ? '' : 'pc-off'}>
                <td className="pc-code">{c.codigo}</td>
                <td>
                  {editando?.codigo === c.codigo ? (
                    <form id={`${tipo}-editar`} className="cb-editar" onSubmit={guardarNombre}>
                      <label className="sr-only" htmlFor={`${tipo}-editar-nombre`}>Nombre de {c.codigo}</label>
                      <input id={`${tipo}-editar-nombre`} autoFocus required minLength={3} maxLength={100} value={editando.nombre}
                        onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} onKeyDown={(e) => { if (e.key === 'Escape') setEditando(null); }} />
                    </form>
                  ) : c.nombre}
                </td>
                {tipo === 'tipos-comprobante' && <td className="num">{c.consecutivo || '—'}</td>}
                <td><Pill tone={c.activo ? 'good' : 'neutral'}>{c.activo ? 'Activo' : 'Inactivo'}</Pill></td>
                {puedeConfigurar && (
                  <td><div className="rec-row-actions">
                    {editando?.codigo === c.codigo ? (
                      <>
                        <button type="submit" form={`${tipo}-editar`} className="rec-btn link" disabled={busy}><Check size={14} aria-hidden="true" /> Guardar</button>
                        <button type="button" className="rec-btn link" onClick={() => setEditando(null)}><X size={14} aria-hidden="true" /> Cancelar</button>
                      </>
                    ) : (
                      <button type="button" className="rec-btn link" aria-label={`Editar nombre de ${c.codigo}`} onClick={() => setEditando({ codigo: c.codigo, nombre: c.nombre })}>
                        <Pencil size={14} aria-hidden="true" /> Editar
                      </button>
                    )}
                    <button type="button" className={`rec-btn link ${c.activo ? 'danger' : ''}`} onClick={() => void alternar(c)}>
                      <Power size={14} aria-hidden="true" /> {c.activo ? 'Desactivar' : 'Activar'}
                    </button>
                  </div></td>
                )}
              </tr>
            ))}
            {filas && !filas.length && <tr><td colSpan={5} className="rec-muted">Aún no hay registros.</td></tr>}
          </tbody>
        </table>
      </div>
      {puedeConfigurar && (
        <form className="cb-nuevo" onSubmit={crear}>
          <label className="rec-field" htmlFor={`${tipo}-codigo`}><span>Código ({t.ayuda})</span>
            <input id={`${tipo}-codigo`} required pattern={t.patron} value={nuevo.codigo} placeholder={t.ejemplo} onChange={(e) => setNuevo({ ...nuevo, codigo: e.target.value.toUpperCase() })} />
          </label>
          <label className="rec-field" htmlFor={`${tipo}-nombre`}><span>Nombre</span>
            <input id={`${tipo}-nombre`} required minLength={3} maxLength={100} value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
          </label>
          <button type="submit" className="rec-btn primary" disabled={busy}><Plus size={15} aria-hidden="true" /> Agregar</button>
        </form>
      )}
    </section>
  );
};

/** Parámetros de la contabilidad: centros de costo. Los tipos de comprobante están en Utilitarios; los periodos, en Cierre y estados financieros. */
export const ConfiguracionTab: React.FC<Props> = (props) => (
  <>
    <header className="rec-head"><div><span className="section-kicker">Contabilidad</span><h1>Parámetros</h1><p className="rec-hint">Los tipos de comprobante se administran en Utilitarios, grupo Contabilidad.</p></div></header>
    <CatalogoPanel {...props} tipo="centros-costo" />
  </>
);
