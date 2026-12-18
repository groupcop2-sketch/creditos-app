import React, { useState } from 'react';
import { ImagePlus, Palette, Save, Trash2 } from 'lucide-react';
import { api } from '../../api';
import { bannerSrc, brandBackdrop, iniciales, logoSrc, refreshBranding, SOFTWARE, useBranding, type Branding } from '../../branding';
import { readDataUrl } from '../SuperAdminView';
import { errorMsg, type Notify } from '../recaudo/recaudo.shared';

type Imagen = { mimeType: string; base64: string };
/** undefined = unchanged, null = remove */
type Cambios = Partial<Pick<Branding, 'nombreComercial' | 'colorPrimario' | 'colorAcento'>> & { logo?: Imagen | null; banner?: Imagen | null };

/** Logo, banner, name and colors of the financiera. They show on the login, the dashboard, the client portal and the reports. */
export const MarcaPanel: React.FC<{ token: string; notify: Notify }> = ({ token, notify }) => {
  const branding = useBranding();
  const [cambios, setCambios] = useState<Cambios>({});
  const [saving, setSaving] = useState(false);

  const marca = { ...branding, ...cambios };
  const logo = cambios.logo === undefined ? logoSrc(branding) : cambios.logo?.base64 ?? null;
  const banner = cambios.banner === undefined ? bannerSrc(branding) : cambios.banner?.base64 ?? null;

  const elegir = async (campo: 'logo' | 'banner', mb: number, file: File | undefined) => {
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
      await api.saveMarca(token, {
        nombreComercial: marca.nombreComercial, colorPrimario: marca.colorPrimario, colorAcento: marca.colorAcento, logo: cambios.logo, banner: cambios.banner
      });
      await refreshBranding();
      setCambios({});
      notify('Marca actualizada', 'success');
    } catch (e) {
      notify(errorMsg(e, 'No se pudo guardar la marca'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const archivo = (campo: 'logo' | 'banner', mb: number, actual: string | null, ayuda: string) => (
    <div>
      <label className="doc-action-btn superadmin-file">
        <ImagePlus size={14} aria-hidden="true" /> {actual ? 'Cambiar' : 'Subir'} {campo}
        <input type="file" accept="image/png,image/jpeg,image/webp" disabled={saving} onChange={(e) => { void elegir(campo, mb, e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {actual && <button type="button" className="doc-action-btn" disabled={saving} onClick={() => setCambios((c) => ({ ...c, [campo]: null }))}><Trash2 size={14} aria-hidden="true" /> Quitar</button>}
      <small>{ayuda}</small>
    </div>
  );

  return (
    <form className="superadmin" onSubmit={guardar}>
      <div className="marca-preview" style={brandBackdrop(marca, banner)} aria-label="Vista previa">
        <img src={logo ?? SOFTWARE.icono} alt="" />
        <div><strong>{marca.nombreComercial || 'Nombre de la empresa'}</strong><span>Así se ve al ingresar a la aplicación y al portal de clientes</span></div>
        <i style={{ background: marca.colorAcento }} aria-hidden="true" />
      </div>
      <div className="superadmin-grid">
        <fieldset className="superadmin-card">
          <legend><ImagePlus size={16} aria-hidden="true" /> Logo y banner</legend>
          <div className="superadmin-logo">
            {logo ? <img src={logo} alt="Logo actual" /> : <span className="brand-mark" aria-hidden="true">{iniciales(marca.nombreComercial)}</span>}
            {archivo('logo', 1, logo, 'PNG, JPG o WEBP, máx. 1 MB. Mejor con fondo transparente.')}
          </div>
          <div className="superadmin-logo">{archivo('banner', 2, banner, 'Imagen horizontal, ideal 1600 × 600 px, máx. 2 MB.')}</div>
        </fieldset>
        <fieldset className="superadmin-card">
          <legend><Palette size={16} aria-hidden="true" /> Nombre y colores</legend>
          <label><span>Nombre comercial *</span><input required minLength={2} maxLength={120} value={marca.nombreComercial} onChange={(e) => setCambios((c) => ({ ...c, nombreComercial: e.target.value }))} /></label>
          <div className="superadmin-colors">
            {([['colorPrimario', 'Color principal'], ['colorAcento', 'Color de acento']] as const).map(([k, label]) => (
              <label key={k}><span>{label}</span><span className="superadmin-color"><input type="color" value={marca[k]} onChange={(e) => setCambios((c) => ({ ...c, [k]: e.target.value }))} /><code>{marca[k]}</code></span></label>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="rec-actions">
        <span className="rec-spacer rec-hint">La marca es la misma para toda la aplicación, el portal y los reportes.</span>
        <button type="submit" className="stage-btn-primary" disabled={saving || !Object.keys(cambios).length}><Save size={15} aria-hidden="true" /> {saving ? 'Guardando…' : 'Guardar marca'}</button>
      </div>
    </form>
  );
};
