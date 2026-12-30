import React, { useMemo, useState } from 'react';
import { Pencil, Power } from 'lucide-react';
import type { EmpresaRow } from '../../api';
import { iniciales } from '../../branding';
import { Pill } from '../recaudo/recaudo.shared';

type Props = {
  empresas: EmpresaRow[];
  empresa: EmpresaRow | null;
  onSelect: (id: number) => void;
  onEditar: (empresa: EmpresaRow) => void;
  /** Without it the user may not activate or deactivate. */
  onEstado?: (empresa: EmpresaRow) => void;
  formatMoney: (value?: number | null) => string;
  formatDate: (value?: string | null) => string;
  /** Extra sections of the selected company. */
  children?: React.ReactNode;
};

const inactiva = (e: EmpresaRow) => e.estado === 'INACTIVO';
const unir = (...partes: Array<string | null | undefined>) => partes.filter(Boolean).join(' ');

/** Company list with search and the file of the selected one. */
export const DirectorioEmpresas: React.FC<Props> = ({ empresas, empresa, onSelect, onEditar, onEstado, formatMoney, formatDate, children }) => {
  const [busqueda, setBusqueda] = useState('');
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q ? empresas.filter((e) => `${e.razonSocial} ${e.nit} ${e.codigo ?? ''}`.toLowerCase().includes(q)) : empresas;
  }, [empresas, busqueda]);

  const monto = (v: EmpresaRow['capitalSociedad']) => (typeof v === 'number' ? formatMoney(v) : v);
  const secciones: Array<[string, Array<[string, React.ReactNode]>]> = empresa ? [
    ['Información general', [
      ['NIT', empresa.nit],
      ['Código', empresa.codigo],
      ['Naturaleza', empresa.naturaleza],
      ['Vendedor / Asesor', empresa.vendedor],
      ['Correo', empresa.correo],
      ['Teléfono', empresa.telefono],
      ['Dirección', empresa.direccionCompuesta ?? empresa.domicilio]
    ]],
    ['Contactos', [
      ['Representante legal', empresa.representanteLegal],
      ['Documento del representante', unir(empresa.tipoIdentificacionRepresentante, empresa.identificacionRepresentante)],
      ['Contacto', unir(empresa.contactoNombre, empresa.contactoCargo && `(${empresa.contactoCargo})`)],
      ['Correo del contacto', empresa.contactoCorreo],
      ['Teléfono del contacto', empresa.contactoTelefono]
    ]],
    ['Información financiera y Cámara de Comercio', [
      ['Fecha de constitución', formatDate(empresa.fechaConstitucion)],
      ['Capital de sociedad', monto(empresa.capitalSociedad)],
      ['Fecha de venta', formatDate(empresa.fechaVenta)],
      ['Ventas a la fecha', monto(empresa.ventasFecha)],
      ['Cámara de Comercio', unir(empresa.camaraNumero, empresa.camaraNumero && empresa.camaraCiudad && `(${empresa.camaraCiudad})`)]
    ]]
  ] : [];

  return (
    <div className="dir-grid">
      <aside className="rec-panel dir-lista">
        <div className="rec-actions">
          <h2 className="rec-spacer">Pagadurías</h2>
          <span className="rec-hint">{visibles.length === empresas.length ? empresas.length : `${visibles.length} de ${empresas.length}`}</span>
        </div>
        <label className="rec-field"><span>Buscar</span><input type="search" placeholder="Nombre, NIT o código" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
        <div className="dir-filas">
          {!visibles.length && <p className="rec-hint">{empresas.length ? 'Ninguna empresa coincide con la búsqueda.' : 'Todavía no hay empresas.'}</p>}
          {visibles.map((e) => (
            <button key={e.id} type="button" className={`dir-fila ${empresa?.id === e.id ? 'active' : ''}`} aria-pressed={empresa?.id === e.id} onClick={() => onSelect(e.id)}>
              <i className="dir-avatar" aria-hidden="true">{iniciales(e.razonSocial)}</i>
              <span><strong>{e.razonSocial}</strong><small>NIT {e.nit} · {e.empleados} {Number(e.empleados) === 1 ? 'empleado' : 'empleados'}</small></span>
              {inactiva(e) && <Pill tone="neutral">Inactiva</Pill>}
            </button>
          ))}
        </div>
      </aside>

      {!empresa ? (
        <section className="rec-panel rec-empty"><p>Selecciona una empresa para ver su información.</p></section>
      ) : (
        <section className="rec-panel flush">
          <header className="dir-cabecera">
            <i className="dir-avatar grande" aria-hidden="true">{iniciales(empresa.razonSocial)}</i>
            <div>
              <h2>{empresa.razonSocial}</h2>
              <p><Pill tone={inactiva(empresa) ? 'neutral' : 'good'}>{inactiva(empresa) ? 'Inactiva' : 'Activa'}</Pill> <span className="rec-hint">{empresa.empleados} {Number(empresa.empleados) === 1 ? 'empleado' : 'empleados'}</span></p>
            </div>
            <div className="rec-actions">
              {onEstado && <button type="button" className={`rec-btn ${inactiva(empresa) ? '' : 'danger'}`} onClick={() => onEstado(empresa)}><Power size={15} aria-hidden="true" /> {inactiva(empresa) ? 'Reactivar' : 'Inactivar'}</button>}
              <button type="button" className="rec-btn primary" onClick={() => onEditar(empresa)}><Pencil size={15} aria-hidden="true" /> Editar empresa</button>
            </div>
          </header>
          {secciones.map(([titulo, datos]) => (
            <div key={titulo} className="dir-seccion">
              <h3>{titulo}</h3>
              <dl>{datos.map(([label, valor]) => <div key={label}><dt>{label}</dt><dd>{!valor || valor === '-' ? '—' : valor}</dd></div>)}</dl>
            </div>
          ))}
          {children}
        </section>
      )}
    </div>
  );
};
