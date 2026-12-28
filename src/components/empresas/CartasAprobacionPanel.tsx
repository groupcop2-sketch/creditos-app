import React, { useEffect, useState } from 'react';
import { Download, FileSignature, Upload, XCircle } from 'lucide-react';
import { API_URL, request } from '../../api';
import { fecha, money } from '../recaudo/recaudo.api';
import { descargar, errorMsg } from '../recaudo/recaudo.shared';

type Carta = { idCredito: number; consecutivo: string; trabajador: string; cedula: string; idVisacion: number; fechaCarta: string; monto: number; plazo: number };
type Form = { aprobadoPor: string; cargo: string; fechaAprobacion: string; archivo: File | null; motivo: string; justificacion: string };
type Motivo = { codigo: string; texto: string };

const E = '/api/v1/empresa-pagos/cartas-aprobacion';
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const MAX = 8 * 1024 * 1024;
const fileToBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
  reader.readAsDataURL(file);
});

const vacio = (): Form => ({ aprobadoPor: '', cargo: '', fechaAprobacion: hoy(), archivo: null, motivo: '', justificacion: '' });

/** Credit approval letters the company must answer: sign and upload the signed copy, or say why it does not approve. */
export const CartasAprobacionPanel: React.FC<{ token: string; onAviso: (texto: string, tono: 'success' | 'error') => void }> = ({ token, onAviso }) => {
  const [cartas, setCartas] = useState<Carta[] | null>(null);
  const [abierta, setAbierta] = useState<{ id: number; modo: 'firmar' | 'rechazar' } | null>(null);
  const [form, setForm] = useState<Form>(vacio);
  const [motivos, setMotivos] = useState<Motivo[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    request<Carta[]>(E, {}, token).then(setCartas).catch(() => setCartas([]));
    request<Motivo[]>(`${E}/motivos-rechazo`, {}, token).then(setMotivos).catch(() => setMotivos([]));
  }, [token]);

  const bajar = async (c: Carta) => {
    try {
      const res = await fetch(`${API_URL}${E}/${c.idVisacion}/pdf`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('No se pudo descargar la carta');
      descargar(await res.blob(), `carta-aprobacion-${c.consecutivo}.pdf`);
    } catch (e) { onAviso(errorMsg(e, 'No se pudo descargar la carta'), 'error'); }
  };

  const abrir = (c: Carta, modo: 'firmar' | 'rechazar') => {
    setAbierta({ id: c.idCredito, modo });
    setForm(vacio());
  };

  const rechazar = async (c: Carta) => {
    setBusy(true);
    try {
      setCartas(await request<Carta[]>(`${E}/${c.idCredito}/rechazo`, {
        method: 'POST',
        body: JSON.stringify({ motivo: form.motivo, justificacion: form.justificacion, rechazadoPor: form.aprobadoPor, cargo: form.cargo || null })
      }, token));
      setAbierta(null);
      onAviso(`Enviamos tu respuesta: el crédito ${c.consecutivo} no fue aprobado por la empresa.`, 'success');
    } catch (e) { onAviso(errorMsg(e, 'No se pudo enviar tu respuesta'), 'error'); }
    finally { setBusy(false); }
  };

  const enviar = async (c: Carta) => {
    if (!form.archivo) return;
    setBusy(true);
    try {
      setCartas(await request<Carta[]>(`${E}/${c.idCredito}/firmada`, {
        method: 'POST',
        body: JSON.stringify({
          aprobadoPor: form.aprobadoPor, cargo: form.cargo || null, fechaAprobacion: form.fechaAprobacion,
          archivo: { nombre: form.archivo.name, mimeType: form.archivo.type, base64: await fileToBase64(form.archivo) }
        })
      }, token));
      setAbierta(null);
      onAviso(`Carta firmada del crédito ${c.consecutivo} enviada. Gracias.`, 'success');
    } catch (e) { onAviso(errorMsg(e, 'No se pudo enviar la carta firmada'), 'error'); }
    finally { setBusy(false); }
  };

  if (!cartas?.length) return null; // nothing to sign: keep the payments screen as it was
  const valido = form.aprobadoPor.trim().length >= 3 && form.archivo && form.archivo.size <= MAX && form.fechaAprobacion;
  const rechazoValido = form.aprobadoPor.trim().length >= 3 && form.motivo && form.justificacion.trim().length >= 10;
  return (
    <section className="rec-panel">
      <h3 className="cartas-titulo"><FileSignature size={17} aria-hidden="true" /> Cartas de aprobación pendientes ({cartas.length})</h3>
      <p className="rec-hint">Descarga la carta, fírmala en papel membrete de la empresa y súbela firmada (PDF o imagen, máx. 8 MB). Si la empresa no aprueba el descuento, usa No aprobar y cuéntanos el motivo.</p>
      <div className="rec-tscroll">
        <table className="rec-table">
          <thead><tr><th>Empleado</th><th>Crédito</th><th className="num">Monto</th><th>Carta enviada</th><th /></tr></thead>
          <tbody>
            {cartas.map((c) => (
              <React.Fragment key={c.idCredito}>
                <tr>
                  <td><strong>{c.trabajador}</strong><small>{c.cedula}</small></td>
                  <td>{c.consecutivo}<small>{c.plazo} meses</small></td>
                  <td className="num">{money(c.monto)}</td>
                  <td>{fecha(c.fechaCarta)}</td>
                  <td className="cartas-acciones">
                    <button type="button" className="rec-btn" onClick={() => bajar(c)}><Download size={14} aria-hidden="true" /> Descargar</button>
                    {abierta?.id !== c.idCredito && <>
                      <button type="button" className="rec-btn primary" onClick={() => abrir(c, 'firmar')}><Upload size={14} aria-hidden="true" /> Subir firmada</button>
                      <button type="button" className="rec-btn link danger" onClick={() => abrir(c, 'rechazar')}><XCircle size={14} aria-hidden="true" /> No aprobar</button>
                    </>}
                  </td>
                </tr>
                {abierta?.id === c.idCredito && abierta.modo === 'rechazar' && (
                  <tr>
                    <td colSpan={5}>
                      <div className="rec-form-grid">
                        <label className="rec-field"><span>Motivo *</span>
                          <select value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })}>
                            <option value="">Selecciona el motivo</option>
                            {motivos.map((m) => <option key={m.codigo} value={m.codigo}>{m.texto}</option>)}
                          </select>
                        </label>
                        <label className="rec-field"><span>Responde *</span><input maxLength={200} value={form.aprobadoPor} onChange={(e) => setForm({ ...form, aprobadoPor: e.target.value })} placeholder="Tu nombre" /></label>
                        <label className="rec-field"><span>Cargo</span><input maxLength={120} value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} placeholder="Ej. Jefe de nómina" /></label>
                      </div>
                      <label className="rec-field"><span>Justificación *</span>
                        <textarea rows={3} maxLength={2000} value={form.justificacion} onChange={(e) => setForm({ ...form, justificacion: e.target.value })} placeholder="Ej. Con los descuentos actuales solo le queda cupo para una cuota de $300.000" />
                      </label>
                      <div className="rec-actions">
                        <span className="rec-spacer" />
                        <button type="button" className="rec-btn" disabled={busy} onClick={() => setAbierta(null)}>Cancelar</button>
                        <button type="button" className="rec-btn primary" disabled={busy || !rechazoValido} onClick={() => rechazar(c)}>{busy ? 'Enviando…' : 'Enviar respuesta'}</button>
                      </div>
                    </td>
                  </tr>
                )}
                {abierta?.id === c.idCredito && abierta.modo === 'firmar' && (
                  <tr>
                    <td colSpan={5}>
                      <div className="rec-form-grid">
                        <label className="rec-field"><span>Firmada por *</span><input maxLength={200} value={form.aprobadoPor} onChange={(e) => setForm({ ...form, aprobadoPor: e.target.value })} placeholder="Nombre de quien firma" /></label>
                        <label className="rec-field"><span>Cargo</span><input maxLength={120} value={form.cargo} onChange={(e) => setForm({ ...form, cargo: e.target.value })} placeholder="Ej. Jefe de nómina" /></label>
                        <label className="rec-field"><span>Fecha de la firma *</span><input type="date" max={hoy()} value={form.fechaAprobacion} onChange={(e) => setForm({ ...form, fechaAprobacion: e.target.value })} /></label>
                        <label className="rec-field"><span>Carta firmada *</span><input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/*" onChange={(e) => setForm({ ...form, archivo: e.target.files?.[0] ?? null })} /></label>
                      </div>
                      {form.archivo && form.archivo.size > MAX && <p className="rec-callout bad">El archivo supera 8 MB.</p>}
                      <div className="rec-actions">
                        <span className="rec-spacer" />
                        <button type="button" className="rec-btn" disabled={busy} onClick={() => setAbierta(null)}>Cancelar</button>
                        <button type="button" className="rec-btn primary" disabled={busy || !valido} onClick={() => enviar(c)}>{busy ? 'Enviando…' : 'Enviar carta firmada'}</button>
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
};
