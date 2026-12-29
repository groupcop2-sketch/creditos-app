import React, { useEffect, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import { api, type AddressCatalogItem, type TrasladoCredito } from '../../api';

type Props = {
  token: string;
  creditoId: number;
  empresaActual: string | null;
  puedeTrasladar: boolean;
  formatMoney: (val?: number | null) => string;
  onTrasladado: () => Promise<void> | void;
};

const MOTIVOS = { DESPIDO: 'Despido', RENUNCIA: 'Renuncia', CAMBIO_EMPLEADOR: 'Cambio de empleador', OTRO: 'Otro' } as const;
const COBRO_DIRECTO = 'directo';
const hoy = () => new Date().toISOString().slice(0, 10);

/** Moves the credit to another pagaduría or to cobro directo (the employee lost the job). The API does the work. */
export const TrasladoPagaduriaPanel: React.FC<Props> = ({ token, creditoId, empresaActual, puedeTrasladar, formatMoney, onTrasladado }) => {
  const [empresas, setEmpresas] = useState<AddressCatalogItem[]>([]);
  const [traslados, setTraslados] = useState<TrasladoCredito[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [destino, setDestino] = useState('');
  const [motivo, setMotivo] = useState<keyof typeof MOTIVOS>('DESPIDO');
  const [fecha, setFecha] = useState(hoy());
  const [observacion, setObservacion] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const cargar = () => api.listTrasladosCredito(token, creditoId).then(setTraslados).catch(() => setTraslados([]));
  useEffect(() => { void cargar(); }, [creditoId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (abierto && !empresas.length) api.listCreditosCatalogs(token).then((c) => setEmpresas(c.empresas)).catch(() => setEmpresas([]));
  }, [abierto]); // eslint-disable-line react-hooks/exhaustive-deps

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!destino) { setError('Elige la nueva pagaduría o cobro directo.'); return; }
    setSaving(true); setError(''); setAviso('');
    try {
      const r = await api.trasladarPagaduria(token, creditoId, {
        idEmpresa: destino === COBRO_DIRECTO ? null : Number(destino), fechaEfectiva: fecha, motivo, observacion: observacion.trim() || null
      });
      setAviso(`Crédito trasladado a ${r.empresaNueva ?? 'cobro directo'}. Saldo pendiente: ${formatMoney(r.saldo)}.${r.empleadoInactivado ? ` El empleado quedó inactivo en ${r.empresaAnterior ?? 'la pagaduría anterior'}.` : ''}`);
      setAbierto(false); setDestino(''); setObservacion('');
      await cargar();
      await onTrasladado();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo trasladar el crédito');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="estudio-panel traslado-panel" aria-labelledby="traslado-title">
      <header className="estudio-header">
        <div>
          <h3 id="traslado-title"><ArrowRightLeft size={18} aria-hidden="true" /> Pagaduría del crédito</h3>
          <p>Actual: <strong>{empresaActual ?? 'Cobro directo (sin pagaduría)'}</strong>. Si el empleado cambió de empleo o lo despidieron, traslada el crédito para seguir el cobro.</p>
        </div>
        {puedeTrasladar && !abierto && <button type="button" className="stage-btn-outline" onClick={() => setAbierto(true)}>Trasladar pagaduría</button>}
      </header>

      {aviso && <p className="traslado-aviso" role="status">{aviso}</p>}

      {abierto && (
        <form className="traslado-form" onSubmit={guardar}>
          <label className="estudio-field">
            <span>Nueva pagaduría</span>
            <select value={destino} onChange={(e) => setDestino(e.target.value)} required>
              <option value="">Selecciona…</option>
              <option value={COBRO_DIRECTO}>Cobro directo (sin pagaduría por ahora)</option>
              {empresas.filter((e) => e.nombre !== empresaActual).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
            </select>
            <small>El empleado debe estar registrado en la nueva empresa (Empresas → Empleados). Con despido, renuncia o cambio de empleador se inactiva en la anterior.</small>
          </label>
          <label className="estudio-field">
            <span>Motivo</span>
            <select value={motivo} onChange={(e) => setMotivo(e.target.value as keyof typeof MOTIVOS)}>
              {Object.entries(MOTIVOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </label>
          <label className="estudio-field">
            <span>Fecha efectiva</span>
            <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
          </label>
          <label className="estudio-field traslado-obs">
            <span>Observación</span>
            <textarea rows={2} value={observacion} onChange={(e) => setObservacion(e.target.value)} placeholder="Ej.: retiro reportado por la empresa anterior" />
          </label>
          {error && <p className="estudio-error" role="alert">{error}</p>}
          <div className="estudio-actions">
            <button type="button" className="stage-btn-outline" disabled={saving} onClick={() => { setAbierto(false); setError(''); }}>Cancelar</button>
            <button type="submit" className="stage-btn-primary" disabled={saving}>{saving ? 'Trasladando…' : 'Confirmar traslado'}</button>
          </div>
        </form>
      )}

      {traslados.length > 0 && (
        <table className="traslado-tabla">
          <thead><tr><th>Fecha efectiva</th><th>De</th><th>A</th><th>Motivo</th><th>Saldo</th><th>Usuario</th></tr></thead>
          <tbody>
            {traslados.map((t) => (
              <tr key={t.id}>
                <td>{t.fechaEfectiva}</td><td>{t.empresaAnterior ?? 'Cobro directo'}</td><td>{t.empresaNueva ?? 'Cobro directo'}</td>
                <td>{MOTIVOS[t.motivo as keyof typeof MOTIVOS] ?? t.motivo}{t.observacion ? ` · ${t.observacion}` : ''}</td>
                <td>{formatMoney(t.saldo)}</td><td>{t.usuario ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
};
