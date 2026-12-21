import { useEffect, useId, useRef, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Calculator, ClipboardList, Save, Settings2, Users, X } from 'lucide-react';
import { FeedbackAlert, type FeedbackTone } from '../../FeedbackAlert';

export function CatalogSectionHeader({ title, description, kind = 'info' }: { title: string; description: string; kind?: 'info' | 'calculation' | 'additional' }) {
  const Icon = kind === 'calculation' ? Calculator : kind === 'additional' ? Users : ClipboardList;
  return <div className="catalog-section-heading"><span><Icon size={20} /></span><div><h3>{title}</h3><p>{description}</p></div></div>;
}
type Props = { kind: 'attribute' | 'formula' | 'agreement' | 'document' | 'parametro' | 'employee' | 'companyUser' | 'sellerUser' | 'user' | 'cuenta'; editing: boolean; busy: boolean; children: ReactNode; message: string; messageTone: FeedbackTone; onDismissMessage: () => void; onClose: () => void; onSubmit: (event: FormEvent) => void };
export function CatalogFormDrawer({ kind, editing, busy, children, message, messageTone, onDismissMessage, onClose, onSubmit }: Props) {
  const id = useId(); const panel = useRef<HTMLDivElement>(null); const close = useRef<HTMLButtonElement>(null);
  useEffect(() => { const previous = document.activeElement as HTMLElement | null; const overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; close.current?.focus(); return () => { document.body.style.overflow = overflow; previous?.focus(); }; }, []);
  useEffect(() => { const listener = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !busy) { event.preventDefault(); onClose(); }
    if (event.key !== 'Tab') return;
    const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)') ?? []).filter((element) => element.getClientRects().length > 0);
    const first = controls[0]; const last = controls.at(-1);
    if (!first) { event.preventDefault(); panel.current?.focus(); return; }
    if (event.shiftKey && (document.activeElement === first || !panel.current?.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !panel.current?.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  }; document.addEventListener('keydown', listener); return () => document.removeEventListener('keydown', listener); }, [busy, onClose]);
  const titles = {
    agreement: { title: editing ? 'Editar convenio' : 'Agregar convenio', description: 'Selecciona una empresa pagadora y configura su convenio con el producto.', action: 'Guardar convenio' },
    attribute: { title: editing ? 'Editar atributo maestro' : 'Registrar atributo maestro', description: 'Define un atributo del catálogo con su fórmula, cálculo y configuración general.', action: 'Guardar atributo' },
    formula: { title: editing ? 'Editar fórmula de cálculo' : 'Crear nueva fórmula de cálculo', description: 'Define y parametriza los tipos de fórmulas utilizados en la liquidación de créditos y atributos.', action: 'Guardar fórmula' },
    cuenta: { title: editing ? 'Editar cuenta' : 'Nueva cuenta auxiliar', description: editing ? 'Ajusta los controles de la cuenta. Las cuentas del PUC conservan el nombre y la naturaleza del decreto.' : 'Crea una auxiliar debajo de una subcuenta del PUC o de otra auxiliar.', action: editing ? 'Guardar cambios' : 'Crear cuenta' },
    parametro: { title: editing ? 'Editar vigencia' : 'Nueva vigencia', description: 'Valor y fechas en que aplica. El sistema revisa que no se cruce con otras vigencias.', action: 'Guardar vigencia' },
    employee: { title: editing ? 'Editar empleado' : 'Nuevo empleado', description: 'Datos personales, laborales y bancarios del empleado.', action: 'Guardar empleado' },
    companyUser: { title: 'Crear usuario de la empresa', description: 'Con este acceso la empresa solo puede reportar los pagos de sus empleados.', action: 'Crear usuario' },
    sellerUser: { title: 'Crear usuario del vendedor', description: 'Con este acceso el vendedor solo puede consultar el estado de sus créditos.', action: 'Crear usuario' },
    user: { title: editing ? 'Editar usuario' : 'Nuevo usuario', description: 'Datos, acceso, roles y líneas de negocio de quien entra al sistema.', action: 'Guardar usuario' },
    document: { title: editing ? 'Editar documento del producto' : 'Asignar documento al producto', description: 'Selecciona un documento de la biblioteca y define prioridad, alcance y requisitos.', action: 'Guardar documento' }
  } as const;
  const meta = titles[kind];
  return createPortal(<div className="request-drawer-overlay"><div className={`request-drawer catalog-form-drawer ${kind}`} role="dialog" aria-modal="true" aria-labelledby={`${id}-title`} ref={panel} tabIndex={-1}>
    <header className="request-drawer-heading"><div><h2 id={`${id}-title`}>{meta.title}</h2><p>{meta.description}</p></div><button ref={close} type="button" className="request-drawer-close" disabled={busy} aria-label="Cerrar formulario del catálogo" onClick={onClose}><X size={18} /></button></header>
    <form className="request-drawer-form" onSubmit={onSubmit}><div className="request-drawer-content"><FeedbackAlert message={message} tone={messageTone} onDismiss={onDismissMessage} /><fieldset disabled={busy}>{children}</fieldset></div><footer className="request-drawer-footer"><button type="button" className="requests-button secondary" disabled={busy} onClick={onClose}>Cancelar</button><button type="submit" className="requests-button" disabled={busy}><Save size={15} />{busy ? 'Guardando…' : meta.action}</button></footer></form>
  </div></div>, document.body);
}
