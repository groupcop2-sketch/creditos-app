import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { api, type IdentificationTypeRow, type UsuarioEmpresaRow } from '../../api';
import { CatalogFormDrawer } from '../creditos/CatalogFormDrawer';
import { errorMsg, Pill, type Notify } from '../recaudo/recaudo.shared';

const VACIO = { nombreCompleto: '', nombreUsuario: '', correo: '', telefono: '', idTipoIdentificacion: '', identificacion: '', contrasena: '' };

/** Logins of the company itself: they only see the payment report of their employees. */
export const UsuariosEmpresaPanel: React.FC<{ token: string; notify: Notify; empresaId: number; identificationTypes: IdentificationTypeRow[] }> = ({ token, notify, empresaId, identificationTypes }) => {
  const [usuarios, setUsuarios] = useState<UsuarioEmpresaRow[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState(VACIO);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setUsuarios([]);
    api.listUsuariosEmpresa(token, empresaId)
      .then((rows) => { if (vigente) setUsuarios(rows); })
      .catch((e) => notify(errorMsg(e, 'No se pudieron cargar los usuarios de la empresa'), 'error'));
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, empresaId]);

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      setUsuarios(await api.createUsuarioEmpresa(token, empresaId, { ...form, idTipoIdentificacion: Number(form.idTipoIdentificacion) }));
      setAbierto(false);
      notify('Usuario creado. Entra por la misma dirección de esta aplicación.', 'success');
    } catch (e) {
      setError(errorMsg(e, 'No se pudo crear el usuario'));
    } finally {
      setBusy(false);
    }
  };

  const campo = (k: keyof typeof VACIO, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="request-drawer-field"><span>{label}<b> *</b></span><input required {...props} value={form[k]} onChange={(e) => setForm((c) => ({ ...c, [k]: e.target.value }))} /></label>
  );

  return (
    <div className="detail-section">
      <div className="rec-actions">
        <h3 className="rec-spacer">Usuarios de la empresa</h3>
        <button type="button" className="rec-btn" onClick={() => { setForm(VACIO); setError(''); setAbierto(true); }}><Plus size={15} aria-hidden="true" /> Crear usuario</button>
      </div>
      <p className="muted-note">Con este acceso la empresa reporta los pagos de sus empleados. No ve nada más de la aplicación.</p>
      {usuarios.length > 0 && (
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>Nombre</th><th>Usuario</th><th>Correo</th><th>Estado</th></tr></thead>
            <tbody>{usuarios.map((u) => <tr key={u.id}><td>{u.nombre}</td><td>{u.usuario}</td><td>{u.correo}</td><td><Pill tone={u.estado === 'INACTIVO' ? 'neutral' : 'good'}>{u.estado ?? 'ACTIVO'}</Pill></td></tr>)}</tbody>
          </table>
        </div>
      )}
      {abierto && (
        <CatalogFormDrawer kind="companyUser" editing={false} busy={busy} message={error} messageTone="error" onDismissMessage={() => setError('')} onClose={() => setAbierto(false)} onSubmit={guardar}>
          <div className="request-drawer-grid">
            {campo('nombreCompleto', 'Nombre completo', { minLength: 3 })}
            <label className="request-drawer-field"><span>Tipo de documento<b> *</b></span>
              <select required value={form.idTipoIdentificacion} onChange={(e) => setForm((c) => ({ ...c, idTipoIdentificacion: e.target.value }))}>
                <option value="">Selecciona</option>
                {identificationTypes.map((t) => <option key={t.id} value={t.id}>{t.sigla} - {t.descripcion}</option>)}
              </select>
            </label>
            {campo('identificacion', 'Identificación', { minLength: 4 })}
            {campo('telefono', 'Teléfono', { type: 'tel', minLength: 5 })}
            {campo('correo', 'Correo', { type: 'email' })}
            {campo('nombreUsuario', 'Usuario', { minLength: 3, autoComplete: 'off' })}
            {campo('contrasena', 'Contraseña (mín. 8)', { type: 'password', minLength: 8, autoComplete: 'new-password' })}
          </div>
        </CatalogFormDrawer>
      )}
    </div>
  );
};
