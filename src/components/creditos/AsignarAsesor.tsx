import React, { useState } from 'react';
import { api, type AddressCatalogItem } from '../../api';

type Props = {
  token: string;
  creditoId: number;
  comercialId: number | null;
  onAsignado: () => void;
};

/** Assign or change the seller of an existing credit (e.g. the client did not type the seller code in the portal). */
export const AsignarAsesor: React.FC<Props> = ({ token, creditoId, comercialId, onAsignado }) => {
  const [opciones, setOpciones] = useState<AddressCatalogItem[] | null>(null);
  const [valor, setValor] = useState(String(comercialId ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const abrir = async () => {
    setError('');
    setValor(String(comercialId ?? ''));
    try {
      setOpciones((await api.listCreditosCatalogs(token)).comerciales);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los asesores');
    }
  };

  const guardar = async () => {
    setBusy(true);
    setError('');
    try {
      await api.asignarAsesorCredito(token, creditoId, valor ? Number(valor) : null);
      setOpciones(null);
      onAsignado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo asignar el asesor');
    } finally {
      setBusy(false);
    }
  };

  if (!opciones) {
    return (
      <>
        <button type="button" className="credit-applicant-asesor-btn" onClick={abrir}>{comercialId ? 'Cambiar asesor' : 'Asignar asesor'}</button>
        {error && <small className="estudio-error" role="alert">{error}</small>}
      </>
    );
  }
  return (
    <span className="credit-applicant-asesor-form">
      <select aria-label="Asesor del crédito" value={valor} onChange={(e) => setValor(e.target.value)} autoFocus>
        <option value="">Sin asesor</option>
        {opciones.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      </select>
      <button type="button" className="stage-btn-primary" disabled={busy || valor === String(comercialId ?? '')} onClick={guardar}>{busy ? 'Guardando…' : 'Guardar'}</button>
      <button type="button" className="doc-action-btn" onClick={() => setOpciones(null)}>Cancelar</button>
      {error && <small className="estudio-error" role="alert">{error}</small>}
    </span>
  );
};
