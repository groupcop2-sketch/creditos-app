import React, { useState } from 'react';
import { api, type ComercialRow } from '../../api';
import { CatalogFormDrawer } from '../creditos/CatalogFormDrawer';
import { errorMsg } from '../recaudo/recaudo.shared';

/** Login for an existing seller; the rest of the data comes from the seller record. */
export const UsuarioVendedorDrawer: React.FC<{ token: string; vendedor: ComercialRow; onClose: () => void; onCreado: () => void }> = ({ token, vendedor, onClose, onCreado }) => {
  const [form, setForm] = useState({ nombreUsuario: '', contrasena: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await api.createUsuarioVendedor(token, vendedor.id, form);
      onCreado();
    } catch (e) {
      setError(errorMsg(e, 'No se pudo crear el usuario'));
      setBusy(false);
    }
  };
  return (
    <CatalogFormDrawer kind="sellerUser" editing={false} busy={busy} message={error} messageTone="error" onDismissMessage={() => setError('')} onClose={onClose} onSubmit={guardar}>
      <p><strong>{vendedor.nombreCompleto}</strong> · {vendedor.codigoVendedor}<br />{vendedor.correo}</p>
      <div className="request-drawer-grid">
        <label className="request-drawer-field"><span>Usuario<b> *</b></span><input required minLength={3} maxLength={80} autoComplete="off" value={form.nombreUsuario} onChange={(e) => setForm((c) => ({ ...c, nombreUsuario: e.target.value }))} /></label>
        <label className="request-drawer-field"><span>Contraseña (mín. 8)<b> *</b></span><input required type="password" minLength={8} autoComplete="new-password" value={form.contrasena} onChange={(e) => setForm((c) => ({ ...c, contrasena: e.target.value }))} /></label>
      </div>
    </CatalogFormDrawer>
  );
};
