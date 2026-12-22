import React, { useEffect, useState } from 'react';
import { Download, FileSignature, Upload } from 'lucide-react';
import { API_URL, request } from '../../api';
import { fecha, money } from '../recaudo/recaudo.api';
import { descargar, errorMsg } from '../recaudo/recaudo.shared';

type Carta = { idCredito: number; consecutivo: string; trabajador: string; cedula: string; idVisacion: number; fechaCarta: string; monto: number; plazo: number };
type Form = { aprobadoPor: string; cargo: string; fechaAprobacion: string; archivo: File | null };

const E = '/api/v1/empresa-pagos/cartas-aprobacion';
const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const MAX = 8 * 1024 * 1024;
const fileToBase64 = (file: File) => new Promise<string>((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result));
  reader.onerror = () => reject(new Error('No se pudo leer el archivo'));
  reader.readAsDataURL(file);
});

/** Credit approval letters the company must sign: download, sign on letterhead and upload the signed copy. */
export const CartasAprobacionPanel: React.FC<{ token: string; onAviso: (texto: string, tono: 'success' | 'error') => void }> = ({ token, onAviso }) => {
  const [cartas, setCartas] = useState<Carta[] | null>(null);
  const [abierta, setAbierta] = useState<number | null>(null);
  const [form, setForm] = useState<Form>({ aprobadoPor: '', cargo: '', fechaAprobacion: hoy(), archivo: null });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    request<Carta[]>(E, {}, token).then(setCartas).catch(() => setCartas([]));
  }, [token]);

  const bajar = async (c: Carta) => {
    try {
      const res = await fetch(`${API_URL}${E}/${c.idVisacion}/pdf`, { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('No se pudo descargar la carta');
      descargar(await res.blob(), `carta-aprobacion-${c.consecutivo}.pdf`);
    } catch (e) { onAviso(errorMsg(e, 'No se pudo descargar la carta'), 'error'); }
  };

  const abrir = (c: Carta) => {
    setAbierta(c.idCredito);
    setForm({ aprobadoPor: '', cargo: '', fechaAprobacion: hoy(), archivo: null });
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
  return (
    <section className="rec-panel">
      <h3 className="cartas-titulo"><FileSignature size={17} aria-hidden="true" /> Cartas de aprobación pendientes ({cartas.length})</h3>
      <p className="rec-hint">Descarga la carta, fírmala en papel membrete de la empresa y súbela firmada (PDF o imagen, máx. 8 MB).</p>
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
                    {abierta !== c.idCredito && <button type="button" className="rec-btn primary" onClick={() => abrir(c)}><Upload size={14} aria-hidden="true" /> Subir firmada</button>}
                  </td>
                </tr>
                {abierta === c.idCredito && (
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
