import React, { useEffect, useState } from 'react';
import { BarChart3, BookOpen, BookText, Briefcase, Building2, Calculator, ChevronRight, ClipboardList, Clock, CreditCard, Crown, Database, Files, FileText, GitBranch, HandCoins, Handshake, Landmark, LayoutDashboard, ListTree, Lock, PhoneCall, Scale, Wallet, UserCheck, Package, PenLine, Percent, PlugZap, Receipt, Settings, Settings2, ShieldCheck, ShieldPlus, SlidersHorizontal, Users, type LucideIcon } from 'lucide-react';
import type { SecurityUser } from '../../api';
import { BrandMark, SOFTWARE, type Branding } from '../../branding';

export type ViewKey =
  | 'dashboard'
  | 'usuarios'
  | 'configuracion'
  | 'salarios'
  | 'fianzas'
  | 'bancos'
  | 'tasas'
  | 'plazos'
  | 'formatos'
  | 'financieras'
  | 'docusign'
  | 'recaudo'
  | 'contabilidad'
  | 'reportes'
  | 'utilitarios'
  | 'superadmin'
  | `modulo:${number}`;

export type ConfigTab = 'roles' | 'permisos' | 'modulos' | 'salarios' | 'fianzas' | 'apariencia';

export const creditSubmodules = [
  { key: 'solicitudes', label: 'Solicitudes', icon: ClipboardList, grupo: null },
  { key: 'simulacion', label: 'Simulación', icon: Calculator, grupo: null },
  { key: 'parametros', label: 'Parámetros financieros', icon: Settings2, grupo: 'Valores legales' },
  { key: 'tasas', label: 'Tasas (Usura / DTF)', icon: Percent, grupo: 'Valores legales' },
  { key: 'general', label: 'Productos', icon: Package, grupo: 'Producto' },
  { key: 'atributos', label: 'Condiciones y cargos', icon: SlidersHorizontal, grupo: 'Producto' },
  { key: 'tblAtributos', label: 'Catálogo atributos', icon: ListTree, grupo: 'Producto' },
  { key: 'plazos', label: 'Plazos de pago', icon: Clock, grupo: 'Producto' },
  { key: 'formatos', label: 'Formatos de créditos', icon: FileText, grupo: 'Producto' },
  { key: 'etapas', label: 'Flujo del crédito', icon: GitBranch, grupo: 'Operación' },
  { key: 'documentos', label: 'Documentación', icon: Files, grupo: 'Operación' },
  { key: 'convenios', label: 'Convenios', icon: Handshake, grupo: 'Operación' },
  { key: 'bancos', label: 'Entidades bancarias', icon: Landmark, grupo: 'Operación' }
] as const;

export type ProductosCreditoTab = typeof creditSubmodules[number]['key'];

/** Submódulos de Contabilidad: cada uno con su permiso de menú; las acciones exigen además su permiso contabilidad:*. */
export const contabilidadSubmodules = [
  { key: 'comprobantes', label: 'Comprobantes', icon: FileText, grupo: null },
  { key: 'tesoreria', label: 'Tesorería', icon: Wallet, grupo: null },
  { key: 'diario', label: 'Libro diario', icon: BookText, grupo: 'Libros' },
  { key: 'mayor', label: 'Libro mayor', icon: BookOpen, grupo: 'Libros' },
  { key: 'balance', label: 'Balance de comprobación', icon: Scale, grupo: 'Libros' },
  { key: 'cierre', label: 'Cierre y estados financieros', icon: Lock, grupo: 'Cierre' },
  { key: 'plan', label: 'Plan de cuentas', icon: ListTree, grupo: 'Configuración' },
  { key: 'integracion', label: 'Integración con Créditos', icon: PlugZap, grupo: 'Configuración' },
  { key: 'configuracion', label: 'Parámetros', icon: Settings, grupo: 'Configuración' }
] as const;

export type ContabilidadTab = typeof contabilidadSubmodules[number]['key'];
type Submodulo = { key: string; label: string; icon: LucideIcon; grupo: string | null };
/** Código de menú de un submódulo de Contabilidad (menu:contabilidad-<código>); Parámetros usa 'parametros'. */
export const codigoContabilidad = (tab: ContabilidadTab) => `contabilidad-${tab === 'configuracion' ? 'parametros' : tab}`;
export const contabilidadVisibles = (puedeVer: (codigo: string) => boolean) => contabilidadSubmodules.filter((t) => puedeVer(codigoContabilidad(t.key)));

/** Menu code of a credits tab; the rest use the same name. */
const CODIGO_TAB: Record<string, string> = { general: 'productos', atributos: 'condiciones', tblAtributos: 'atributos' };
export const codigoDeTab = (tab: ProductosCreditoTab) => CODIGO_TAB[tab] ?? tab;

type Item = { codigo: string; label: string; icon: LucideIcon };
/** Codes are the "menu:<codigo>" permissions of the API (security/menu.ts); 'creditos' opens its submenu. */
const SECCIONES: Array<{ titulo: string | null; items: Item[] }> = [
  { titulo: null, items: [
    { codigo: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { codigo: 'aliados', label: 'Aliados', icon: Handshake },
    { codigo: 'comerciales', label: 'Comerciales', icon: Briefcase },
    { codigo: 'creditos', label: 'Créditos', icon: CreditCard },
    { codigo: 'recaudo', label: 'Pagos y facturación', icon: Receipt },
    { codigo: 'cobranza', label: 'Cobranza', icon: PhoneCall },
    { codigo: 'contabilidad', label: 'Contabilidad', icon: BookOpen },
    { codigo: 'reportes', label: 'Reporte de créditos', icon: BarChart3 },
    { codigo: 'empresas', label: 'Pagadurías', icon: Building2 },
    { codigo: 'socios', label: 'Socios', icon: HandCoins }
  ] },
  { titulo: 'SEGURIDAD', items: [
    { codigo: 'usuarios', label: 'Usuarios', icon: Users },
    { codigo: 'roles', label: 'Roles y permisos', icon: ShieldCheck },
    { codigo: 'configuracion', label: 'Configuración', icon: Settings },
    { codigo: 'datos-personales', label: 'Datos personales', icon: UserCheck },
    { codigo: 'utilitarios', label: 'Utilitarios', icon: Database },
    { codigo: 'superadmin', label: 'Super Admin', icon: Crown }
  ] },
  { titulo: 'CONFIGURACIÓN FINANCIERA', items: [
    { codigo: 'parametros', label: 'Tipos de salarios / IVA', icon: Settings2 },
    { codigo: 'fianzas', label: 'Tipos de fianzas', icon: ShieldPlus },
    { codigo: 'formatos', label: 'Formatos de créditos', icon: FileText },
    { codigo: 'tasas', label: 'Tasas de interés', icon: Percent },
    { codigo: 'financieras', label: 'Financieras & Integraciones', icon: PlugZap },
    { codigo: 'plazos', label: 'Plazos de pago', icon: Clock },
    { codigo: 'bancos', label: 'Entidades bancarias', icon: Landmark },
    { codigo: 'firmas', label: 'Firmas & Pagarés', icon: PenLine }
  ] }
];

type PuedeVer = (codigo: string) => boolean;
const tabsVisibles = (puedeVer: PuedeVer) => creditSubmodules.filter((t) => puedeVer(codigoDeTab(t.key)));
/** Menu of the user: only what their roles allow. */
export const menuVisible = (puedeVer: PuedeVer) => SECCIONES
  .map((s) => ({ ...s, items: s.items.filter((i) => (i.codigo === 'creditos' ? tabsVisibles(puedeVer).length > 0
    : i.codigo === 'contabilidad' ? contabilidadVisibles(puedeVer).length > 0 : puedeVer(i.codigo))) }))
  .filter((s) => s.items.length);

interface AppSidebarProps {
  /** Menu code of the current screen ('creditos' for any credits tab). */
  activo: string | null;
  puedeVer: PuedeVer;
  onNavigate: (codigo: string) => void;
  activeUser: SecurityUser | null;
  onLogout: () => void;
  creditTab: ProductosCreditoTab;
  onNavigateCreditTab: (tab: ProductosCreditoTab) => void;
  contabilidadTab: ContabilidadTab;
  onNavigateContabilidadTab: (tab: ContabilidadTab) => void;
  branding: Branding;
}

export const AppSidebar: React.FC<AppSidebarProps> = ({ activo, puedeVer, onNavigate, activeUser, onLogout, creditTab, onNavigateCreditTab, contabilidadTab, onNavigateContabilidadTab, branding }) => {
  // Módulos con submenú: se despliegan al entrar y el mismo botón los pliega
  const [expandido, setExpandido] = useState<string | null>(activo);
  const submenus: Record<string, { tabs: readonly Submodulo[]; actual: string; ir: (key: string) => void }> = {
    creditos: { tabs: tabsVisibles(puedeVer), actual: creditTab, ir: (key) => onNavigateCreditTab(key as ProductosCreditoTab) },
    contabilidad: { tabs: contabilidadVisibles(puedeVer), actual: contabilidadTab, ir: (key) => onNavigateContabilidadTab(key as ContabilidadTab) }
  };

  useEffect(() => {
    if (activo && submenus[activo]) setExpandido(activo);
  }, [activo]);

  const getInitials = (name?: string | null) => {
    if (!name) return 'EE';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[1][0]).toUpperCase();
  };

  const fullName = activeUser?.fullName || 'Usuario';
  const roleDisplay = activeUser?.roles?.length
    ? activeUser.roles.join(' / ').toUpperCase()
    : '';

  return (
    <aside className="side-nav" id="app-sidebar">
      {/* 1. Brand Block - Aligned with the left grid */}
      <div className="brand-block">
        <BrandMark branding={branding} className="brand-mark" />
        <div className="brand-text">
          <strong>{branding.nombreComercial}</strong>
          <small>{branding.nombreComercial === SOFTWARE.nombre ? SOFTWARE.lema : `con ${SOFTWARE.nombre}`}</small>
        </div>
      </div>

      {/* 2. Navigation List */}
      <nav className="module-nav" aria-label="Navegación principal">
        {menuVisible(puedeVer).map((seccion) => (
          <React.Fragment key={seccion.titulo ?? 'general'}>
            {seccion.titulo && <div className="nav-section-title">{seccion.titulo}</div>}
            {seccion.items.map(({ codigo, label, icon: Icon }) => {
              const sub = submenus[codigo];
              const abierto = Boolean(sub) && activo === codigo && expandido === codigo;
              return (
                <React.Fragment key={codigo}>
                  <button
                    type="button"
                    id={`nav-${codigo}`}
                    className={`module-link ${activo === codigo ? 'active' : ''}`}
                    aria-current={activo === codigo && !sub ? 'page' : undefined}
                    {...(sub ? { 'aria-expanded': abierto, 'aria-controls': `sidebar-${codigo}-submodules` } : {})}
                    onClick={() => (sub && activo === codigo ? setExpandido(abierto ? null : codigo) : onNavigate(codigo))}
                  >
                    <span className="menu-icon-box"><Icon size={18} aria-hidden="true" /></span>
                    <span className="menu-text">{label}</span>
                    {sub && <ChevronRight className={`credit-menu-chevron ${abierto ? 'expanded' : ''}`} size={14} aria-hidden="true" />}
                  </button>
                  {abierto && sub && (
                    <div className="credit-submodules" id={`sidebar-${codigo}-submodules`}>
                      {sub.tabs.map(({ key, label: texto, icon: TabIcon, grupo }, index) => (
                        <React.Fragment key={key}>
                          {grupo && grupo !== sub.tabs[index - 1]?.grupo && <span className="credit-submodule-group">{grupo}</span>}
                          <button
                            type="button"
                            className={`module-link credit-submodule-link ${sub.actual === key ? 'active' : ''}`}
                            aria-current={sub.actual === key ? 'page' : undefined}
                            onClick={() => sub.ir(key)}
                          >
                            <span className="menu-icon-box"><TabIcon aria-hidden="true" /></span>
                            <span className="menu-text">{texto}</span>
                          </button>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </React.Fragment>
              );
            })}
          </React.Fragment>
        ))}
      </nav>

      {/* 3. Bottom User Profile Card - Perfectly aligned */}
      <div className="user-card">
        <div className="user-profile-row">
          <div className="avatar">
            {getInitials(fullName)}
          </div>
          <div className="user-info-text">
            <strong title={fullName}>
              {fullName}
            </strong>
            <small title={roleDisplay}>
              {roleDisplay}
            </small>
          </div>
        </div>
        <button type="button" className="sidebar-logout-btn" onClick={onLogout}>
          Salir
        </button>
      </div>
    </aside>
  );
};
