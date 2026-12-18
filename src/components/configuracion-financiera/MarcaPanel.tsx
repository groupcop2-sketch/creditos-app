import React, { useState } from 'react';
import { ImagePlus, Save, Trash2 } from 'lucide-react';
import { api } from '../../api';
import { bannerInternoSrc, bannerSrc, brandBackdrop, iniciales, logoSrc, refreshBranding, useBranding, type Branding } from '../../branding';
import { readDataUrl } from '../SuperAdminView';
import { errorMsg, type Notify } from '../recaudo/recaudo.shared';

type Imagen = { mimeType: string; base64: string };
type Campo = 'logo' | 'banner' | 'bannerInterno';
const NOMBRE: Record<Campo, string> = { logo: 'logo', banner: 'banner de inicio', bannerInterno: 'banner interno' };
/** undefined = unchanged, null = remove */
type Cambios = Partial<Pick<Branding, 'nombreComercial' | 'colorPrimario' | 'colorAcento'>> & Partial<Record<Campo, Imagen | null>>;

/** Logo, banners, name and colors of the financiera. They show on the login, the dashboard, the client portal and the reports. */
export const MarcaPanel: React.FC<{ token: string; notify: Notify }> = ({ token, notify }) => {
  const branding = useBranding();
  const [cambios, setCambios] = useState<Cambios>({});
  const [saving, setSaving] = useState(false);

  const marca = { ...branding, ...cambios };
  const logo = cambios.logo === undefined ? logoSrc(branding) : cambios.logo?.base64 ?? null;
  const banner = cambios.banner === undefined ? bannerSrc(branding) : cambios.banner?.base64 ?? null;

  const bannerInterno = cambios.bannerInterno === undefined ? branding.bannerInternoUrl && bannerInternoSrc(branding) : cambios.bannerInterno?.base64 ?? null;

  const elegir = async (campo: Campo, mb: number, file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return notify('La imagen debe ser PNG, JPG o WEBP', 'error');
    if (file.size > mb * 1024 * 1024) return notify(`La imagen debe pesar menos de ${mb} MB`, 'error');
    const base64 = await readDataUrl(file);
    setCambios((c) => ({ ...c, [campo]: { mimeType: file.type, base64 } }));
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      const datos = { nombreComercial: marca.nombreComercial, colorPrimario: marca.colorPrimario, colorAcento: marca.colorAcento };
      await api.saveMarca(token, datos);
      // One image per request: the three together exceed the 4.5 MB body limit of Vercel.
      for (const campo of ['logo', 'banner', 'bannerInterno'] as const) {
        if (cambios[campo] !== undefined) await api.saveMarca(token, { ...datos, [campo]: cambios[campo] });
      }
      await refreshBranding();
      setCambios({});
      notify('Marca actualizada', 'success');
    } catch (e) {
      notify(errorMsg(e, 'No se pudo guardar la marca'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const archivo = (campo: Campo, mb: number, actual: string | null, ayuda: string) => (
    <div className={`marca-archivo ${campo}`}>
      <label>
        {actual ? <img src={actual} alt={`Actual: ${NOMBRE[campo]}`} /> : <ImagePlus size={26} aria-hidden="true" />}
        <span>{actual ? 'Cambiar' : 'Subir'} {NOMBRE[campo]}</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={saving} onChange={(e) => { void elegir(campo, mb, e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      <small>{ayuda}</small>
      {actual && <button type="button" className="rec-btn link danger" disabled={saving} onClick={() => setCambios((c) => ({ ...c, [campo]: null }))}><Trash2 size={14} aria-hidden="true" /> Quitar</button>}
    </div>
  );

  return (
    <form className="rec-stack" onSubmit={guardar}>
      <div className="marca-previews">
        <figure>
          <div className="marca-preview inicio" style={brandBackdrop(marca, banner)}>
            {logo ? <img src={logo} alt="" /> : <b aria-hidden="true">{iniciales(marca.nombreComercial)}</b>}
            <strong>{marca.nombreComercial || 'Nombre de la empresa'}</strong>
            <i style={{ background: marca.colorAcento }} aria-hidden="true" />
          </div>
          <figcaption>Inicio de sesión</figcaption>
        </figure>
        <figure>
          <div className="marca-preview" style={brandBackdrop(marca, bannerInterno ?? banner)}>
            <div><span>Panel gerencial</span><strong>Resumen financiero y comercial</strong></div>
          </div>
          <figcaption>Dentro de la aplicación{!bannerInterno && banner ? ' (usa el banner de inicio hasta que subas uno)' : ''}</figcaption>
        </figure>
      </div>
      <div className="marca-grid">
        <section className="rec-panel">
          <h2>Imágenes</h2>
          <div className="marca-archivos">
            {archivo('logo', 1, logo, 'PNG, JPG o WEBP, máx. 1 MB. Mejor con fondo transparente.')}
            {archivo('banner', 2, banner, 'Pantalla de ingreso. Casi cuadrada, ideal 1200 × 1300 px, máx. 2 MB.')}
            {archivo('bannerInterno', 2, bannerInterno, 'Encabezado interno. Franja horizontal, ideal 1920 × 240 px, máx. 2 MB.')}
          </div>
        </section>
        <section className="rec-panel">
          <h2>Nombre y colores</h2>
          <label className="rec-field"><span>Nombre comercial *</span><input required minLength={2} maxLength={120} value={marca.nombreComercial} onChange={(e) => setCambios((c) => ({ ...c, nombreComercial: e.target.value }))} /></label>
          {([['colorPrimario', 'Color principal', 'Botones, títulos y encabezados'], ['colorAcento', 'Color de acento', 'Pestaña activa y detalles']] as const).map(([k, label, uso]) => (
            <label key={k} className="marca-color">
              <input type="color" value={marca[k]} onChange={(e) => setCambios((c) => ({ ...c, [k]: e.target.value }))} />
              <span><strong>{label}</strong><small>{uso}</small></span>
              <code>{marca[k].toUpperCase()}</code>
            </label>
          ))}
        </section>
      </div>
      <div className="rec-actions">
        <span className="rec-spacer rec-hint">La marca es la misma para toda la aplicación, el portal y los reportes.</span>
        <button type="submit" className="rec-btn primary" disabled={saving || !Object.keys(cambios).length}><Save size={15} aria-hidden="true" /> {saving ? 'Guardando…' : 'Guardar marca'}</button>
      </div>
    </form>
  );
};
