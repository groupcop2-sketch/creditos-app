import React, { useEffect, useMemo, useState } from 'react';
import { Download, FileUp, Pencil, Plus, UserCheck, UserX } from 'lucide-react';
import { api, type EmpleadoEmpresaRow, type EmployeeCatalogs, type EmpresaRow, type IdentificationTypeRow } from '../../api';
import type { FeedbackTone } from '../../FeedbackAlert';
import { CatalogFormDrawer } from '../creditos/CatalogFormDrawer';
import { leerArchivo } from '../recaudo/recaudo.api';
import { descargar, EmpresaSelect, errorMsg, Pill, type Notify } from '../recaudo/recaudo.shared';

type Props = {
  token: string;
  notify: Notify;
  empresas: EmpresaRow[];
  empresaId: number | null;
  onEmpresa: (id: number) => void;
  identificationTypes: IdentificationTypeRow[];
  catalogs: EmployeeCatalogs;
  puedeEditar: boolean;
  puedeCargar: boolean;
  /** The company list shows the number of employees. */
  onChanged: () => void;
};

const VACIO = {
  idTipoIdentificacion: '', identificacion: '', primerNombre: '', segundoNombre: '', primerApellido: '', segundoApellido: '', correo: '', telefono: '',
  cargo: '', idTipoContrato: '', salario: '', neto: '', fechaIngreso: '', idBanco: '', idTipoCuenta: '', cuentaNomina: '', idEstadoCivil: '', personasCargo: '', idTipoVivienda: ''
};
type Form = typeof VACIO;
const NUMERICOS = ['idTipoIdentificacion', 'idTipoContrato', 'salario', 'neto', 'idBanco', 'idTipoCuenta', 'idEstadoCivil', 'personasCargo', 'idTipoVivienda'];
const PLANTILLA = 'identificacion;primerNombre;segundoNombre;primerApellido;segundoApellido;correo;telefono;cargo;salario;neto;cuentaNomina;fechaIngreso';

/** Empty text becomes null and numeric fields become numbers, as the API expects. */
const toBody = (values: Record<string, string>) =>
  Object.fromEntries(Object.entries(values).map(([k, v]) => [k, !v ? null : NUMERICOS.includes(k) ? Number(v) : v]));

function parseCsv(texto: string) {
  const [encabezado, ...filas] = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const sep = (encabezado ?? '').includes(';') ? ';' : ',';
  const celdas = (l: string) => l.split(sep).map((c) => c.trim().replace(/^"|"$/g, ''));
  const headers = celdas(encabezado ?? '');
  return filas.map((fila) => {
    const item = Object.fromEntries(celdas(fila).slice(0, headers.length).map((v, i) => [headers[i], v]));
    const { tieneEmbargos, ...resto } = item;
    return { ...toBody(resto), ...(tieneEmbargos ? { tieneEmbargos: /^(true|1|si|sí|s)$/i.test(tieneEmbargos) } : {}) };
  });
}

/** Employees of one company: search, create, edit, deactivate and bulk load. */
export const EmpleadosEmpresaPanel: React.FC<Props> = ({ token, notify, empresas, empresaId, onEmpresa, identificationTypes, catalogs, puedeEditar, puedeCargar, onChanged }) => {
  const [empleados, setEmpleados] = useState<EmpleadoEmpresaRow[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [estado, setEstado] = useState<'ACTIVO' | 'INACTIVO' | ''>('ACTIVO');
  const [editando, setEditando] = useState<EmpleadoEmpresaRow | 'nuevo' | null>(null);
  const [form, setForm] = useState<Form>(VACIO);
  const [embargos, setEmbargos] = useState(false);
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; tono: FeedbackTone }>({ texto: '', tono: 'error' });

  const cargar = async (id: number) => setEmpleados(await api.listEmpleadosEmpresa(token, id));
  useEffect(() => {
    let vigente = true;
    setEmpleados([]);
    if (empresaId) {
      api.listEmpleadosEmpresa(token, empresaId)
        .then((rows) => { if (vigente) setEmpleados(rows); })
        .catch((e) => notify(errorMsg(e, 'No se pudieron cargar los empleados'), 'error'));
    }
    return () => { vigente = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, empresaId]);

  const inactivo = (e: EmpleadoEmpresaRow) => e.estado === 'INACTIVO';
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return empleados.filter((e) => (!estado || inactivo(e) === (estado === 'INACTIVO')) &&
      (!q || `${e.identificacion} ${e.nombreCompleto} ${e.cargo ?? ''}`.toLowerCase().includes(q)));
  }, [empleados, busqueda, estado]);
  const inactivos = empleados.filter(inactivo).length;

  const abrir = (e: EmpleadoEmpresaRow | 'nuevo') => {
    setAviso({ texto: '', tono: 'error' });
    setForm(e === 'nuevo' ? VACIO : Object.fromEntries(Object.keys(VACIO).map((k) => {
      const v = e[k as keyof Form];
      return [k, v == null ? '' : k === 'fechaIngreso' ? String(v).slice(0, 10) : String(v)];
    })) as Form);
    setEmbargos(e !== 'nuevo' && e.tieneEmbargos);
    setEditando(e);
  };

  const guardar = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!empresaId || !editando) return;
    setBusy(true);
    try {
      const body = { ...toBody(form), tieneEmbargos: embargos };
      if (editando === 'nuevo') await api.createEmpleadoEmpresa(token, empresaId, body);
      else await api.updateEmpleadoEmpresa(token, empresaId, editando.id, body);
      await cargar(empresaId);
      setEditando(null);
      notify(editando === 'nuevo' ? 'Empleado creado' : 'Empleado actualizado', 'success');
      onChanged();
    } catch (e) {
      setAviso({ texto: errorMsg(e, 'No se pudo guardar el empleado'), tono: 'error' });
    } finally {
      setBusy(false);
    }
  };

  const cambiarEstado = async (e: EmpleadoEmpresaRow) => {
    if (!empresaId) return;
    const activo = inactivo(e);
    setBusy(true);
    try {
      const r = await api.updateEmpleadoEstado(token, empresaId, e.id, activo);
      await cargar(empresaId);
      if (!activo && r.creditosConSaldo) notify(`${e.nombreCompleto} quedó inactivo y tiene ${r.creditosConSaldo} crédito(s) con saldo. Traslada el crédito a otra pagaduría o a cobro directo desde su detalle.`, 'warning');
      else notify(`${e.nombreCompleto} quedó ${activo ? 'activo' : 'inactivo'}`, 'success');
    } catch (err) {
      notify(errorMsg(err, 'No se pudo cambiar el estado'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const cargarArchivo = async (file: File | undefined) => {
    if (!file || !empresaId) return;
    setBusy(true);
    try {
      const filas = parseCsv(await leerArchivo(file));
      if (!filas.length) throw new Error('El archivo no tiene empleados');
      const r = await api.bulkCreateEmpleadosEmpresa(token, empresaId, filas);
      await cargar(empresaId);
      notify(`${r.total} empleados cargados`, 'success');
      onChanged();
    } catch (e) {
      notify(errorMsg(e, 'No se pudo cargar el archivo'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const campo = (k: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="request-drawer-field"><span>{label}{props.required && <b> *</b>}</span><input {...props} value={form[k]} onChange={(e) => setForm((c) => ({ ...c, [k]: e.target.value }))} /></label>
  );
  const lista = (k: keyof Form, label: string, items: Array<{ id: number; nombre: string }>) => (
    <label className="request-drawer-field"><span>{label}</span>
      <select value={form[k]} onChange={(e) => setForm((c) => ({ ...c, [k]: e.target.value }))}>
        <option value="">Sin definir</option>
        {items.map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
      </select>
    </label>
  );

  return (
    <div className="rec-stack">
      <section className="rec-panel">
        <div className="rec-actions">
          <h2 className="rec-spacer">Empleados de la pagaduría</h2>
          {puedeCargar && (
            <>
              <button type="button" className="rec-btn link" onClick={() => descargar(new Blob(['\uFEFF' + PLANTILLA + '\r\n'], { type: 'text/csv' }), 'plantilla-empleados.csv')}><Download size={15} aria-hidden="true" /> Plantilla CSV</button>
              <label className="rec-file">
                <span className="rec-btn"><FileUp size={15} aria-hidden="true" /> Cargar Excel o CSV</span>
                <input type="file" aria-label="Cargar empleados desde un Excel o CSV" accept=".csv,text/csv,.xls,.xlsx" disabled={!empresaId || busy} onChange={(e) => { void cargarArchivo(e.target.files?.[0]); e.target.value = ''; }} />
              </label>
            </>
          )}
          {puedeEditar && <button type="button" className="rec-btn primary" disabled={!empresaId} onClick={() => abrir('nuevo')}><Plus size={15} aria-hidden="true" /> Nuevo empleado</button>}
        </div>
        <div className="rec-form-grid">
          <EmpresaSelect id="empleados-empresa" value={empresaId ? { id: empresaId } : null} onChange={onEmpresa} empresas={empresas.map((e) => ({ id: e.id, nombre: e.razonSocial }))} />
          <label className="rec-field"><span>Buscar</span><input type="search" placeholder="Nombre, identificación o cargo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
          <label className="rec-field"><span>Estado</span>
            <select value={estado} onChange={(e) => setEstado(e.target.value as typeof estado)}>
              <option value="ACTIVO">Activos ({empleados.length - inactivos})</option>
              <option value="INACTIVO">Inactivos ({inactivos})</option>
              <option value="">Todos ({empleados.length})</option>
            </select>
          </label>
        </div>
      </section>

      <section className="rec-panel flush">
        <div className="rec-tscroll">
          <table className="rec-table">
            <thead><tr><th>Empleado</th><th>Cargo</th><th>Contacto</th><th className="num">Salario</th><th className="num">Neto (le llega)</th><th>Cuenta de nómina</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {!visibles.length && <tr><td colSpan={8} className="muted-note">{!empresaId ? 'Selecciona una empresa.' : empleados.length ? 'Ningún empleado coincide con el filtro.' : 'Esta empresa todavía no tiene empleados.'}</td></tr>}
              {visibles.map((e) => (
                <tr key={e.id}>
                  <td><strong>{e.nombreCompleto}</strong><small>{e.identificacion}</small></td>
                  <td>{e.cargo ?? '—'}{e.tipoContrato && <small>{e.tipoContrato}</small>}</td>
                  <td>{e.telefono ?? '—'}{e.correo && <small>{e.correo}</small>}</td>
                  <td className="num">{e.salario == null ? '—' : `$ ${Math.round(Number(e.salario)).toLocaleString('es-CO')}`}{e.tieneEmbargos && <small>Con embargos</small>}</td>
                  <td className="num">{e.neto == null ? '—' : `$ ${Math.round(Number(e.neto)).toLocaleString('es-CO')}`}</td>
                  <td>{e.cuentaNomina ?? '—'}{e.banco && <small>{e.banco}</small>}</td>
                  <td><Pill tone={inactivo(e) ? 'neutral' : 'good'}>{inactivo(e) ? 'Inactivo' : 'Activo'}</Pill></td>
                  <td>{puedeEditar && <div className="rec-row-actions">
                    <button type="button" className="rec-btn link" disabled={busy} onClick={() => abrir(e)}><Pencil size={14} aria-hidden="true" /> Editar</button>
                    <button type="button" className={`rec-btn link ${inactivo(e) ? '' : 'danger'}`} disabled={busy} onClick={() => void cambiarEstado(e)}>
                      {inactivo(e) ? <><UserCheck size={14} aria-hidden="true" /> Reactivar</> : <><UserX size={14} aria-hidden="true" /> Inactivar</>}
                    </button>
                  </div>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editando && (
        <CatalogFormDrawer kind="employee" editing={editando !== 'nuevo'} busy={busy} message={aviso.texto} messageTone={aviso.tono}
          onDismissMessage={() => setAviso((c) => ({ ...c, texto: '' }))} onClose={() => setEditando(null)} onSubmit={guardar}>
          <h3 className="drawer-group">Datos personales</h3>
          <div className="request-drawer-grid">
            {lista('idTipoIdentificacion', 'Tipo de documento', identificationTypes.map((t) => ({ id: t.id, nombre: `${t.sigla} - ${t.descripcion}` })))}
            {campo('identificacion', 'Identificación', { required: true, inputMode: 'numeric' })}
            {campo('primerNombre', 'Primer nombre', { required: true })}
            {campo('segundoNombre', 'Segundo nombre')}
            {campo('primerApellido', 'Primer apellido')}
            {campo('segundoApellido', 'Segundo apellido')}
            {campo('correo', 'Correo', { type: 'email' })}
            {campo('telefono', 'Teléfono', { type: 'tel' })}
          </div>
          <h3 className="drawer-group">Información laboral</h3>
          <div className="request-drawer-grid">
            <label className="request-drawer-field"><span>Cargo</span>
              <select value={form.cargo} onChange={(e) => setForm((c) => ({ ...c, cargo: e.target.value }))}>
                <option value="">Sin definir</option>
                {/* Employees loaded from a CSV may have a job title outside the catalog: keep it. */}
                {form.cargo && !catalogs.cargos.some((c) => c.nombre === form.cargo) && <option value={form.cargo}>{form.cargo}</option>}
                {catalogs.cargos.map((c) => <option key={c.id} value={c.nombre}>{c.nombre}</option>)}
              </select>
            </label>
            {lista('idTipoContrato', 'Tipo de contrato', catalogs.tiposContrato)}
            {campo('salario', 'Salario', { type: 'number', min: 0, step: 'any' })}
            {campo('neto', 'Neto que le llega', { type: 'number', min: 0, step: 'any' })}
            {campo('fechaIngreso', 'Fecha de ingreso', { type: 'date' })}
            <label className="inline-check"><input type="checkbox" checked={embargos} onChange={(e) => setEmbargos(e.target.checked)} /> Tiene embargos</label>
          </div>
          <h3 className="drawer-group">Banco y hogar</h3>
          <div className="request-drawer-grid">
            {lista('idBanco', 'Banco', catalogs.bancos)}
            {lista('idTipoCuenta', 'Tipo de cuenta', catalogs.tiposCuenta)}
            {campo('cuentaNomina', 'Cuenta de nómina')}
            {lista('idEstadoCivil', 'Estado civil', catalogs.estadosCivil)}
            {campo('personasCargo', 'Personas a cargo', { type: 'number', min: 0, step: 1 })}
            {lista('idTipoVivienda', 'Tipo de vivienda', catalogs.tiposVivienda)}
          </div>
        </CatalogFormDrawer>
      )}
    </div>
  );
};
