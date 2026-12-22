import React, { useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, UserCheck, Users, UserX } from 'lucide-react';
import { api, type IdentificationTypeRow, type LineaNegocio, type RoleRow, type UserRow } from '../api';
import type { FeedbackTone } from '../FeedbackAlert';
import { iniciales } from '../branding';
import { CatalogFormDrawer } from './creditos/CatalogFormDrawer';
import { errorMsg, Pill, type Notify } from './recaudo/recaudo.shared';

type Props = {
  token: string;
  notify: Notify;
  usuarioActual: number;
  roles: RoleRow[];
  lineas: LineaNegocio[];
  identificationTypes: IdentificationTypeRow[];
  /** Permissions of the logged-in user. */
  permisos: string[];
};

const VACIO = {
  idTipoIdentificacion: '', identificacion: '', primerNombre: '', segundoNombre: '', primerApellido: '', segundoApellido: '',
  correo: '', telefono: '', nombreUsuario: '', contrasena: ''
};
type Form = typeof VACIO;
const activo = (u: UserRow) => u.estado.toLowerCase() === 'activo';
const alternar = (lista: number[], id: number) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]);

/** System users: create, edit, change password, deactivate, delete, and assign roles and business lines. */
export const UsuariosView: React.FC<Props> = ({ token, notify, usuarioActual, roles, lineas, identificationTypes, permisos }) => {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<'TODOS' | 'ACTIVOS' | 'INACTIVOS'>('TODOS');
  const [editando, setEditando] = useState<UserRow | 'nuevo' | null>(null);
  const [form, setForm] = useState<Form>(VACIO);
  const [roleIds, setRoleIds] = useState<number[]>([]);
  const [lineaIds, setLineaIds] = useState<number[]>([]);
  const [asesores, setAsesores] = useState<Awaited<ReturnType<typeof api.listAsesoresUsuarios>>>([]);
  const [asesorId, setAsesorId] = useState('');
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; tono: FeedbackTone }>({ texto: '', tono: 'error' });
  const puede = (p: string) => permisos.includes(`usuarios:${p}`);

  const cargar = async () => setUsers(await api.listUsers(token));
  useEffect(() => {
    cargar().catch((e) => notify(errorMsg(e, 'No se pudieron cargar los usuarios'), 'error')).finally(() => setCargando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const activos = users.filter(activo).length;
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return users.filter((u) => (estado === 'TODOS' || activo(u) === (estado === 'ACTIVOS')) &&
      (!q || `${u.nombreCompleto} ${u.nombreUsuario} ${u.correo} ${u.identificacion} ${u.roles.join(' ')}`.toLowerCase().includes(q)));
  }, [users, busqueda, estado]);

  const abrir = async (u: UserRow | 'nuevo') => {
    setAviso({ texto: '', tono: 'error' });
    if (u === 'nuevo') {
      if (puede('assign-roles')) setAsesores(await api.listAsesoresUsuarios(token).catch(() => []));
      setAsesorId('');
      setForm({ ...VACIO, idTipoIdentificacion: String(identificationTypes[0]?.id ?? '') });
      setRoleIds([]);
      setLineaIds([]);
      setEditando(u);
      return;
    }
    setBusy(true);
    try {
      // Loaded before opening: saving must not clear lines that were never shown.
      const [suyas, lista] = puede('assign-roles') ? await Promise.all([api.getLineasUsuario(token, u.id), api.listAsesoresUsuarios(token)]) : [[], []];
      setLineaIds(suyas);
      setAsesores(lista);
      setAsesorId(String(lista.find((a) => a.idUsuario === u.id)?.id ?? ''));
      setForm({
        idTipoIdentificacion: String(u.idTipoIdentificacion), identificacion: u.identificacion, primerNombre: u.primerNombre, segundoNombre: u.segundoNombre ?? '',
        primerApellido: u.primerApellido ?? '', segundoApellido: u.segundoApellido ?? '', correo: u.correo, telefono: u.telefono, nombreUsuario: u.nombreUsuario, contrasena: ''
      });
      setRoleIds(roles.filter((r) => u.roles.includes(r.nombre)).map((r) => r.id));
      setEditando(u);
    } catch (e) {
      notify(errorMsg(e, 'No se pudo abrir el usuario'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editando) return;
    const { contrasena, ...datos } = form;
    let creado = false;
    setBusy(true);
    try {
      if (editando === 'nuevo') {
        const { id } = await api.createUser(token, { ...datos, contrasena, roleIds });
        creado = true;
        if (puede('assign-roles') && lineaIds.length) await api.updateLineasUsuario(token, id, lineaIds);
        if (asesorId) await api.updateAsesorUsuario(token, id, Number(asesorId));
      } else {
        await api.updateUser(token, editando.id, datos);
        if (contrasena) await api.updatePassword(token, editando.id, contrasena);
        if (puede('assign-roles')) {
          await api.updateUserRoles(token, editando.id, roleIds);
          await api.updateAsesorUsuario(token, editando.id, asesorId ? Number(asesorId) : null);
          await api.updateLineasUsuario(token, editando.id, lineaIds);
        }
      }
      setEditando(null);
      notify(editando === 'nuevo' ? 'Usuario creado' : 'Usuario actualizado. Los cambios de acceso se ven cuando vuelva a ingresar.', 'success');
    } catch (e) {
      // The user already exists: closing the form keeps a retry from creating it twice.
      if (creado) {
        setEditando(null);
        notify(`El usuario se creó, pero faltó guardar sus líneas o su asesor: ${errorMsg(e, 'vuelve a intentarlo desde Editar')}`, 'warning');
      } else setAviso({ texto: errorMsg(e, 'No se pudo guardar el usuario'), tono: 'error' });
    } finally {
      await cargar().catch(() => undefined);
      setBusy(false);
    }
  };

  const accion = async (fn: () => Promise<unknown>, ok: string, error: string) => {
    setBusy(true);
    try {
      await fn();
      await cargar();
      notify(ok, 'success');
    } catch (e) {
      notify(errorMsg(e, error), 'error');
    } finally {
      setBusy(false);
    }
  };
  const cambiarEstado = ({ id, roles: _roles, estado: _estado, idEstado: _idEstado, ...datos }: UserRow, activar: boolean) =>
    accion(() => api.updateUser(token, id, { ...datos, activo: activar }), `${datos.nombreCompleto} quedó ${activar ? 'activo' : 'inactivo'}`, 'No se pudo cambiar el estado');
  const eliminar = (u: UserRow) => {
    if (!window.confirm(`¿Eliminar el usuario de ${u.nombreCompleto}? Esta acción no se puede deshacer.`)) return;
    void accion(() => api.deleteUser(token, u.id), 'Usuario eliminado', 'No se pudo eliminar el usuario');
  };

  const campo = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="request-drawer-field"><span>{label}{props.required && <b> *</b>}</span><input {...props} value={form[k]} onChange={(e) => setForm((c) => ({ ...c, [k]: e.target.value }))} /></label>
  );
  const metricas = [
    { label: 'Usuarios', valor: users.length, nota: 'Registrados en el sistema', icon: Users, tono: 'blue' },
    { label: 'Activos', valor: activos, nota: 'Pueden ingresar', icon: UserCheck, tono: 'green' },
    { label: 'Inactivos', valor: users.length - activos, nota: 'Sin acceso', icon: UserX, tono: 'red' }
  ];

  return (
    <div className="credit-requests-view">
      <header className="requests-heading">
        <div><h1>Usuarios</h1><p>Personas que entran al sistema, sus roles y las líneas de negocio que pueden ver.</p></div>
        {puede('create') && <button type="button" className="requests-button" onClick={() => void abrir('nuevo')}><Plus size={16} aria-hidden="true" />Nuevo usuario</button>}
      </header>
      <div className="requests-metrics tres">
        {metricas.map(({ label, valor, nota, icon: Icon, tono }) => (
          <article className="requests-metric" key={label}><span className={`requests-metric-icon ${tono}`}><Icon size={22} aria-hidden="true" /></span><div><span>{label}</span><strong>{valor}</strong><small>{nota}</small></div></article>
        ))}
      </div>
      <section className="requests-filters" aria-label="Filtros de usuarios">
        <label className="requests-search"><Search size={17} aria-hidden="true" /><input aria-label="Buscar usuarios" placeholder="Buscar por nombre, usuario, correo, identificación o rol…" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
        <div className="requests-status-tabs">
          {([['TODOS', 'Todos', users.length], ['ACTIVOS', 'Activos', activos], ['INACTIVOS', 'Inactivos', users.length - activos]] as const).map(([k, texto, n]) => (
            <button key={k} type="button" className={estado === k ? 'selected' : ''} aria-pressed={estado === k} onClick={() => setEstado(k)}>{texto}<span>{n}</span></button>
          ))}
        </div>
      </section>
      <section className="requests-list">
        <div className="requests-list-heading"><div><h2>Listado de usuarios <span>({visibles.length})</span></h2><p>Edita sus datos, cambia su acceso o retíralo.</p></div></div>
        <div className="requests-table-scroll"><table>
          <thead><tr><th>Usuario</th><th>Contacto</th><th>Roles</th><th>Estado</th><th>Acciones</th></tr></thead>
          <tbody>
            {!visibles.length && <tr><td colSpan={5} className="requests-empty"><Users size={30} aria-hidden="true" /><strong>{cargando ? 'Cargando usuarios…' : 'Ningún usuario coincide con el filtro'}</strong></td></tr>}
            {visibles.map((u) => (
              <tr key={u.id}>
                <td><div className="usuario-celda"><span className="roles-avatar" aria-hidden="true">{iniciales(u.nombreCompleto)}</span><span><strong>{u.nombreCompleto}</strong><small>{u.nombreUsuario}</small></span></div></td>
                <td>{u.correo}<small>{u.telefono}</small></td>
                <td><div className="usuario-roles">{u.roles.length ? u.roles.map((r) => <Pill key={r} tone="neutral">{r}</Pill>) : 'Sin roles'}</div></td>
                <td><Pill tone={activo(u) ? 'good' : 'neutral'}>{activo(u) ? 'Activo' : 'Inactivo'}</Pill></td>
                <td>{puede('update') && <div className="rec-row-actions">
                  <button type="button" className="rec-btn link" disabled={busy} onClick={() => void abrir(u)}><Pencil size={14} aria-hidden="true" /> Editar</button>
                  {u.id !== usuarioActual && <>
                    <button type="button" className="rec-btn link" disabled={busy} onClick={() => void cambiarEstado(u, !activo(u))}>{activo(u) ? <><UserX size={14} aria-hidden="true" /> Inactivar</> : <><UserCheck size={14} aria-hidden="true" /> Activar</>}</button>
                    <button type="button" className="rec-btn link danger" disabled={busy} onClick={() => eliminar(u)}><Trash2 size={14} aria-hidden="true" /> Eliminar</button>
                  </>}
                </div>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>

      {editando && (
        <CatalogFormDrawer kind="user" editing={editando !== 'nuevo'} busy={busy} message={aviso.texto} messageTone={aviso.tono}
          onDismissMessage={() => setAviso((c) => ({ ...c, texto: '' }))} onClose={() => setEditando(null)} onSubmit={guardar}>
          <h3 className="drawer-group">Datos personales</h3>
          <div className="request-drawer-grid">
            <label className="request-drawer-field"><span>Tipo de documento<b> *</b></span>
              <select required value={form.idTipoIdentificacion} onChange={(e) => setForm((c) => ({ ...c, idTipoIdentificacion: e.target.value }))}>
                <option value="">Selecciona…</option>
                {identificationTypes.map((t) => <option key={t.id} value={t.id}>{t.sigla} - {t.descripcion}</option>)}
              </select>
            </label>
            {campo('identificacion', 'Identificación', { required: true, minLength: 4 })}
            {campo('primerNombre', 'Primer nombre', { required: true })}
            {campo('segundoNombre', 'Segundo nombre')}
            {campo('primerApellido', 'Primer apellido')}
            {campo('segundoApellido', 'Segundo apellido')}
            {campo('correo', 'Correo', { required: true, type: 'email' })}
            {campo('telefono', 'Teléfono', { required: true, type: 'tel', minLength: 5 })}
          </div>
          <h3 className="drawer-group">Acceso</h3>
          <div className="request-drawer-grid">
            {campo('nombreUsuario', 'Nombre de usuario', { required: true, minLength: 3, autoComplete: 'off' })}
            {(editando === 'nuevo' || puede('change-password')) && campo('contrasena', editando === 'nuevo' ? 'Contraseña' : 'Contraseña nueva', { type: 'password', minLength: 8, autoComplete: 'new-password', required: editando === 'nuevo', placeholder: editando === 'nuevo' ? 'Mínimo 8 caracteres' : 'Vacío = no cambia' })}
          </div>
          {(editando === 'nuevo' || puede('assign-roles')) && <>
            <h3 className="drawer-group">Roles</h3>
            <div className="check-stack dos">
              {roles.map((r) => <label key={r.id} className="compact-check"><input type="checkbox" checked={roleIds.includes(r.id)} onChange={() => setRoleIds((l) => alternar(l, r.id))} /><span>{r.nombre}</span></label>)}
            </div>
          </>}
          {puede('assign-roles') && <>
            <h3 className="drawer-group">Asesor comercial</h3>
            <p className="muted-note">Al asociarlo, el usuario verá los créditos de este asesor. Si además tiene otros roles (p. ej. administrador), al ingresar elegirá con qué perfil entrar.</p>
            <label className="request-drawer-field"><span>Asesor asociado</span>
              <select value={asesorId} onChange={(e) => setAsesorId(e.target.value)}>
                <option value="">Ninguno</option>
                {asesores.map((a) => {
                  const ocupado = a.idUsuario !== null && (editando === 'nuevo' || a.idUsuario !== editando.id);
                  return <option key={a.id} value={a.id} disabled={ocupado}>{a.nombre}{a.codigo ? ` (${a.codigo})` : ''}{ocupado ? ' · ya tiene usuario' : ''}</option>;
                })}
              </select>
            </label>
            <h3 className="drawer-group">Líneas de negocio</h3>
            <p className="muted-note">Sin ninguna marcada, el usuario ve todas las líneas.</p>
            <div className="check-stack dos">
              {lineas.map((l) => <label key={l.id} className="compact-check"><input type="checkbox" checked={lineaIds.includes(l.id)} onChange={() => setLineaIds((x) => alternar(x, l.id))} /><span>{l.nombre}</span></label>)}
            </div>
          </>}
        </CatalogFormDrawer>
      )}
    </div>
  );
};
