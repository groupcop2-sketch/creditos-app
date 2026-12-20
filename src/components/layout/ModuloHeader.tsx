import React from 'react';
import { Plus } from 'lucide-react';

/** Title of a module screen, same look as Solicitudes. */
export const ModuloHeader: React.FC<{ titulo: string; descripcion: string; accion?: { texto: string; onClick: () => void } }> = ({ titulo, descripcion, accion }) => (
  <header className="requests-heading">
    <div><h1>{titulo}</h1><p>{descripcion}</p></div>
    {accion && <button type="button" className="requests-button" onClick={accion.onClick}><Plus size={16} aria-hidden="true" />{accion.texto}</button>}
  </header>
);

/** Section tabs of a module, in the order of `tabs`. */
export function ModuloTabs<T extends string>({ tabs, valor, onChange }: { tabs: Partial<Record<T, string>>; valor: T; onChange: (tab: T) => void }) {
  return (
    <div className="config-tabs">
      {(Object.entries(tabs) as Array<[T, string]>).map(([tab, texto]) => (
        <button key={tab} type="button" className={valor === tab ? 'tab-button active' : 'tab-button'} aria-pressed={valor === tab} onClick={() => onChange(tab)}>{texto}</button>
      ))}
    </div>
  );
}
