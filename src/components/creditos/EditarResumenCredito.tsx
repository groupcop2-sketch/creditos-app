import React, { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { api, type AddressCatalogItem, type CreditoRow } from '../../api';

type Props = { token: string; credito: CreditoRow; onGuardado: () => Promise<void> | void };

/** Product, amount and term of the credit summary. Rate and installment are recalculated by the API. */
export const EditarResumenCredito: React.FC<Props> = ({ token, credito, onGuardado }) => {
  const [abierto, setAbierto] = useState(false);
  const [productos, setProductos] = useState<AddressCatalogItem[]>([]);
  const [producto, setProducto] = useState(String(credito.idProductoCredito ?? ''));
  const [monto, setMonto] = useState(String(credito.montoSolicitado ?? ''));
  const [plazo, setPlazo] = useState(String(credito.plazo ?? ''));
  const [observacion, setObservacion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (abierto && !productos.length) api.listCreditosCatalogs(token).then((c) => setProductos(c.productos)).catch(() => setProductos([]));
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps

  const abrir = () => {
    setProducto(String(credito.idProductoCredito ?? '')); setMonto(String(credito.montoSolicitado ?? '')); setPlazo(String(credito.plazo ?? ''));
    setObservacion(''); setError(''); setAbierto(true);
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true); setError('');
    try {
      await api.editarResumenCredito(token, credito.id, { idProductoCredito: Number(producto), monto: Number(monto), plazo: Number(plazo), observacion: observacion.trim() || null });
      setAbierto(false);
      await onGuardado();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo guardar el resumen');
    } finally {
      setSaving(false);
    }
  };

  if (!abierto) {
    return <button type="button" className="stage-btn-outline resumen-editar-btn" onClick={abrir}><Pencil size={14} aria-hidden="true" /> Editar resumen</button>;
  }
  return (
    <form className="resumen-editar" onSubmit={guardar}>
      <label><span>Producto</span>
        <select required value={producto} onChange={(e) => setProducto(e.target.value)}>
          {!productos.length && <option value={producto}>{credito.producto}</option>}
          {productos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
        </select>
      </label>
      <label><span>Monto solicitado</span><input required type="number" min={1} step="any" value={monto} onChange={(e) => setMonto(e.target.value)} /></label>
      <label><span>Plazo (meses)</span><input required type="number" min={1} step={1} value={plazo} onChange={(e) => setPlazo(e.target.value)} /></label>
      <label><span>Motivo del cambio</span><input maxLength={1000} value={observacion} onChange={(e) => setObservacion(e.target.value)} placeholder="Opcional, queda en el historial" /></label>
      <small>La tasa y la cuota se recalculan con el producto al guardar.</small>
      {error && <p className="estudio-error" role="alert">{error}</p>}
      <div className="resumen-editar-actions">
        <button type="button" className="stage-btn-outline" disabled={saving} onClick={() => setAbierto(false)}>Cancelar</button>
        <button type="submit" className="stage-btn-primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>
  );
};
