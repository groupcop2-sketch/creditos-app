import React, { useEffect, useState } from 'react';
import type { Notify } from '../recaudo/recaudo.shared';
import type { ContabilidadTab } from '../layout/AppSidebar';
import { CierreTab } from './CierreTab';
import { ComprobantesTab } from './ComprobantesTab';
import { ConfiguracionTab } from './ConfiguracionTab';
import { IntegracionTab } from './IntegracionTab';
import { BalanceComprobacion, LibroDiario, LibroMayor } from './LibrosTab';
import { PlanCuentasView } from './PlanCuentasView';
import { TesoreriaTab } from './TesoreriaTab';

type Props = { token: string; notify: Notify; permisos: string[]; tab: ContabilidadTab; onTab: (tab: ContabilidadTab) => void };

/** Módulo de contabilidad: cada submódulo se elige en el menú lateral. Todos exigen contabilidad:read; las acciones, su permiso propio. */
export const ContabilidadView: React.FC<Props> = ({ token, notify, permisos, tab, onTab }) => {
  const [comprobante, setComprobante] = useState<{ id: number } | null>(null);
  const puede = (p: string) => permisos.includes(p);
  // Al salir de Comprobantes se olvida el comprobante abierto desde otro submódulo
  useEffect(() => { if (tab !== 'comprobantes') setComprobante(null); }, [tab]);
  const abrirComprobante = (id: number) => { setComprobante({ id }); onTab('comprobantes'); };
  return (
    <div className="rec">
      {tab === 'comprobantes' && <ComprobantesTab key={comprobante?.id ?? 0} token={token} notify={notify} puedeRegistrar={puede('contabilidad:comprobantes')} inicial={comprobante?.id} />}
      {tab === 'tesoreria' && <TesoreriaTab token={token} notify={notify} puedeOperar={puede('contabilidad:comprobantes')} abrirComprobante={abrirComprobante} />}
      {tab === 'diario' && <LibroDiario token={token} />}
      {tab === 'mayor' && <LibroMayor token={token} />}
      {tab === 'balance' && <BalanceComprobacion token={token} />}
      {tab === 'cierre' && <CierreTab token={token} notify={notify} puedeConfigurar={puede('contabilidad:configuracion')} abrirComprobante={abrirComprobante} />}
      {tab === 'plan' && <PlanCuentasView token={token} notify={notify} puedeEditar={puede('contabilidad:plan-cuentas')} />}
      {tab === 'integracion' && <IntegracionTab token={token} notify={notify} puedeConfigurar={puede('contabilidad:configuracion')} abrirComprobante={abrirComprobante} />}
      {tab === 'configuracion' && <ConfiguracionTab token={token} notify={notify} puedeConfigurar={puede('contabilidad:configuracion')} />}
    </div>
  );
};
