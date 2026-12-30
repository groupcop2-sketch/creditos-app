import React, { useEffect, useRef, useState } from 'react';
import { XCircle } from 'lucide-react';
import { api } from '../../api';

type Props = { token: string; creditoId: number; consecutivo: string; onClose: () => void; onRechazado: () => Promise<void> | void };

/** Rejects the whole credit (not only the current stage). The reason is mandatory: the client gets it by email. */
export const RechazarCreditoDialog: React.FC<Props> = ({ token, creditoId, consecutivo, onClose, onRechazado }) => {
  const ref = useRef<HTMLDialogElement>(null);
  const [motivo, setMotivo] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { ref.current?.showModal(); }, []);

  const rechazar = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true); setError('');
    try {
      await api.rechazarCredito(token, creditoId, motivo.trim());
      await onRechazado();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo rechazar el crédito');
    } finally {
      setSaving(false);
    }
  };

  return (
    <dialog ref={ref} className="rechazo-dialog" aria-labelledby="rechazo-title" onClose={onClose}>
      <form onSubmit={rechazar}>
        <h3 id="rechazo-title"><XCircle size={18} aria-hidden="true" /> Rechazar el crédito {consecutivo}</h3>
        <p>Se rechaza el crédito completo, no solo la etapa actual. Ya no podrá avanzar y al cliente le llega el motivo por correo.</p>
        <label>
          <span>Motivo del rechazo *</span>
          <textarea required minLength={5} maxLength={1000} rows={4} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: la capacidad de pago no alcanza para la cuota" />
        </label>
        {error && <p className="estudio-error" role="alert">{error}</p>}
        <div className="rechazo-actions">
          <button type="button" className="stage-btn-outline" disabled={saving} onClick={() => ref.current?.close()}>Cancelar</button>
          <button type="submit" className="rechazo-confirm" disabled={saving || motivo.trim().length < 5}>{saving ? 'Rechazando…' : 'Rechazar crédito'}</button>
        </div>
      </form>
    </dialog>
  );
};
