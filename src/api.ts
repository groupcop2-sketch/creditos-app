import type { Branding } from './branding';
import type { VariablesEstudio } from './components/creditos/estudio-credito';

export type LoginResponse = {
  token: string;
  user: SecurityUser;
};

/** A user that is seller and also has other roles must pick a profile; the login is repeated with it. */
export type PerfilIngreso = { codigo: 'interno' | 'vendedor'; nombre: string; detalle: string };
export type LoginElegirPerfil = { elegirPerfil: true; perfiles: PerfilIngreso[] };

export type SecurityUser = {
  id: number;
  username: string;
  fullName: string;
  email: string;
  phone: string;
  identification: string;
  roles: string[];
  permissions: string[];
  /** Logged in with a temporary password: main.tsx asks for a new one before anything else. */
  debeCambiarContrasena?: boolean;
  /** Login of a payroll company: only reports payments. */
  empresa?: { id: number; nombre: string } | null;
  /** Login of a seller: only sees the state of their credits. Without id, nobody linked it to a seller yet. */
  vendedor?: { id: number | null; nombre: string } | null;
};

export type UsuarioEmpresaRow = { id: number; nombre: string; usuario: string; correo: string; estado: string | null };

export type UserRow = {
  id: number;
  primerNombre: string;
  segundoNombre: string | null;
  primerApellido: string | null;
  segundoApellido: string | null;
  nombreCompleto: string;
  nombreUsuario: string;
  correo: string;
  telefono: string;
  identificacion: string;
  idTipoIdentificacion: number;
  idEstado: number;
  estado: string;
  roles: string[];
};

export type RoleRow = {
  id: number;
  nombre: string;
  descripcion: string;
  montoMaximoAprobacion: number | null;
};

export type LicenciaPlataforma = {
  plan: string | null;
  inicio: string | null;
  vencimiento: string | null;
  maxUsuarios: number | null;
  estado: 'ACTIVA' | 'SUSPENDIDA';
  vigente: boolean;
  motivo: string | null;
  diasRestantes: number | null;
  usuariosActivos: number;
  cupoLleno: boolean;
};

export type ConfigPlataforma = {
  nombreComercial: string;
  razonSocial: string | null;
  nit: string | null;
  correoSoporte: string | null;
  telefono: string | null;
  colorPrimario: string;
  colorAcento: string;
  logoUrl: string | null;
  urlAdmin: string | null;
  urlPortal: string | null;
  licencia: LicenciaPlataforma;
  fechaActualizacion: string | null;
};

export type ConfigPlataformaInput = Omit<ConfigPlataforma, 'logoUrl' | 'fechaActualizacion' | 'licencia'> & {
  licencia: Pick<LicenciaPlataforma, 'plan' | 'inicio' | 'vencimiento' | 'maxUsuarios' | 'estado'>;
};

export type PermissionRow = {
  id: number;
  nombre: string;
  descripcion: string;
  /** Menu section when the permission shows a menu entry. */
  menu?: string | null;
};

export type DashboardGerencial = {
  indicadores: {
    solicitudes: number;
    montoSolicitado: number;
    capitalInversionistas: number;
    saldoCartera: number;
    recaudo: number;
    cuotaPromedio: number;
    carteraVencida: number;
    proximosVencimientos: number;
    recaudoHoy: number;
    recaudoMes: number;
    saldoFavor: number;
    desembolsosPeriodo: number;
    cantidadDesembolsos: number;
    comitePendiente: number;
    valorComitePendiente: number;
    liquidacionesPendientes: number;
    valorLiquidacionesPendientes: number;
    documentosPendientes: number;
  };
  estados: Array<{ estado: string; cantidad: number; monto: number }>;
  mensual: Array<{ periodo: string; cantidad: number; monto: number }>;
  empresas: Array<{ empresa: string; cantidad: number; monto: number }>;
  productos: Array<{ producto: string; cantidad: number; monto: number }>;
  cartera: {
    vencida: Array<{ credito: string; cliente: string; empresa: string; fechaVencimiento: string; diasMora: number; saldo: number }>;
    proximosVencimientos: Array<{ credito: string; cliente: string; producto: string; fechaVencimiento: string; saldo: number }>;
    recaudoMensual: Array<{ periodo: string; valor: number; saldoFavor: number }>;
    porEmpresa: Array<{ nombre: string; cantidad: number; saldo: number; vencido: number }>;
    porProducto: Array<{ nombre: string; cantidad: number; saldo: number; vencido: number }>;
    porSocio: Array<{ nombre: string; cantidad: number; saldo: number }>;
  };
  moraEdades: Array<{ rango: string; cantidad: number; saldo: number }>;
  pendientesRol: Array<{ rol: string; cantidad: number; valor: number }>;
  recaudoPagaduria: Array<{ nombre: string; valor: number; pagos: number }>;
  alertas: Array<{ tipo: string; titulo: string; cantidad: number; valor: number; severidad: string }>;
  financieros: {
    carteraBruta: number; creditosActivos: number; carteraMora1: number; carteraMora30: number; carteraMora90: number; creditosMora30: number;
    indiceMora: number; icv: number; icv90: number;
    colocacion: { cantidad: number; valor: number; ticketPromedio: number; plazoPromedio: number; tasaPromedio: number; diasRadicacionDesembolso: number };
    tasaAprobacion: number; aprobados: number; rechazados: number;
    recaudoEsperado: number; recaudoCumplido: number; eficienciaRecaudo: number;
    concentracion: { nombre: string; participacion: number } | null;
    usoCapital: number;
    niveles: Record<'icv' | 'icv90' | 'eficienciaRecaudo' | 'concentracion', 'BUENO' | 'ALERTA' | 'CRITICO' | null>;
    metas: Record<'icv' | 'icv90' | 'eficienciaRecaudo' | 'concentracion', number>;
  };
};

export type OperativoReporte = {
  filtros: { empresas: AddressCatalogItem[]; productos: AddressCatalogItem[]; estados: string[] };
  resumen: {
    solicitudes: number; montoSolicitado: number; aprobadas: number; rechazadas: number;
    comitePendiente: number; liquidacionesPendientes: number; valorLiquidacionesPendientes: number;
    desembolsos: number; valorDesembolsado: number;
  };
  solicitudes: Array<{ credito: string; cliente: string; empresa: string; producto: string; estado: string; fecha: string; monto: number; plazo: number | null; cuota: number | null }>; 
  desembolsos: Array<{ credito: string; cliente: string; empresa: string; fechaDesembolso: string; valorDesembolso: number; bancoDestino: string | null; numeroOrden: string | null; estadoDesembolso: string; comprobantePago: string | null }>; 
  liquidacionesPendientes: Array<{ credito: string; cliente: string; empresa: string; version: number; fecha: string; valorDesembolso: number; valorCredito: number; cuota: number }>; 
  comite: Array<{ credito: string; cliente: string; empresa: string; monto: number; votos: number; votosRequeridos: number | null; fecha: string }>; 
};
export type CarteraReporte = {
  filtros: {
    empresas: AddressCatalogItem[];
    productos: AddressCatalogItem[];
    socios: AddressCatalogItem[];
    estados: string[];
  };
  resumen: {
    saldoTotal: number;
    saldoVencido: number;
    saldoProximo: number;
    cuotasPendientes: number;
    saldoFavor: number;
  };
  cuotas: Array<{
    credito: string;
    cliente: string;
    empresa: string;
    producto: string;
    numeroCuota: number;
    fechaVencimiento: string;
    estado: string;
    diasMora: number;
    valorCuota: number;
    valorMora: number;
    valorPagado: number;
    saldo: number;
  }>;
  recaudos: Array<{
    fechaPago: string;
    credito: string;
    cliente: string;
    valorPago: number;
    saldoFavor: number;
    medioPago: string | null;
  }>;
  porEmpresa: Array<{ nombre: string; cantidad: number; saldo: number; vencido: number }>;
  porProducto: Array<{ nombre: string; cantidad: number; saldo: number; vencido: number }>;
  porSocio: Array<{ nombre: string; cantidad: number; saldo: number }>;
};

export type DocumentTemplateRow = {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  tipoDocumento: string;
  modoPlantilla: string;
  estado: string;
  versiones: number;
  ultimaVersion: number | null;
};

export type DocumentTemplateDetail = DocumentTemplateRow & {
  idVersion: number | null;
  version: number | null;
  contenido: string | null;
  variables: string[];
  estadoVersion: string | null;
};

export type DocumentVariable = { key: string; label: string };
export type PdfTemplateField = {
  id?: number;
  variable: string;
  etiqueta: string;
  tipo: 'TEXTO' | 'CASILLA' | 'FIRMA';
  pagina: number;
  x: number;
  y: number;
  ancho: number;
  alto: number;
  tamanoFuente: number;
};

export type IdentificationTypeRow = {
  id: number;
  descripcion: string;
  sigla: string;
  codigoDane: string;
};

export type CatalogPermission = {
  id: number;
  nombre: string;
  descripcion: string;
};

export type CatalogSubmodule = {
  id: number;
  nombre: string;
  descripcion: string;
  link: string;
  roles: string[];
  permissions: CatalogPermission[];
};

export type CatalogModule = {
  id: number;
  nombre: string;
  descripcion: string;
  submodules: CatalogSubmodule[];
};

export type CreateModuleBody = {
  nombre: string;
  descripcion: string;
};

export type CreateSubmoduleBody = {
  nombre: string;
  descripcion: string;
  link: string;
  idModulo: number;
};

export type EmpresaRow = {
  id: number;
  nit: string;
  razonSocial: string;
  vendedor: string | null;
  domicilio: string | null;
  direccionCompuesta: string | null;
  idDireccion: number | null;
  correo: string | null;
  telefono: string | null;
  representanteLegal: string | null;
  telefonoRepresentante: string | null;
  tipoIdentificacionRepresentante: string | null;
  identificacionRepresentante: string | null;
  correoRepresentante: string | null;
  codigo: string | null;
  contactoCargo: string | null;
  contactoNombre: string | null;
  contactoCorreo: string | null;
  contactoTelefono: string | null;
  fechaConstitucion: string | null;
  capitalSociedad: number | null;
  fechaVenta: string | null;
  ventasFecha: number | null;
  naturaleza: string | null;
  camaraNumero: string | null;
  camaraLibro: string | null;
  camaraCiudad: string | null;
  periodicidadNomina: string | null;
  diaCorteNomina: number | null;
  diaPagoNomina: number | null;
  segundoDiaPagoNomina: number | null;
  diaDescuentoLibranza: number | null;
  ajustarFinSemana: boolean | null;
  observacionCalendario: string | null;
  estado: string | null;
  empleados: number;
};

export type AddressCatalogItem = {
  id: number;
  nombre: string;
};

export type AddressCatalogs = {
  tiposVia: AddressCatalogItem[];
  letras: AddressCatalogItem[];
  ciudades: AddressCatalogItem[];
};

export type EmployeeCatalogs = {
  cargos: AddressCatalogItem[];
  tiposContrato: AddressCatalogItem[];
  bancos: AddressCatalogItem[];
  tiposCuenta: AddressCatalogItem[];
  estadosCivil: AddressCatalogItem[];
  tiposVivienda: AddressCatalogItem[];
};

export type EmpleadoEmpresaRow = {
  id: number;
  idEmpresa: number;
  idTipoIdentificacion: number | null;
  identificacion: string;
  primerNombre: string;
  segundoNombre: string | null;
  primerApellido: string | null;
  segundoApellido: string | null;
  nombreCompleto: string;
  correo: string | null;
  telefono: string | null;
  cargo: string | null;
  idTipoContrato: number | null;
  tipoContrato: string | null;
  salario: number | null;
  neto: number | null;
  idBanco: number | null;
  banco: string | null;
  idTipoCuenta: number | null;
  tipoCuenta: string | null;
  cuentaNomina: string | null;
  tieneEmbargos: boolean;
  idEstadoCivil: number | null;
  estadoCivil: string | null;
  personasCargo: number;
  idTipoVivienda: number | null;
  tipoVivienda: string | null;
  fechaIngreso: string | null;
  estado: string | null;
};

export type SocioRow = {
  id: number;
  direccionDetalle: AliadoRow['direccionDetalle'];
  identificacion: string;
  primerNombre: string;
  segundoNombre: string;
  primerApellido: string;
  segundoApellido: string;
  telefono: string;
  correo: string;
  nombreCompleto: string;
  direccion: string;
  direccionCompuesta: string | null;
  idDireccion: number | null;
  idCiudad: number;
  ciudad: string;
  estado: string;
  idTipoIdentificacion: number;
  tipoIdentificacion: string;
  fechaNacimiento: string | null;
  idBanco: number | null;
  banco: string | null;
  idTipoCuenta: number | null;
  tipoCuenta: string | null;
  numeroCuenta: string | null;
  idLineaNegocio?: number | null;
  inversiones: number;
  montoInvertido: number;
  montoAsignado: number;
  saldoDisponible: number;
};

export type InvestmentRateRow = {
  id: number;
  nombre: string;
  tasa: number;
  plazo: number | null;
};

export type SociosCatalogs = {
  tasasInversion: InvestmentRateRow[];
  bancos: AddressCatalogItem[];
  tiposCuenta: AddressCatalogItem[];
};

export type InversionRow = {
  id: number;
  monto: number;
  fechaInversion: string;
  plazo: number;
  tasa: number;
  idTasaInversion: number | null;
  tasaNombre: string | null;
  idSocio: number;
  estado: string;
  montoAsignado: number;
  saldoDisponible: number;
  creditos: string[];
};

export type AliadoRow = {
  id: number;
  direccionDetalle: {
    idTipoVia: number; numPrincipal: number | null; idLetraPrincipal: number | null; bis: string | null; letraBis: number | null;
    cuadrantePrincipal: string | null; numSecundario: number | null; idLetraSecundaria: number | null; cuadranteSecundario: string | null;
    complemento: string | null; barrio: string | null; idCiudad: number;
  } | null;
  identificacion: string;
  primerNombre: string;
  segundoNombre: string | null;
  primerApellido: string;
  segundoApellido: string | null;
  nombreCompleto: string;
  telefono: string;
  correo: string;
  fechaNacimiento: string | null;
  logoUrl: string | null;
  direccion: string | null;
  direccionCompuesta: string | null;
  idDireccion: number | null;
  idCiudad: number | null;
  ciudad: string | null;
  idTipoIdentificacion: number;
  tipoIdentificacion: string;
  idBanco: number | null;
  banco: string | null;
  idTipoCuenta: number | null;
  tipoCuenta: string | null;
  numeroCuenta: string | null;
  representante: {
    idTipoIdentificacion: number | null;
    tipoIdentificacion: string | null;
    identificacion: string | null;
    primerNombre: string | null;
    segundoNombre: string | null;
    primerApellido: string | null;
    segundoApellido: string | null;
    genero: string | null;
    telefono: string | null;
    correo: string | null;
    idCiudad: number | null;
    ciudad: string | null;
  };
  camara: {
    numero: string | null;
    libro: string | null;
    idCiudad: number | null;
    ciudad: string | null;
    rees: string | null;
    runeol: string | null;
  };
  estado: string | null;
};

export type AliadosCatalogs = {
  bancos: AddressCatalogItem[];
  tiposCuenta: AddressCatalogItem[];
  generos: Array<{ id: string; nombre: string }>;
};

export type LibranzeraRow = {
  id: number;
  nit: string;
  razonSocial: string;
  domicilio: string | null;
  sitioWeb: string | null;
  correo: string | null;
  telefono: string | null;
  telefonoCallcenter: string | null;
  camaraNumero: string | null;
  camaraLibro: string | null;
  camaraCiudad: string | null;
  fechaConstitucion: string | null;
  ciiu: string | null;
  runeol: string | null;
  representanteLegal: string | null;
  representanteCartera: string | null;
  banco: string | null;
  tipoCuenta: string | null;
  numeroCuenta: string | null;
  estado: string | null;
  vendedores: number;
};

export type ComercialRow = {
  id: number;
  idFinanciera?: number | null;
  financiera?: string;
  siglaFinanciera?: string | null;
  idLibranzera: number;
  libranzera: string;
  identificacion: string;
  nombreCompleto: string;
  telefono: string;
  correo: string;
  codigoVendedor: string;
  fechaNacimiento: string | null;
  tipoIdentificacion: string;
  rolVendedor: string | null;
  formulaComercial: string | null;
  tipoComision: string | null;
  valorComision: number | null;
  domicilio: string | null;
  ciudad: string | null;
  banco: string | null;
  tipoCuenta: string | null;
  numeroCuenta: string | null;
  estado: string | null;
  /** Login of the seller, when it has one */
  usuario: string | null;
};

export type ComercialesCatalogs = {
  bancos: AddressCatalogItem[];
  tiposCuenta: AddressCatalogItem[];
  rolesVendedor: AddressCatalogItem[];
  formulas: AddressCatalogItem[];
  libranzeras: AddressCatalogItem[];
  financieras?: AddressCatalogItem[];
  generos: Array<{ id: string; nombre: string }>;
};

export type ProductoCreditoRow = {
  id: number;
  consecutivo: string | null;
  nombre: string;
  descripcion: string | null;
  idTipoCredito: number;
  tipoCredito: string;
  idLibranzera: number | null;
  libranzera: string | null;
  idLineaNegocio?: number | null;
  lineaNegocio?: string | null;
  montoMinimo: number | null;
  montoMaximo: number | null;
  salarioMinimo: number | null;
  salarioMaximo: number | null;
  plazoMinimo: number | null;
  plazoMaximo: number | null;
  modeloPlazo: string;
  tipoTasa: string;
  permiteCreditoMultiple: boolean;
  interesAjustable: boolean;
  permiteRefinanciacion: boolean;
  permiteRetanqueo: boolean;
  requiereCodeudor: boolean;
  numeroCodeudores: number;
  formatoCredito: string | null;
  formatoRequisitos: string | null;
  formatoCodeudores: string | null;
  proveedorFirma: string | null;
  periodoGracia: number | null;
  periodicidad: string | null;
  diaCorte: number | null;
  diaPagoOportuno: number | null;
  ajustarFinSemana: boolean | null;
  moraDespuesVencimiento: number | null;
  tasaMoraMensual: number | null;
  primeraCuotaMesSiguiente: boolean | null;
  observacionCalendario: string | null;
  estado: string | null;
  activo: boolean;
  version: number;
  idProductoBase: number | null;
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  porcentajeEndeudamientoMaximo: number | null;
  antiguedadMinimaMeses: number | null;
  requiereEmpleadoActivo: boolean;
  bloqueaEmbargos: boolean;
  atributos: number;
  documentos: number;
  etapas: number;
};

export type TonoParametro = 'success' | 'warning' | 'danger' | 'neutral' | 'info';
export type MensajeParametro = { tono: TonoParametro; texto: string };
export type VigenciaParametro = ParametroFinancieroRow & { valorTexto: string; vigenciaTexto: string; etiqueta: string; tono: TonoParametro; seUsaHoy: boolean };
export type GrupoParametro = {
  codigo: string; nombre: string; unidad: 'VALOR' | 'PORCENTAJE'; usadoPorTexto: string; etiqueta: string; tono: TonoParametro; puedeUnificar: boolean;
  vigente: { id: number; valorTexto: string; vigenciaTexto: string } | null; alertas: MensajeParametro[]; vigencias: VigenciaParametro[];
};
export type FiltroParametros = 'todos' | 'por_vencer' | 'conflictos';
export type PanelParametros = {
  conteos: Record<FiltroParametros, number>;
  aviso: { titulo: string; detalle: string } | null;
  tarjetas: { codigo: string; nombre: string; valorTexto: string; vigenciaTexto: string; etiqueta: string; tono: TonoParametro }[];
  proximoCambio: { titulo: string; etiqueta: string; texto: string } | null;
  grupos: GrupoParametro[];
};
export type VigenciaParametroInput = { codigo: string; nombre: string; valor: number; unidad: 'VALOR' | 'PORCENTAJE'; vigenciaDesde: string; vigenciaHasta: string | null; activo: boolean };

export type ParametroFinancieroRow = {
  id: number;
  codigo: string;
  nombre: string;
  valor: number;
  unidad: string;
  vigenciaDesde: string;
  vigenciaHasta: string | null;
  activo: boolean;
};

export type BancoItem = {
  id: number;
  nombre: string;
  codigo: string | null;
  fecCreacion: string;
  fecActualizacion: string | null;
};

export type TasaReferenciaItem = {
  id: number;
  tipoTasa: string;
  mes: string;
  ano: number;
  base: number;
  tasaEa: number;
  tasaDiaria: number;
  tasaSemanal: number;
  tasaMensual: number;
  tasaQuincenal: number;
  tasaBimestral: number;
  tasaTrimestral: number;
  tasaCuatrimestral: number;
  resolucion: string | null;
  modalidad: string | null;
  fuente: string | null;
  fecVigenciaDesde: string | null;
  fecVigenciaHasta: string | null;
};

export type PlazoPagoItem = {
  id: number;
  plazo: number;
  unidad: 'DIAS' | 'MESES';
  descripcion: string | null;
  activo: boolean;
  orden: number;
  fecCreacion: string;
  fecActualizacion: string | null;
};

export type FormatoCreditoItem = {
  id: number;
  nombre: string;
  descripcion: string | null;
  campos: Record<string, boolean>;
  numRequisitos: number;
  activo: boolean;
  fecCreacion: string;
  fecActualizacion: string | null;
};

export type CalificacionFianzaItem = {
  id?: number;
  letra: string;
  porcentaje: number;
};

export type CatalogosSimulacion = {
  empresas: Array<{ id: number; razonSocial: string }>;
  plazos: PlazoPagoItem[];
  fianzas: FianzaItem[];
  lineas: Array<{ id: number; nombre: string; montoMinimo: number | null; montoMaximo: number | null; plazoMinimo: number | null; plazoMaximo: number | null }>;
};

export type FianzaItem = {
  id: number;
  nombre: string;
  cantidad: number;
  calificaciones: CalificacionFianzaItem[];
  activo: boolean;
  fecCreacion: string;
  fecActualizacion?: string | null;
};

export type CampoCatalogoItem = {
  key: string;
  label: string;
  default: boolean;
};

export type DocuSignEstado =
  | 'DRAFT'
  | 'SENT'
  | 'DELIVERED'
  | 'COMPLETED'
  | 'DECLINED'
  | 'VOIDED'
  | 'EXPIRED';

export type DocuSignDocumentoItem = {
  id: number;
  tipoDocumento: 'PAGARE' | 'CONTRATO' | 'CARTA_INSTRUCCIONES' | string;
  nombreArchivo: string;
  orden: number;
  tamanoBytes: number | null;
  fechaCreacion: string;
};

export type DocuSignEventoItem = {
  id: number;
  estadoAnterior: string | null;
  estadoNuevo: DocuSignEstado;
  accion: string;
  actor: string;
  ipAddress: string | null;
  descripcion: string | null;
  payload: Record<string, unknown> | null;
  fechaEvento: string;
};

export type DocuSignEnvelopeItem = {
  id: number;
  envelopeId: string;
  creditoId: number;
  consecutivo: string;
  asunto: string;
  firmanteNombre: string;
  firmanteCorreo: string;
  firmanteTelefono: string | null;
  firmanteIdentificacion: string | null;
  estado: DocuSignEstado;
  modo: 'LIVE' | 'SIMULACION';
  signUrl: string | null;
  motivoRechazo: string | null;
  motivoAnulacion: string | null;
  hashSha256: string | null;
  fechaEnvio: string | null;
  fechaEntrega: string | null;
  fechaFirma: string | null;
  fechaRechazo: string | null;
  fechaAnulacion: string | null;
  fechaCreacion: string;
  cantidadDocumentos: number;
  cantidadEventos: number;
};

export type DocuSignEnvelopeDetail = DocuSignEnvelopeItem & {
  mensaje: string | null;
  montoSolicitado: number | string;
  plazo: number;
  documentos: DocuSignDocumentoItem[];
  eventos: DocuSignEventoItem[];
};

export type DocuSignConfig = {
  simulationMode: boolean;
  accountIdConfigured: boolean;
  clientIdConfigured: boolean;
  authServer: string;
  basePath: string;
  webhookConfigured: boolean;
  documentosSoportados: string[];
  estadosMaquina: DocuSignEstado[];
};

export type TipoDocumentoFirma = 'PAGARE' | 'CONTRATO' | 'CARTA_INSTRUCCIONES' | 'AUTORIZACION_DESCUENTO' | 'SEGURO_VIDA' | 'CONOCIMIENTO_CLIENTE' | 'AUTORIZACION_CENTRALES' | 'CONTRATO_FIANZA' | 'PAPELERIA';
/** A document the credit can send to signature: whether its product asks for it and where its format comes from. */
export type DocumentoParaFirma = { tipo: TipoDocumentoFirma; requerido: boolean; plantilla: 'PUBLICADA' | 'GENERICA' | 'FALTA' };

export type CrearDocuSignEnvelopeInput = {
  creditoId: number;
  firmanteNombre: string;
  firmanteCorreo: string;
  firmanteTelefono?: string | null;
  firmanteIdentificacion?: string | null;
  asunto?: string;
  mensaje?: string;
  documentosTipos?: TipoDocumentoFirma[];
};

export type ValidarEndpointResult = {
  valido: boolean;
  url: string;
  statusCode?: number;
  totalRegistrosRetornados?: number;
  columnasDetectadas?: string[];
  muestra?: unknown[];
  mensaje: string;
};

export type SincronizarTasasResult = {
  mensaje: string;
  tasasActualizadas: number;
  registros: TasaReferenciaItem[];
};

export type FormulaCalculoRow = {
  id: number;
  nombre: string;
  codigo: string | null;
  baseCalculo: string;
  operacion: string;
  expresion?: string | null;
  requiereValor: boolean;
  requiereValor2: boolean;
  requierePorcentaje: boolean;
  aplicaMinimo: boolean;
  aplicaMaximo: boolean;
  multiplicaPorPlazo?: boolean;
  activo: boolean;
};

export type TblAtributoRow = {
  id: number;
  nombre: string;
  descripcion: string;
  aplicaA: string;
  tipoFormula: string;
  valorDefault: number;
  valor2Default?: number;
  porcentajeDefault: number;
  minimoDefault: number;
  maximoDefault: number;
  proveedorDefault: string;
  prioridadDefault: number;
  aplicaIvaDefault: boolean;
  obligatorioDefault: boolean;
  activo: boolean;
};

export type ProductoAtributoRow = {
  modoCalculo?: 'VALOR_FIJO' | 'PORCENTAJE' | 'FORMULA' | null;
  tipoLimite?: 'MONTO' | 'EDAD';
  id: number;
  tipoAtributo: string;
  tipoCalculo: string;
  idTipoAtributo?: number;
  idTipoCalculo?: number;
  nombre: string;
  valor: number | null;
  porcentaje: number | null;
  valor2: number | null;
  minimo: number | null;
  maximo: number | null;
  aplicaIva: boolean;
  obligatorio: boolean;
  proveedor: string | null;
  prioridad: number;
};

export type ProductoConvenioRow = {
  id: number;
  idProductoCredito: number;
  idEmpresa: number;
  empresa: string;
  nit: string | null;
  cupoTotal: number | null;
  cupoUsado: number;
  cupoDisponible: number | null;
  porcentajeEndeudamientoMaximo: number | null;
  requiereValidacionPagaduria: boolean;
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  activo: boolean;
  observacion: string | null;
};

export type ProductoDocumentoRow = {
  id: number;
  documento: string;
  obligatorio: boolean;
  prioridad: number;
  aplicaA: string;
  requiereFirma: boolean;
  requiereValidacion: boolean;
};

export type ProductoEtapaRow = {
  id: number;
  idEtapaCredito: number;
  etapa: string;
  orden: number;
  obligatoria: boolean;
  permiteDevolucion: boolean;
  responsable: string | null;
  slaHoras: number | null;
};

export type AtributoCatalogoRow = {
  id: number;
  nombre: string;
  descripcion?: string | null;
  aplicaA?: string | null;
  tipoFormula?: string | null;
  idTipoAtributo?: number | null;
  idTipoCalculo?: number | null;
  valorDefault?: number | null;
  porcentajeDefault?: number | null;
  minimoDefault?: number | null;
  maximoDefault?: number | null;
  proveedorDefault?: string | null;
  prioridadDefault?: number | null;
  aplicaIvaDefault?: boolean;
  obligatorioDefault?: boolean;
};

export type ProductosCreditoCatalogs = {
  tiposCredito: AddressCatalogItem[];
  tiposAtributo: AddressCatalogItem[];
  tiposCalculo: FormulaCalculoRow[];
  documentos: AddressCatalogItem[];
  etapas: AddressCatalogItem[];
  libranzeras: AddressCatalogItem[];
  lineasNegocio?: LineaNegocio[];
  atributosCatalogo?: AtributoCatalogoRow[];
};

export type LineaNegocio = { id: number; nombre: string };
export type DestinoCompra = { idCompraCartera: number; tipo: 'ENTIDAD' | 'CRUCE'; banco?: string; tipoCuenta?: string; numeroCuenta?: string; idCreditoCruce?: number | null };
export type ComprasCarteraDesembolso = {
  modalidad: ModalidadDesembolso;
  compras: { id: number; entidad: string; valor: number }[];
  propios: { id: number; consecutivo: string; saldo: number }[];
  giros: { id: number; tipo: 'CLIENTE' | 'ENTIDAD' | 'CRUCE'; beneficiario: string; banco: string | null; tipoCuenta: string | null; numeroCuenta: string | null; valor: number; numeroEgreso: string | null; estado: string }[];
};
export type TrasladoCredito = { id: number; empresaAnterior: string | null; empresaNueva: string | null; fechaEfectiva: string; motivo: string; observacion: string | null; saldo: number; usuario: string | null; fecha: string };

export type TipoEstudio = 'LIBRANZA' | 'LIBRE_INVERSION';

export type EstudioCreditoRow = {
  id: number;
  tipo: TipoEstudio;
  variables: VariablesEstudio;
  porcentaje: number;
  netoBase: number;
  minimoVariable: number | null;
  disponible: number;
  cuotaMaxima: number;
  cuotaSolicitada: number | null;
  viable: boolean;
  observacion: string | null;
  usuario: string | null;
  fecha: string;
};

export type DocumentoAdicionalRow = {
  id: number;
  descripcion: string;
  nombreArchivo: string;
  mimeType: string;
  tamanoBytes: number;
  almacenamiento: string;
  rutaBucket: string | null;
  fecha: string;
  usuario: string | null;
  anulacion: { fecha: string; motivo: string | null; usuario: string | null } | null;
};

export type VisacionExtras = {
  ciudad: string;
  entidadFinanciera: string;
  entidadOperadora: string;
  firmanteNombre: string;
  firmanteCargo: string;
};

export type VisacionRow = {
  id: number;
  destinatario: string;
  copia: string | null;
  nombreArchivo: string;
  enviado: boolean;
  detalle: string | null;
  fecha: string;
  usuario: string | null;
};

export type VisacionInfo = {
  datos: { consecutivo: string; empresa: string; nit: string; trabajador: string; cedula: string; cargo: string; tipoContrato: string; monto: number; cuota: number; plazo: number };
  usaDecision: boolean;
  faltantes: string[];
  sugerencias: VisacionExtras & { para: string };
  visaciones: VisacionRow[];
  aprobacionEmpresa: AprobacionEmpresaRow | null;
  requiereAprobacionEmpresa: boolean;
};

export type AprobacionEmpresaRow = {
  id: number;
  fechaAprobacion: string;
  aprobadoPor: string;
  cargo: string | null;
  observacion: string | null;
  nombreArchivo: string | null;
  fechaRegistro: string;
  usuario: string | null;
  resultado: 'APROBADA' | 'RECHAZADA';
  /** Reason text when the employer did not approve. */
  motivo: string | null;
};

export type AprobacionEmpresaInput = {
  fechaAprobacion: string;
  aprobadoPor: string;
  cargo?: string | null;
  observacion?: string | null;
  archivo?: { nombre: string; mimeType: string; base64: string } | null;
};

export type ModalidadDesembolso = 'EFECTIVO' | 'COMPRA_CARTERA' | 'MIXTO';

export type SoporteClienteRow = {
  id: number;
  idCompraCartera: number | null;
  tipo: 'CEDULA_FRENTE' | 'CEDULA_REVERSO' | 'FOTO_ROSTRO' | 'CERTIFICADO_COMPRA_CARTERA' | 'CERTIFICADO_BANCARIO' | 'VOLANTE_PAGO';
  nombreArchivo: string;
  mimeType: string;
  tamanoBytes: number;
  estado: 'PENDIENTE' | 'APROBADO' | 'RECHAZADO';
  observacion: string | null;
  revisadoPor: string | null;
  fechaRevision: string | null;
  fechaCarga: string;
};

export type SoportesClienteResponse = {
  modalidad: ModalidadDesembolso;
  valorCompraCartera: number;
  valorEfectivo: number;
  compras: Array<{ id: number; entidad: string; valor: number }>;
  faltantes: Array<{ tipo: SoporteClienteRow['tipo']; idCompraCartera: number | null }>;
  soportes: SoporteClienteRow[];
};

export type CreditoRow = {
  id: number;
  consecutivo: string;
  idProductoCredito: number;
  producto: string;
  tipoCredito: string;
  idLibranzera: number | null;
  libranzera: string | null;
  idEmpresa: number | null;
  empresa: string | null;
  idEmpleadoEmpresa: number | null;
  empleado: string | null;
  idComercial: number | null;
  comercial: string | null;
  codigoComercial: string | null;
  identificacionCliente: string;
  nombreCliente: string;
  correoCliente: string | null;
  telefonoCliente: string | null;
  montoSolicitado: number;
  plazo: number;
  tipoTasa: string | null;
  tasa: number | null;
  cuotaEstimada: number | null;
  valorCredito: number | null;
  estadoSolicitud: string | null;
  estadoTexto: string;
  estadoGrupo: 'PROCESO' | 'APROBADA' | 'DESEMBOLSADA' | 'PAGADA' | 'RECHAZADA';
  estado: string | null;
  fechaRadicacion: string;
  documentos: number;
  etapas: number;
};

export type ReporteCreditoFila = {
  id: number; consecutivo: string; estado: string; estadoTexto: string; estadoGrupo: string; fechaRadicacion: string;
  identificacion: string; cliente: string; correo: string | null; telefono: string | null;
  idEmpresa: number | null; pagaduria: string | null; idProducto: number; lineaCredito: string; tipoCredito: string;
  lineaNegocio: string | null; libranzera: string | null; comercial: string | null;
  montoSolicitado: number; plazo: number; tasa: number | null; tipoTasa: string | null; cuota: number | null;
  montoAprobado: number | null; valorCredito: number | null; desembolsado: number; fechaDesembolso: string | null;
  recaudado: number; saldoPendiente: number; saldoVencido: number; cuotasTotal: number; cuotasPagadas: number; diasMora: number;
  pendienteCapital: number | null; pendienteInteres: number | null;
};

export type ReporteCreditosGrupo = { nombre: string; cantidad: number; montoSolicitado: number; desembolsado: number; saldoPendiente: number };

export type ReporteCreditos = {
  resumen: {
    cantidad: number; montoSolicitado: number; desembolsado: number; recaudado: number; saldoPendiente: number; saldoVencido: number; enMora: number;
    porEstado: ReporteCreditosGrupo[]; porPagaduria: ReporteCreditosGrupo[]; porLineaCredito: ReporteCreditosGrupo[]; porLineaNegocio: ReporteCreditosGrupo[];
  };
  creditos: ReporteCreditoFila[];
};

export type ReporteCreditosFiltros = { fechaInicio?: string; fechaFin?: string; estado?: string; idEmpresa?: string; idProducto?: string; idLineaNegocio?: string; clientes?: string; q?: string };

export type CreditosCatalogs = {
  productos: AddressCatalogItem[];
  libranzeras: AddressCatalogItem[];
  empresas: AddressCatalogItem[];
  empleados: AddressCatalogItem[];
  comerciales: AddressCatalogItem[];
};

export type CreditoDocumentoRow = {
  id: number;
  documento: string;
  obligatorio: boolean;
  aplicaA: string;
  prioridad: number;
  requiereFirma: boolean;
  requiereValidacion: boolean;
  estadoDocumento: string;
  archivoUrl: string | null;
  archivoNombre: string | null;
  archivoMime: string | null;
  archivoTamano: number | null;
};

export type CreditoEtapaRow = {
  id: number;
  etapa: string;
  orden: number;
  obligatoria: boolean;
  permiteDevolucion: boolean;
  responsable: string | null;
  slaHoras: number | null;
  estadoEtapa: string;
  fechaInicio: string | null;
  fechaFin: string | null;
};

export type CreditoLiquidacionRow = {
  id: number;
  nombre: string;
  tipoAtributo: string | null;
  tipoCalculo: string | null;
  valor: number | null;
  porcentaje: number | null;
  valorCalculado: number | null;
  aplicaIva: boolean;
};

export type CreditoLiquidacionDefinitivaRow = {
  id: number;
  creditoId: number;
  version: number;
  estado: string;
  montoSolicitado: number;
  montoAprobado: number | null;
  plazo: number;
  tasaMensual: number;
  cuota: number;
  cargosFinanciados: number;
  descuentosDesembolso: number;
  iva: number;
  valorDesembolso: number;
  valorCredito: number;
  totalIntereses: number;
  totalPagar: number;
  conceptos: Array<Record<string, unknown>>;
  planPagos: Array<Record<string, unknown>>;
  observacion: string | null;
  requiereComite: boolean;
  votosRequeridos: number | null;
  votosActuales: number | null;
  estadoComite: string | null;
  usuario: string | null;
  fecha: string;
};

export type CreditoHistorialRow = {
  id: number;
  accion: string;
  estadoAnterior: string | null;
  estadoNuevo: string | null;
  observacion: string | null;
  usuario: string | null;
  fecha: string;
};

export type CreditoEvaluacionRow = EvaluacionCreditoAutomatica & {
  id: number;
  observacion: string | null;
  usuario: string | null;
  fecha: string;
};

export type CreditoDecisionRow = {
  id: number;
  decision: string;
  montoAprobado: number | null;
  plazoAprobado: number | null;
  tasaAprobada: number | null;
  cuotaAprobada: number | null;
  observacion: string | null;
  requiereComite: boolean;
  votosRequeridos: number | null;
  votosActuales: number | null;
  estadoComite: string | null;
  usuario: string | null;
  fecha: string;
};

export type CreditoDesembolsoRow = {
  id: number;
  valorDesembolso: number;
  fechaDesembolso: string;
  bancoDestino: string | null;
  tipoCuenta: string | null;
  numeroCuenta: string | null;
  referenciaPago: string | null;
  numeroOrden: string | null;
  estadoDesembolso: string;
  fechaOrden: string | null;
  fechaEjecucion: string | null;
  comprobantePago: string | null;
  numeroEgreso: string | null;
  medioPago: string | null;
  fechaConsignacion: string | null;
  observacion: string | null;
  usuario: string | null;
  fechaRegistro: string;
};

export type CuentaEgresoRow = {
  id: number;
  banco: string;
  tipoCuenta: 'AHORROS' | 'CORRIENTE';
  numeroCuenta: string;
  titular: string | null;
  activo: boolean;
  etiqueta: string;
};

export type CuentaEgresoInput = Pick<CuentaEgresoRow, 'banco' | 'tipoCuenta' | 'numeroCuenta' | 'titular' | 'activo'>;

export type CreditoFondeoRow = {
  id: number;
  idInversion: number;
  idInversionista: number;
  inversionista: string;
  valorAsignado: number;
  fechaAsignacion: string;
  observacion: string | null;
  usuario: string | null;
};

export type CreditoCuotaRow = {
  id: number;
  numero: number;
  fechaCorte: string;
  fechaPagoOportuno: string;
  fechaVencimiento: string;
  saldoInicial: number;
  capital: number;
  interes: number;
  cargos: number;
  valorCuota: number;
  diasMora: number;
  valorMora: number;
  capitalCausado: number;
  interesCausado: number;
  cargosCausados: number;
  moraCausada: number;
  fechaCausacion: string | null;
  valorPagado: number;
  saldoCuota: number;
  capitalPagado: number;
  interesPagado: number;
  cargosPagados: number;
  moraPagada: number;
  fechaUltimoPago: string | null;
  saldoFinal: number;
  estado: string;
  periodicidad: string;
  observacion: string | null;
};

export type RecaudoMasivoResultado = {
  referenciaLote: string | null;
  periodoNomina: string;
  fechaPago: string;
  totalFilas: number;
  aplicados: number;
  rechazados: number;
  valorAplicado: number;
  valorRechazado: number;
  resultados: Array<{
    fila: number;
    aplicado: boolean;
    creditoId: number | null;
    consecutivo: string | null;
    valorPago: number;
    mensaje: string;
  }>;
};

export type CreditoExtractoRow = {
  id: number;
  fecha: string;
  tipo: string;
  concepto: string;
  debito: number;
  credito: number;
  saldoContable: number;
  carteraCausada: number;
  interesCausado: number;
  moraCausada: number;
  recaudoAplicado: number;
  referenciaTipo: string | null;
  referenciaId: number | null;
  observacion: string | null;
  usuario: string | null;
  fechaRegistro: string;
};

export type CreditoPagoRow = {
  id: number;
  fechaPago: string;
  valorPago: number;
  saldoFavor: number;
  medioPago: string | null;
  referenciaPago: string | null;
  tipoRecaudo: string;
  periodoNomina: string | null;
  estadoPago: string;
  observacion: string | null;
  usuario: string | null;
  soportes: number;
  soporteNombre: string | null;
  soporteMimeType: string | null;
  fechaRegistro: string;
  aplicaciones: Array<{ cuota: number; capital: number; interes: number; cargos: number; mora: number; total: number }>;
};

export type FondeoDisponibleRow = {
  idInversion: number;
  idInversionista: number;
  inversionista: string;
  fechaInversion: string;
  montoInversion: number;
  montoAsignado: number;
  saldoDisponible: number;
  tasa: number;
  plazo: number;
};

export type FirmaCreditoRow = {
  id: number;
  creditoId: number;
  documentoGeneradoId: number;
  proveedor: string;
  externalDocumentId: string | null;
  signUrl: string | null;
  estado: string;
  firmanteNombre: string;
  firmanteCorreo: string | null;
  firmanteTelefono: string | null;
  documento?: string;
  documentoFirmado?: string | null;
  fechaEnvio: string | null;
  fechaFirma: string | null;
};

export type EvaluacionCreditoAutomatica = {
  recomendacion: 'APROBAR' | 'REVISAR' | 'RECHAZAR';
  puntaje: number;
  nivelRiesgo: 'BAJO' | 'MEDIO' | 'ALTO';
  bloqueos: string[];
  alertas: string[];
  positivos: string[];
  metricas: {
    ingresoBase: number | null;
    cuota: number;
    usoCapacidad: number | null;
    cargos: number;
    relacionCargos: number;
  };
};

export type CreditoExpediente = {
  credito: CreditoRow;
  evaluacionAutomatica?: EvaluacionCreditoAutomatica;
  sugerenciaCalendario?: {
    periodicidad: string;
    diaCorte: number;
    diaPagoOportuno: number;
    segundoDiaPagoNomina: number | null;
    ajustarFinSemana: boolean;
    moraDespuesVencimiento: number;
    tasaMoraMensual: number;
    primeraCuotaMesSiguiente: boolean;
    observacionCalendario: string | null;
    origen: string;
  };
  documentos: CreditoDocumentoRow[];
  etapas: CreditoEtapaRow[];
  liquidacion: CreditoLiquidacionRow[];
  liquidacionDefinitiva: CreditoLiquidacionDefinitivaRow | null;
  liquidacionesDefinitivas: CreditoLiquidacionDefinitivaRow[];
  historial: CreditoHistorialRow[];
  evaluaciones: CreditoEvaluacionRow[];
  decisiones: CreditoDecisionRow[];
  desembolsos: CreditoDesembolsoRow[];
  fondeos: CreditoFondeoRow[];
  cuotas: CreditoCuotaRow[];
  pagos: CreditoPagoRow[];
  extracto: CreditoExtractoRow[];
  perfilCliente: {
    netoEstimado: number | null;
    portal: {
      id: number | null;
      nombre: string | null;
      correo: string | null;
      telefono: string | null;
      cargo: string | null;
      tipoContrato: string | null;
      fechaIngreso: string | null;
      salario: number | null;
      neto: number | null;
      tieneEmbargos: boolean | null;
      correoConfirmado: boolean | null;
    };
    empleado: {
      nombre: string | null;
      cargo: string | null;
      salario: number | null;
      neto: number | null;
      banco: string | null;
      tipoCuenta: string | null;
      cuentaNomina: string | null;
      estadoCivil: string | null;
      personasCargo: number | null;
      tipoVivienda: string | null;
    };
    empresa: {
      nit: string | null;
      razonSocial: string | null;
      codigo: string | null;
      correo: string | null;
      telefono: string | null;
      representanteLegal: string | null;
    };
  } | null;
  siguienteAccion: string;
  puedeRechazar?: boolean;
  resumenEditable?: boolean;
};

export type SimulacionCredito = {
  producto: {
    id: number;
    nombre: string;
    tipoTasa: string | null;
    montoMinimo: number | null;
    montoMaximo: number | null;
    plazoMinimo: number | null;
    plazoMaximo: number | null;
  };
  resumen: {
    montoSolicitado: number;
    valorDesembolso: number;
    valorCredito: number;
    cargosFinanciados: number;
    descuentosDesembolso: number;
    plazo: number;
    tasaMensual: number;
    cuotaEstimada: number;
    cuotaBase: number;
    cargosPorCuota: number;
    totalIntereses: number;
    totalPagar: number;
  };
  evaluacion?: {
    aprobado: boolean;
    requiereRevision: boolean;
    alertas: string[];
    bloqueos: string[];
    reglas: { porcentajeEndeudamientoMaximo: number; antiguedadMinimaMeses: number; requiereEmpleadoActivo: boolean; bloqueaEmbargos: boolean };
    empleado: { id: number; nombre: string | null; salario: number; neto: number; estado: string | null; tieneEmbargos: boolean; antiguedadMeses: number | null } | null;
    capacidad: { base: number; cuota: number; capacidadMaxima: number; disponible: number; usoCapacidad: number | null } | null;
  };
  atributos: Array<{
    id: number;
    nombre: string;
    tipoAtributo: string;
    tipoCalculo: string;
    valor: number | null;
    porcentaje: number | null;
    valorCalculado: number;
    modoCalculo?: 'VALOR_FIJO' | 'PORCENTAJE' | 'FORMULA';
    tipoLimite?: 'MONTO' | 'EDAD';
    minimo?: number | null;
    maximo?: number | null;
    aplicaIva: boolean;
    obligatorio: boolean;
    prioridad: number;
    sumaALaCuota: boolean;
    sumaAlCredito: boolean;
    esDescuento: boolean;
  }>;
  plan: Array<{
    numero: number;
    saldoInicial: number;
    capital: number;
    interes: number;
    cuota: number;
    saldoFinal: number;
    cargos: number;
  }>;
  fianzaAplicada?: {
    id: number;
    nombre: string;
    idCalificacion: number;
    letra: string;
    porcentaje: number;
  } | null;
};

export type PortalCliente = {
  id: number;
  idEmpresa: number | null;
  empresa: string | null;
  codigoEmpresa: string | null;
  idEmpleadoEmpresa: number | null;
  identificacion: string;
  nombreCompleto: string;
  correo: string;
  telefono: string | null;
  cargo: string | null;
  tipoContrato: string | null;
  fechaIngreso: string | null;
  salario: number | null;
  neto: number | null;
  tieneEmbargos: boolean;
  correoConfirmado: boolean;
  perfilCompleto: boolean;
  estado: string | null;
};

export type PortalCatalogs = {
  tiposIdentificacion: IdentificationTypeRow[];
  tiposContrato: AddressCatalogItem[];
};

export type PortalAuthResponse = {
  token: string;
  cliente: PortalCliente;
  confirmationToken?: string;
};

export type PortalProductoCredito = {
  id: number;
  nombre: string;
  descripcion: string | null;
  montoMinimo: number | null;
  montoMaximo: number | null;
  plazoMinimo: number | null;
  plazoMaximo: number | null;
  tipoTasa: string | null;
  tipoCredito: string;
  tasaMensual: number | null;
};

export type PortalCreditosResponse = {
  resumen: {
    activos: number;
    solicitados: number;
    aprobados: number;
    rechazados: number;
  };
  creditos: Array<{
    id: number;
    consecutivo: string;
    producto: string;
    monto: number;
    plazo: number;
    cuota: number | null;
    estado: string;
    fecha: string;
  }>;
};

export const API_URL = import.meta.env.VITE_API_URL || "";

export type FianzaOpcion = { id: number | null; nombre: string; porcentaje: number };
export type EntradaCondiciones = { monto?: number; cuota?: number; plazo: number; idFianzaCalificacion: number | null };
export type PropuestaCondiciones = {
  id: number; monto: number; plazo: number; cuota: number; valorCredito: number; tasaMensual: number; fianza: FianzaOpcion | null;
  montoAnterior: number; plazoAnterior: number; cuotaAnterior: number | null; cuotaMaxima: number | null; observacion: string | null;
  estado: 'PENDIENTE' | 'ACEPTADA' | 'RECHAZADA' | 'ANULADA'; respuesta: string | null; usuario: string | null; fecha: string; fechaRespuesta: string | null;
};
export type CondicionesCredito = {
  actual: { monto: number; plazo: number; cuota: number | null; valorCredito: number | null; fianza: FianzaOpcion | null };
  limites: { montoMinimo: number | null; montoMaximo: number | null; plazoMinimo: number | null; plazoMaximo: number | null };
  cuotaMaxima: number | null; editable: boolean; fianzas: Array<FianzaOpcion & { id: number }>; propuestas: PropuestaCondiciones[];
};
export type SimulacionCondiciones = {
  monto: number; plazo: number; cuota: number; valorCredito: number; tasaMensual: number; cargosFinanciados: number; totalPagar: number;
  conceptos: Array<{ nombre: string; valor: number; porcentaje: number | null; clase: string }>;
  fianza: FianzaOpcion | null; cuotaMaxima: number | null; viable: boolean | null; valorMaximo: number | null;
};

export type TipoCertificado = 'AL_DIA' | 'PAZ_Y_SALVO' | 'DEUDA';
export type CertificadosCredito = {
  fechaCorte: string;
  tipos: Array<{ tipo: TipoCertificado; titulo: string; descripcion: string; disponible: boolean; motivo: string | null; nombreArchivo: string }>;
};

export async function request<T>(path: string, options: RequestInit = {}, token?: string, baseUrl = API_URL) {
  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: {
        // Fastify rejects a JSON content-type with an empty body (DELETE, POST without data)
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.headers ?? {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    });
  } catch {
    throw Object.assign(new Error('No se pudo conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.'), {
      status: 0
    });
  }

  const text = await response.text();
  let payload: { message?: string; issues?: Array<{ path?: string[]; message?: string }> } | null = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const issueMessage = Array.isArray(payload?.issues)
      ? payload.issues.map((issue) => `${issue.path?.join('.') || 'campo'}: ${issue.message}`).join(' | ')
      : null;
    const message = issueMessage || payload?.message || `Error ${response.status} al procesar la solicitud`;
    const error = new Error(message) as Error & { status?: number; details?: unknown };
    error.status = response.status;
    error.details = payload;
    throw error;
  }

  return payload as T;
}

export const api = {
  getDashboardGerencial: (token: string, fechaInicio = '', fechaFin = '', idLineaNegocio = '') => {
    const query = new URLSearchParams();
    if (idLineaNegocio) query.set('idLineaNegocio', idLineaNegocio);
    if (fechaInicio) query.set('fechaInicio', fechaInicio);
    if (fechaFin) query.set('fechaFin', fechaFin);
    const suffix = query.size ? `?${query.toString()}` : '';
    return request<DashboardGerencial>(`/api/v1/dashboard/gerencial${suffix}`, {}, token);
  },
  getReporteOperativo: (token: string, filters: { fechaInicio?: string; fechaFin?: string; idEmpresa?: string; idProducto?: string; estado?: string }) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) query.set(key, value);
    });
    const suffix = query.size ? `?${query.toString()}` : '';
    return request<OperativoReporte>(`/api/v1/dashboard/operativo${suffix}`, {}, token);
  },
  getReporteCartera: (token: string, filters: { fechaInicio?: string; fechaFin?: string; idEmpresa?: string; idProducto?: string; idSocio?: string; estado?: string; idLineaNegocio?: string }) => {
    const query = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value) query.set(key, value);
    });
    const suffix = query.size ? `?${query.toString()}` : '';
    return request<CarteraReporte>(`/api/v1/dashboard/cartera${suffix}`, {}, token);
  },
  listDocumentTemplates: (token: string) => request<DocumentTemplateRow[]>('/api/v1/documentos/plantillas', {}, token),
  getDocumentTemplate: (token: string, id: number) => request<DocumentTemplateDetail>(`/api/v1/documentos/plantillas/${id}`, {}, token),
  listDocumentVariables: (token: string) => request<DocumentVariable[]>('/api/v1/documentos/variables', {}, token),
  createDocumentTemplate: (token: string, body: unknown) =>
    request<DocumentTemplateDetail>('/api/v1/documentos/plantillas', { method: 'POST', body: JSON.stringify(body) }, token),
  createDocumentTemplateVersion: (token: string, id: number, body: unknown) =>
    request<{ idVersion: number }>(`/api/v1/documentos/plantillas/${id}/versiones`, { method: 'POST', body: JSON.stringify(body) }, token),
  generateDocument: (token: string, templateId: number, creditoId: number) =>
    request<{ id: number; fileName: string; hash: string }>(`/api/v1/documentos/plantillas/${templateId}/generar`, {
      method: 'POST', body: JSON.stringify({ creditoId })
    }, token),
  getGeneratedDocumentPdf: async (token: string, id: number) => {
    const response = await fetch(`${API_URL}/api/v1/documentos/generados/${id}/pdf`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error('No se pudo abrir el documento generado');
    return response.blob();
  },
  uploadTemplatePdfBase: async (token: string, templateId: number, file: File) => {
    const data = new FormData();
    data.append('file', file);
    const response = await fetch(`${API_URL}/api/v1/documentos/plantillas/${templateId}/pdf-base`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: data
    });
    if (!response.ok) throw new Error('No se pudo cargar el PDF base');
    return response.json() as Promise<{ fileName: string; hash: string; pages: number }>;
  },
  getTemplatePdfBase: async (token: string, templateId: number) => {
    const response = await fetch(`${API_URL}/api/v1/documentos/plantillas/${templateId}/pdf-base`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('La plantilla no tiene un PDF base');
    return response.arrayBuffer();
  },
  listTemplatePdfFields: (token: string, templateId: number) =>
    request<PdfTemplateField[]>(`/api/v1/documentos/plantillas/${templateId}/campos-pdf`, {}, token),
  saveTemplatePdfFields: (token: string, templateId: number, campos: PdfTemplateField[]) =>
    request<PdfTemplateField[]>(`/api/v1/documentos/plantillas/${templateId}/campos-pdf`, {
      method: 'PUT', body: JSON.stringify({ campos })
    }, token),
  login: (username: string, password: string) =>
    request<LoginResponse>('/api/v1/security/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  loginConPerfil: (username: string, password: string, perfil?: PerfilIngreso['codigo']) =>
    request<LoginResponse | LoginElegirPerfil>('/api/v1/security/auth/login', { method: 'POST', body: JSON.stringify({ username, password, perfil }) }),
  me: (token: string) => request<SecurityUser>('/api/v1/security/auth/me', {}, token),
  listUsers: (token: string) => request<UserRow[]>('/api/v1/security/usuarios', {}, token),
  listRoles: (token: string) => request<RoleRow[]>('/api/v1/security/roles', {}, token),
  saveMarca: (token: string, body: { nombreComercial: string; colorPrimario: string; colorAcento: string; logo?: { mimeType: string; base64: string } | null; banner?: { mimeType: string; base64: string } | null; bannerInterno?: { mimeType: string; base64: string } | null }) =>
    request<Branding>('/api/v1/plataforma/marca', { method: 'PUT', body: JSON.stringify(body) }, token),
  getPlataformaConfig: (token: string) => request<ConfigPlataforma>('/api/v1/plataforma/config', {}, token),
  savePlataformaConfig: (token: string, body: ConfigPlataformaInput) =>
    request<ConfigPlataforma>('/api/v1/plataforma/config', { method: 'PUT', body: JSON.stringify(body) }, token),
  savePlataformaLogo: (token: string, archivo: { mimeType: string; base64: string } | null) =>
    request<ConfigPlataforma>('/api/v1/plataforma/logo', { method: 'PUT', body: JSON.stringify({ archivo }) }, token),
  listPermissions: (token: string) => request<PermissionRow[]>('/api/v1/security/permisos', {}, token),
  listCatalogModules: (token: string) => request<CatalogModule[]>('/api/v1/security/catalogo/modulos', {}, token),
  listMyModules: (token: string) => request<CatalogModule[]>('/api/v1/security/catalogo/mis-modulos', {}, token),
  listIdentificationTypes: (token: string) => request<IdentificationTypeRow[]>('/api/v1/security/catalogo/tipos-identificacion', {}, token),
  createUser: (token: string, body: unknown) => request<SecurityUser>('/api/v1/security/usuarios', { method: 'POST', body: JSON.stringify(body) }, token),
  updateUser: (token: string, userId: number, body: unknown) => request<SecurityUser>(`/api/v1/security/usuarios/${userId}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteUser: (token: string, userId: number) => request<unknown>(`/api/v1/security/usuarios/${userId}`, { method: 'DELETE' }, token),
  createRole: (token: string, body: unknown) => request<RoleRow>('/api/v1/security/roles', { method: 'POST', body: JSON.stringify(body) }, token),
  createPermission: (token: string, body: unknown) => request<PermissionRow>('/api/v1/security/permisos', { method: 'POST', body: JSON.stringify(body) }, token),
  createModule: (token: string, body: CreateModuleBody) => request<CatalogModule>('/api/v1/security/modulos', { method: 'POST', body: JSON.stringify(body) }, token),
  createSubmodule: (token: string, body: CreateSubmoduleBody) =>
    request<CatalogSubmodule>('/api/v1/security/submodulos', { method: 'POST', body: JSON.stringify(body) }, token),
  listLineasNegocio: (token: string) => request<LineaNegocio[]>('/api/v1/security/lineas-negocio', {}, token),
  listAsesoresUsuarios: (token: string) =>
    request<Array<{ id: number; nombre: string; codigo: string | null; idUsuario: number | null }>>('/api/v1/security/usuarios/asesores', {}, token),
  updateAsesorUsuario: (token: string, userId: number, comercialId: number | null) =>
    request<{ updated: boolean }>(`/api/v1/security/usuarios/${userId}/asesor`, { method: 'PUT', body: JSON.stringify({ comercialId }) }, token),
  getLineasUsuario: (token: string, userId: number) => request<number[]>(`/api/v1/security/usuarios/${userId}/lineas-negocio`, {}, token),
  updateLineasUsuario: (token: string, userId: number, lineaIds: number[]) =>
    request<{ updated: boolean }>(`/api/v1/security/usuarios/${userId}/lineas-negocio`, { method: 'PUT', body: JSON.stringify({ lineaIds }) }, token),
  updateUserRoles: (token: string, userId: number, roleIds: number[]) =>
    request<{ updated: boolean }>(`/api/v1/security/usuarios/${userId}/roles`, { method: 'PUT', body: JSON.stringify({ roleIds }) }, token),
  getRolePermissions: (token: string, roleId: number) => request<PermissionRow[]>(`/api/v1/security/roles/${roleId}/permisos`, {}, token),
  updateRolePermissions: (token: string, roleId: number, permissionIds: number[]) =>
    request<{ updated: boolean }>(`/api/v1/security/roles/${roleId}/permisos`, { method: 'PUT', body: JSON.stringify({ permissionIds }) }, token),
  updatePassword: (token: string, userId: number, contrasena: string) =>
    request<{ updated: boolean }>(`/api/v1/security/usuarios/${userId}/contrasena`, { method: 'PATCH', body: JSON.stringify({ contrasena }) }, token),
  cambiarContrasenaPropia: (token: string, body: { actual: string; nueva: string }) =>
    request<{ updated: boolean }>('/api/v1/security/auth/cambiar-contrasena', { method: 'POST', body: JSON.stringify(body) }, token),
  listAddressCatalogs: (token: string) => request<AddressCatalogs>('/api/v1/empresas/catalogos-direccion', {}, token),
  listEmployeeCatalogs: (token: string) => request<EmployeeCatalogs>('/api/v1/empresas/catalogos-empleados', {}, token),
  listEmpresas: (token: string) => request<EmpresaRow[]>('/api/v1/empresas', {}, token),
  createEmpresa: (token: string, body: unknown) => request<EmpresaRow>('/api/v1/empresas', { method: 'POST', body: JSON.stringify(body) }, token),
  updateEmpresa: (token: string, empresaId: number, body: unknown) =>
    request<EmpresaRow>(`/api/v1/empresas/${empresaId}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  listEmpleadosEmpresa: (token: string, empresaId: number) => request<EmpleadoEmpresaRow[]>(`/api/v1/empresas/${empresaId}/empleados`, {}, token),
  createEmpleadoEmpresa: (token: string, empresaId: number, body: unknown) =>
    request<EmpleadoEmpresaRow>(`/api/v1/empresas/${empresaId}/empleados`, { method: 'POST', body: JSON.stringify(body) }, token),
  updateEmpleadoEmpresa: (token: string, empresaId: number, empleadoId: number, body: unknown) =>
    request<{ updated: boolean }>(`/api/v1/empresas/${empresaId}/empleados/${empleadoId}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  updateEmpleadoEstado: (token: string, empresaId: number, empleadoId: number, activo: boolean) =>
    request<{ updated: boolean; creditosConSaldo: number }>(`/api/v1/empresas/${empresaId}/empleados/${empleadoId}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }, token),
  updateEmpresaEstado: (token: string, empresaId: number, activo: boolean) =>
    request<unknown>(`/api/v1/empresas/${empresaId}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }, token),
  listUsuariosEmpresa: (token: string, empresaId: number) => request<UsuarioEmpresaRow[]>(`/api/v1/empresas/${empresaId}/usuarios`, {}, token),
  createUsuarioEmpresa: (token: string, empresaId: number, body: unknown) =>
    request<UsuarioEmpresaRow[]>(`/api/v1/empresas/${empresaId}/usuarios`, { method: 'POST', body: JSON.stringify(body) }, token),
  bulkCreateEmpleadosEmpresa: (token: string, empresaId: number, empleados: unknown[]) =>
    request<{ total: number; empleados: EmpleadoEmpresaRow[] }>(`/api/v1/empresas/${empresaId}/empleados/carga-masiva`, { method: 'POST', body: JSON.stringify({ empleados }) }, token),
  listSociosCatalogs: (token: string) => request<SociosCatalogs>('/api/v1/socios/catalogos', {}, token),
  listSocios: (token: string) => request<SocioRow[]>('/api/v1/socios', {}, token),
  createSocio: (token: string, body: unknown) => request<SocioRow>('/api/v1/socios', { method: 'POST', body: JSON.stringify(body) }, token),
  updateSocio: (token: string, id: number, body: unknown) => request<SocioRow>(`/api/v1/socios/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  listInversionesSocio: (token: string, socioId: number) => request<InversionRow[]>(`/api/v1/socios/${socioId}/inversiones`, {}, token),
  createInversionSocio: (token: string, socioId: number, body: unknown) =>
    request<InversionRow>(`/api/v1/socios/${socioId}/inversiones`, { method: 'POST', body: JSON.stringify(body) }, token),
  listAliadosCatalogs: (token: string) => request<AliadosCatalogs>('/api/v1/aliados/catalogos', {}, token),
  listAliados: (token: string) => request<AliadoRow[]>('/api/v1/aliados', {}, token),
  createAliado: (token: string, body: unknown) => request<AliadoRow>('/api/v1/aliados', { method: 'POST', body: JSON.stringify(body) }, token),
  updateAliado: (token: string, id: number, body: unknown) => request<AliadoRow>(`/api/v1/aliados/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  listComercialesCatalogs: (token: string) => request<ComercialesCatalogs>('/api/v1/comerciales/catalogos', {}, token),
  listLibranzeras: (token: string) => request<LibranzeraRow[]>('/api/v1/comerciales/libranzeras', {}, token),
  createLibranzera: (token: string, body: unknown) => request<LibranzeraRow>('/api/v1/comerciales/libranzeras', { method: 'POST', body: JSON.stringify(body) }, token),
  listComerciales: (token: string) => request<ComercialRow[]>('/api/v1/comerciales/vendedores', {}, token),
  createComercial: (token: string, body: unknown) => request<ComercialRow>('/api/v1/comerciales/vendedores', { method: 'POST', body: JSON.stringify(body) }, token),
  updateComercial: (token: string, id: number, body: unknown) => request<ComercialRow>(`/api/v1/comerciales/vendedores/${id}`, { method: 'PATCH', body: JSON.stringify(body) }, token),
  createUsuarioVendedor: (token: string, id: number, body: { nombreUsuario: string; contrasena: string }) =>
    request<{ id: number; usuario: string }>(`/api/v1/comerciales/vendedores/${id}/usuario`, { method: 'POST', body: JSON.stringify(body) }, token),
  updateComercialEstado: (token: string, id: number, activo: boolean) =>
    request<ComercialRow>(`/api/v1/comerciales/vendedores/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }, token),
  listProductosCreditoCatalogs: (token: string) => request<ProductosCreditoCatalogs>('/api/v1/productos-creditos/catalogos', {}, token),
  listTblAtributos: (token: string) =>
    request<TblAtributoRow[]>('/api/v1/productos-creditos/atributos-catalogo', {}, token),
  createTblAtributo: (token: string, body: unknown) =>
    request<TblAtributoRow>('/api/v1/productos-creditos/atributos-catalogo', { method: 'POST', body: JSON.stringify(body) }, token),
  updateTblAtributo: (token: string, id: number, body: unknown) =>
    request<TblAtributoRow>(`/api/v1/productos-creditos/atributos-catalogo/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  updateTblAtributoEstado: (token: string, id: number, activo: boolean) =>
    request<TblAtributoRow>(`/api/v1/productos-creditos/atributos-catalogo/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }, token),
  deleteTblAtributo: (token: string, id: number) =>
    request<{ deleted: boolean }>(`/api/v1/productos-creditos/atributos-catalogo/${id}`, { method: 'DELETE' }, token),
  listProductosCredito: (token: string) => request<ProductoCreditoRow[]>('/api/v1/productos-creditos', {}, token),
  createTipoCalculoCredito: (token: string, body: unknown) => request<FormulaCalculoRow>('/api/v1/productos-creditos/formulas', { method: 'POST', body: JSON.stringify(body) }, token),
  updateTipoCalculoCredito: (token: string, id: number, body: unknown) => request<FormulaCalculoRow>(`/api/v1/productos-creditos/formulas/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteTipoCalculoCredito: (token: string, id: number) => request<{ deleted: boolean }>(`/api/v1/productos-creditos/formulas/${id}`, { method: 'DELETE' }, token),
  listParametrosFinancieros: (token: string) => request<ParametroFinancieroRow[]>('/api/v1/productos-creditos/parametros', {}, token),
  panelParametros: (token: string, filtro: FiltroParametros, search: string) =>
    request<PanelParametros>(`/api/v1/productos-creditos/parametros/panel?${new URLSearchParams({ filtro, search })}`, {}, token),
  vistaPreviaParametro: (token: string, body: VigenciaParametroInput & { id?: number }) =>
    request<{ valido: boolean; errores: string[]; mensajes: MensajeParametro[] }>('/api/v1/productos-creditos/parametros/vista-previa', { method: 'POST', body: JSON.stringify(body) }, token),
  guardarParametro: (token: string, body: VigenciaParametroInput, id?: number) =>
    request<{ id: number; mensajes: MensajeParametro[] }>(`/api/v1/productos-creditos/parametros${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }, token),
  eliminarParametro: (token: string, id: number) =>
    request<{ ok: boolean }>(`/api/v1/productos-creditos/parametros/${id}`, { method: 'DELETE' }, token),
  unificarParametro: (token: string, codigo: string) =>
    request<{ desactivados: number }>(`/api/v1/productos-creditos/parametros/${encodeURIComponent(codigo)}/unificar`, { method: 'POST' }, token),
  createProductoCredito: (token: string, body: unknown) => request<ProductoCreditoRow>('/api/v1/productos-creditos', { method: 'POST', body: JSON.stringify(body) }, token),
  updateProductoCredito: (token: string, id: number, body: unknown) => request<ProductoCreditoRow>(`/api/v1/productos-creditos/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  updateProductoCreditoEstado: (token: string, id: number, activo: boolean) => request<ProductoCreditoRow>(`/api/v1/productos-creditos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ activo }) }, token),
  createProductoCreditoVersion: (token: string, id: number) => request<ProductoCreditoRow>(`/api/v1/productos-creditos/${id}/versiones`, { method: 'POST' }, token),
  deleteProductoCredito: (token: string, id: number) => request<{ deleted: boolean }>(`/api/v1/productos-creditos/${id}`, { method: 'DELETE' }, token),
  listProductoAtributos: (token: string, productoId: number) => request<ProductoAtributoRow[]>(`/api/v1/productos-creditos/${productoId}/atributos`, {}, token),
  createProductoAtributo: (token: string, productoId: number, body: unknown) =>
    request<ProductoAtributoRow[]>(`/api/v1/productos-creditos/${productoId}/atributos`, { method: 'POST', body: JSON.stringify(body) }, token),
  updateProductoAtributo: (token: string, productoId: number, atributoId: number, body: unknown) =>
    request<ProductoAtributoRow[]>(`/api/v1/productos-creditos/${productoId}/atributos/${atributoId}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteProductoAtributo: (token: string, productoId: number, atributoId: number) =>
    request<ProductoAtributoRow[]>(`/api/v1/productos-creditos/${productoId}/atributos/${atributoId}`, { method: 'DELETE' }, token),
  listProductoConvenios: (token: string, productoId: number) => request<ProductoConvenioRow[]>(`/api/v1/productos-creditos/${productoId}/convenios`, {}, token),
  saveProductoConvenio: (token: string, productoId: number, body: unknown) =>
    request<ProductoConvenioRow[]>(`/api/v1/productos-creditos/${productoId}/convenios`, { method: 'POST', body: JSON.stringify(body) }, token),
  deleteProductoConvenio: (token: string, productoId: number, convenioId: number) =>
    request<ProductoConvenioRow[]>(`/api/v1/productos-creditos/${productoId}/convenios/${convenioId}`, { method: 'DELETE' }, token),
  listProductoDocumentos: (token: string, productoId: number) => request<ProductoDocumentoRow[]>(`/api/v1/productos-creditos/${productoId}/documentos`, {}, token),
  createProductoDocumento: (token: string, productoId: number, body: unknown) =>
    request<ProductoDocumentoRow[]>(`/api/v1/productos-creditos/${productoId}/documentos`, { method: 'POST', body: JSON.stringify(body) }, token),
  updateProductoDocumento: (token: string, productoId: number, documentoId: number, body: unknown) =>
    request<ProductoDocumentoRow[]>(`/api/v1/productos-creditos/${productoId}/documentos/${documentoId}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteProductoDocumento: (token: string, productoId: number, documentoId: number) =>
    request<ProductoDocumentoRow[]>(`/api/v1/productos-creditos/${productoId}/documentos/${documentoId}`, { method: 'DELETE' }, token),
  listProductoEtapas: (token: string, productoId: number) => request<ProductoEtapaRow[]>(`/api/v1/productos-creditos/${productoId}/etapas`, {}, token),
  createProductoEtapa: (token: string, productoId: number, body: unknown) =>
    request<ProductoEtapaRow[]>(`/api/v1/productos-creditos/${productoId}/etapas`, { method: 'POST', body: JSON.stringify(body) }, token),
  updateProductoEtapa: (token: string, productoId: number, etapaId: number, body: unknown) =>
    request<ProductoEtapaRow[]>(`/api/v1/productos-creditos/${productoId}/etapas/${etapaId}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteProductoEtapa: (token: string, productoId: number, etapaId: number) =>
    request<ProductoEtapaRow[]>(`/api/v1/productos-creditos/${productoId}/etapas/${etapaId}`, { method: 'DELETE' }, token),
  listCreditosCatalogs: (token: string) => request<CreditosCatalogs>('/api/v1/creditos/catalogos', {}, token),
  asignarAsesorCredito: (token: string, creditoId: number, comercialId: number | null) =>
    request<{ updated: boolean }>(`/api/v1/creditos/${creditoId}/asesor`, { method: 'PUT', body: JSON.stringify({ comercialId }) }, token),
  getReporteCreditos: (token: string, filtros: ReporteCreditosFiltros) => {
    const query = new URLSearchParams(Object.entries(filtros).filter(([, v]) => v) as [string, string][]);
    return request<ReporteCreditos>(`/api/v1/creditos/reporte${query.size ? `?${query}` : ''}`, {}, token);
  },
  listCreditos: (token: string) => request<CreditoRow[]>('/api/v1/creditos', {}, token),
  catalogosSimulacion: (token: string) => request<CatalogosSimulacion>('/api/v1/creditos/simulacion/catalogos', {}, token),
  contextoSimulacion: (token: string, productoId: number) =>
    request<{ atributos: ProductoAtributoRow[]; formulas: FormulaCalculoRow[]; parametros: ParametroFinancieroRow[] }>(`/api/v1/creditos/simulacion/productos/${productoId}`, {}, token),
  simularCredito: (token: string, body: unknown) => request<SimulacionCredito>('/api/v1/creditos/simular', { method: 'POST', body: JSON.stringify(body) }, token),
  listLineasSimulacion: (token: string, idEmpresa?: number) =>
    request<Array<{ id: number; nombre: string; montoMinimo: number | null; montoMaximo: number | null; plazoMinimo: number | null; plazoMaximo: number | null }>>(
      `/api/v1/creditos/simulacion/lineas${idEmpresa ? `?idEmpresa=${idEmpresa}` : ''}`,
      {},
      token
    ),
  createCredito: (token: string, body: unknown) => request<CreditoRow>('/api/v1/creditos', { method: 'POST', body: JSON.stringify(body) }, token),
  listCreditoDocumentos: (token: string, creditoId: number) => request<CreditoDocumentoRow[]>(`/api/v1/creditos/${creditoId}/documentos`, {}, token),
  listCreditoEtapas: (token: string, creditoId: number) => request<CreditoEtapaRow[]>(`/api/v1/creditos/${creditoId}/etapas`, {}, token),
  getCreditoExpediente: (token: string, creditoId: number) => request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/expediente`, {}, token),
  registrarEvaluacionCredito: (token: string, creditoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/evaluacion`, { method: 'POST', body: JSON.stringify(body) }, token),
  registrarLiquidacionDefinitiva: (token: string, creditoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/liquidacion-definitiva`, { method: 'POST', body: JSON.stringify(body) }, token),
  anularLiquidacionDefinitiva: (token: string, liquidacionId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/liquidaciones/${liquidacionId}/anulacion`, { method: 'POST', body: JSON.stringify(body) }, token),
  decideCredito: (token: string, creditoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/decision`, { method: 'POST', body: JSON.stringify(body) }, token),
  comprasCarteraDesembolso: (token: string, creditoId: number) =>
    request<ComprasCarteraDesembolso>(`/api/v1/creditos/${creditoId}/desembolso/compras-cartera`, {}, token),
  registrarDesembolso: (token: string, creditoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/desembolso`, { method: 'POST', body: JSON.stringify(body) }, token),
  listCuentasEgreso: (token: string, activas = false) =>
    request<CuentaEgresoRow[]>(`/api/v1/creditos/cuentas-egreso${activas ? '?activas=true' : ''}`, {}, token),
  guardarCuentaEgreso: (token: string, body: CuentaEgresoInput, id?: number) =>
    request<CuentaEgresoRow>(`/api/v1/creditos/cuentas-egreso${id ? `/${id}` : ''}`, { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }, token),
  siguienteNumeroEgreso: (token: string) => request<{ numeroEgreso: string }>('/api/v1/creditos/egresos/siguiente', {}, token),
  anularDesembolsoCredito: (token: string, desembolsoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/desembolsos/${desembolsoId}/anulacion`, { method: 'POST', body: JSON.stringify(body) }, token),
  causarCredito: (token: string, creditoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/causacion`, { method: 'POST', body: JSON.stringify(body) }, token),
  listOpcionesFondeo: (token: string) => request<FondeoDisponibleRow[]>('/api/v1/creditos/fondeo/opciones', {}, token),
  asignarFondeoCredito: (token: string, creditoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/fondeo`, { method: 'POST', body: JSON.stringify(body) }, token),
  registrarPagoCredito: (token: string, creditoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/pagos`, { method: 'POST', body: JSON.stringify(body) }, token),
  reversarPagoCredito: (token: string, pagoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/pagos/${pagoId}/reverso`, { method: 'POST', body: JSON.stringify(body) }, token),
  registrarRecaudoMasivo: (token: string, body: unknown) =>
    request<RecaudoMasivoResultado>('/api/v1/creditos/recaudos/masivo', { method: 'POST', body: JSON.stringify(body) }, token),
  uploadCreditoPagoSoporte: async (token: string, pagoId: number, file: File) => {
    const data = new FormData();
    data.append('file', file);
    const response = await fetch(`${API_URL}/api/v1/creditos/pagos/${pagoId}/soporte`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: data
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload?.message || 'No se pudo cargar el soporte de pago');
    return payload as CreditoExpediente;
  },
  certificadosCredito: (token: string, creditoId: number) => request<CertificadosCredito>(`/api/v1/creditos/${creditoId}/certificados`, {}, token),
  generarCertificado: async (token: string, creditoId: number, tipo: TipoCertificado) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/${creditoId}/certificados/${tipo}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || 'No se pudo generar el certificado');
    return response.blob();
  },
  getCreditoPagoSoporte: async (token: string, pagoId: number) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/pagos/${pagoId}/soporte`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('No se pudo abrir el soporte de pago');
    return response.blob();
  },
  updateCreditoEtapa: (token: string, etapaId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/etapas/${etapaId}`, { method: 'PATCH', body: JSON.stringify(body) }, token),
  updateCreditoDocumento: (token: string, documentoId: number, body: unknown) =>
    request<CreditoExpediente>(`/api/v1/creditos/documentos/${documentoId}`, { method: 'PATCH', body: JSON.stringify(body) }, token),
  uploadCreditoDocumentoArchivo: async (token: string, documentoId: number, file: File) => {
    const data = new FormData();
    data.append('file', file);
    const response = await fetch(`${API_URL}/api/v1/creditos/documentos/${documentoId}/archivo`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: data
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload?.message || 'No se pudo cargar el archivo');
    return payload as CreditoExpediente;
  },
  listEstudiosCredito: (token: string, creditoId: number) => request<EstudioCreditoRow[]>(`/api/v1/creditos/${creditoId}/estudios`, {}, token),
  listTrasladosCredito: (token: string, creditoId: number) => request<TrasladoCredito[]>(`/api/v1/creditos/${creditoId}/traslados`, {}, token),
  editarResumenCredito: (token: string, creditoId: number, body: { idProductoCredito: number; monto: number; plazo: number; observacion: string | null }) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/resumen`, { method: 'PUT', body: JSON.stringify(body) }, token),
  rechazarCredito: (token: string, creditoId: number, motivo: string) =>
    request<CreditoExpediente>(`/api/v1/creditos/${creditoId}/rechazo`, { method: 'POST', body: JSON.stringify({ motivo }) }, token),
  trasladarPagaduria: (token: string, creditoId: number, body: { idEmpresa: number | null; fechaEfectiva: string; motivo: string; observacion: string | null }) =>
    request<{ id: number; empresaAnterior: string | null; empresaNueva: string | null; saldo: number; empleadoInactivado: boolean }>(`/api/v1/creditos/${creditoId}/traslado-pagaduria`, { method: 'POST', body: JSON.stringify(body) }, token),
  condicionesCredito: (token: string, creditoId: number) => request<CondicionesCredito>(`/api/v1/creditos/${creditoId}/condiciones`, {}, token),
  simularCondiciones: (token: string, creditoId: number, body: EntradaCondiciones) =>
    request<SimulacionCondiciones>(`/api/v1/creditos/${creditoId}/condiciones/simular`, { method: 'POST', body: JSON.stringify(body) }, token),
  crearPropuesta: (token: string, creditoId: number, body: EntradaCondiciones & { observacion?: string | null }) =>
    request<CondicionesCredito & { notificacion: { enviado: boolean; detalle: string } }>(`/api/v1/creditos/${creditoId}/propuestas`, { method: 'POST', body: JSON.stringify(body) }, token),
  anularPropuesta: (token: string, creditoId: number, propuestaId: number) =>
    request<CondicionesCredito>(`/api/v1/creditos/${creditoId}/propuestas/${propuestaId}/anular`, { method: 'POST' }, token),
  registrarEstudioCredito: (token: string, creditoId: number, body: { tipo: TipoEstudio; variables: VariablesEstudio; porcentaje: number; observacion?: string }) =>
    request<EstudioCreditoRow[]>(`/api/v1/creditos/${creditoId}/estudios`, { method: 'POST', body: JSON.stringify(body) }, token),
  listDocumentosAdicionales: (token: string, creditoId: number) =>
    request<DocumentoAdicionalRow[]>(`/api/v1/creditos/${creditoId}/documentos-adicionales`, {}, token),
  subirDocumentoAdicional: async (token: string, creditoId: number, descripcion: string, file: File) => {
    const data = new FormData();
    data.append('descripcion', descripcion); // must precede the file so the server reads it
    data.append('file', file);
    const response = await fetch(`${API_URL}/api/v1/creditos/${creditoId}/documentos-adicionales`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: data
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) throw new Error(payload?.message || 'No se pudo cargar el documento');
    return payload as DocumentoAdicionalRow[];
  },
  anularDocumentoAdicional: (token: string, documentoId: number, motivo: string) =>
    request<DocumentoAdicionalRow[]>(`/api/v1/creditos/documentos-adicionales/${documentoId}/anular`, { method: 'POST', body: JSON.stringify({ motivo }) }, token),
  getDocumentoAdicionalArchivo: async (token: string, documentoId: number) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/documentos-adicionales/${documentoId}/archivo`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error('No se pudo abrir el documento');
    return response.blob();
  },
  getVisacion: (token: string, creditoId: number) => request<VisacionInfo>(`/api/v1/creditos/${creditoId}/visacion`, {}, token),
  previewVisacion: async (token: string, creditoId: number, extras: VisacionExtras) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/${creditoId}/visacion/preview`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(extras)
    });
    if (!response.ok) throw new Error((await response.json().catch(() => null))?.message || 'No se pudo generar la carta');
    return response.blob();
  },
  enviarVisacion: (token: string, creditoId: number, body: { para: string; copia?: string; mensaje?: string; extras: VisacionExtras }) =>
    request<{ enviado: boolean; detalle: string; visaciones: VisacionRow[] }>(`/api/v1/creditos/${creditoId}/visacion/enviar`, { method: 'POST', body: JSON.stringify(body) }, token),
  registrarAprobacionEmpresa: (token: string, creditoId: number, body: AprobacionEmpresaInput) =>
    request<AprobacionEmpresaRow>(`/api/v1/creditos/${creditoId}/visacion/aprobacion-empresa`, { method: 'POST', body: JSON.stringify(body) }, token),
  getAprobacionEmpresaArchivo: async (token: string, aprobacionId: number) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/aprobaciones-empresa/${aprobacionId}/archivo`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error('No se pudo abrir el soporte de la empresa');
    return response.blob();
  },
  getVisacionPdf: async (token: string, visacionId: number) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/visaciones/${visacionId}/pdf`, { headers: { Authorization: `Bearer ${token}` } });
    if (!response.ok) throw new Error('No se pudo abrir la carta');
    return response.blob();
  },
  listSoportesCliente: (token: string, creditoId: number) => request<SoportesClienteResponse>(`/api/v1/creditos/${creditoId}/soportes-cliente`, {}, token),
  revisarSoporteCliente: (token: string, soporteId: number, body: { estado: 'APROBADO' | 'RECHAZADO'; observacion?: string }) =>
    request<SoportesClienteResponse>(`/api/v1/creditos/soportes-cliente/${soporteId}`, { method: 'PATCH', body: JSON.stringify(body) }, token),
  getSoporteClienteArchivo: async (token: string, soporteId: number) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/soportes-cliente/${soporteId}/archivo`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('No se pudo abrir el archivo');
    return response.blob();
  },
  getCreditoDocumentoArchivo: async (token: string, documentoId: number) => {
    const response = await fetch(`${API_URL}/api/v1/creditos/documentos/${documentoId}/archivo`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('No se pudo abrir el archivo');
    return response.blob();
  },
  listFirmasCredito: (token: string, creditoId: number) => request<FirmaCreditoRow[]>(`/api/v1/firmas/creditos/${creditoId}`, {}, token),
  crearFirmaCredito: (token: string, body: unknown) =>
    request<FirmaCreditoRow>('/api/v1/firmas', { method: 'POST', body: JSON.stringify(body) }, token),
  updateFirmaEstado: (token: string, firmaId: number, estado: string) =>
    request<FirmaCreditoRow>(`/api/v1/firmas/${firmaId}/estado`, { method: 'PATCH', body: JSON.stringify({ estado }) }, token),
  vistaPreviaDocumento: async (token: string, creditoId: number, documento: string) => {
    const response = await fetch(`${API_URL}/api/v1/firmas/docusign/creditos/${creditoId}/vista-previa?documento=${encodeURIComponent(documento)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { message?: string } | null)?.message || 'No se pudo generar el documento');
    return response.blob();
  },
  getFirmaPdfFirmado: async (token: string, firmaId: number) => {
    const response = await fetch(`${API_URL}/api/v1/firmas/${firmaId}/pdf-firmado`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!response.ok) throw new Error('No se pudo abrir el PDF firmado');
    return response.blob();
  },
  listPortalCatalogs: () => request<PortalCatalogs>('/api/v1/portal/catalogos'),
  registerPortalClient: (body: unknown) => request<PortalAuthResponse>('/api/v1/portal/registro', { method: 'POST', body: JSON.stringify(body) }),
  loginPortalClient: (identificacion: string, password: string) =>
    request<PortalAuthResponse>('/api/v1/portal/login', { method: 'POST', body: JSON.stringify({ identificacion, password }) }),
  forgotPortalPassword: (correo: string) =>
    request<{ sent: boolean; emailSent?: boolean; resetUrl?: string }>('/api/v1/portal/forgot-password', { method: 'POST', body: JSON.stringify({ correo }) }),
  resetPortalPassword: (token: string, password: string) =>
    request<{ updated: boolean }>('/api/v1/portal/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) }),
  confirmPortalEmail: (token: string) =>
    request<PortalCliente>('/api/v1/portal/confirm-email', { method: 'POST', body: JSON.stringify({ token }) }),
  mePortal: (token: string) => request<PortalCliente>('/api/v1/portal/me', {}, token),
  completePortalLaborProfile: (token: string, body: unknown) =>
    request<PortalCliente>('/api/v1/portal/perfil-laboral', { method: 'PUT', body: JSON.stringify(body) }, token),
  listPortalProductos: (token: string) => request<PortalProductoCredito[]>('/api/v1/portal/productos', {}, token),
  listPortalCreditos: (token: string) => request<PortalCreditosResponse>('/api/v1/portal/creditos', {}, token),
  simularPortalCredito: (token: string, body: unknown) => request<SimulacionCredito>('/api/v1/portal/simular', { method: 'POST', body: JSON.stringify(body) }, token),
  crearSolicitudPortal: (token: string, body: unknown) => request<CreditoRow>('/api/v1/portal/solicitudes', { method: 'POST', body: JSON.stringify(body) }, token),

  // ==========================================
  // BANCOS / ENTIDADES BANCARIAS
  // ==========================================
  listBancos: (token: string, search?: string) =>
    request<BancoItem[]>(`/api/v1/productos-creditos/bancos${search ? `?search=${encodeURIComponent(search)}` : ''}`, {}, token),
  createBanco: (token: string, body: unknown) =>
    request<BancoItem>('/api/v1/productos-creditos/bancos', { method: 'POST', body: JSON.stringify(body) }, token),
  updateBanco: (token: string, id: number, body: unknown) =>
    request<BancoItem>(`/api/v1/productos-creditos/bancos/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteBanco: (token: string, id: number) =>
    request<void>(`/api/v1/productos-creditos/bancos/${id}`, { method: 'DELETE' }, token),

  // ==========================================
  // TASAS (USURA / DTF / MORA & DATOS.GOV.CO)
  // ==========================================
  listTasas: (token: string, tipo?: string, ano?: number) => {
    const params = new URLSearchParams();
    if (tipo) params.set('tipo', tipo);
    if (ano) params.set('ano', String(ano));
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<TasaReferenciaItem[]>(`/api/v1/productos-creditos/tasas${qs}`, {}, token);
  },
  createTasa: (token: string, body: unknown) =>
    request<TasaReferenciaItem>('/api/v1/productos-creditos/tasas', { method: 'POST', body: JSON.stringify(body) }, token),
  deleteTasa: (token: string, id: number) =>
    request<void>(`/api/v1/productos-creditos/tasas/${id}`, { method: 'DELETE' }, token),
  validarEndpointTasas: (token: string, url?: string) =>
    request<ValidarEndpointResult>('/api/v1/productos-creditos/tasas/validar-endpoint', { method: 'POST', body: JSON.stringify({ url }) }, token),
  sincronizarTasas: (token: string, url?: string) =>
    request<SincronizarTasasResult>('/api/v1/productos-creditos/tasas/sincronizar', { method: 'POST', body: JSON.stringify({ url }) }, token),

  // ==========================================
  // PLAZOS DE PAGO (DÍAS Y MESES)
  // ==========================================
  listPlazos: (token: string, unidad?: string) =>
    request<PlazoPagoItem[]>(`/api/v1/productos-creditos/plazos${unidad ? `?unidad=${unidad}` : ''}`, {}, token),
  createPlazo: (token: string, body: unknown) =>
    request<PlazoPagoItem>('/api/v1/productos-creditos/plazos', { method: 'POST', body: JSON.stringify(body) }, token),
  updatePlazo: (token: string, id: number, body: unknown) =>
    request<PlazoPagoItem>(`/api/v1/productos-creditos/plazos/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deletePlazo: (token: string, id: number) =>
    request<void>(`/api/v1/productos-creditos/plazos/${id}`, { method: 'DELETE' }, token),

  // ==========================================
  // FORMATOS DE CRÉDITO Y ESTRUCTURA DE CAMPOS
  // ==========================================
  listFormatosCredito: (token: string) =>
    request<FormatoCreditoItem[]>('/api/v1/productos-creditos/formatos', {}, token),
  getFormatoCredito: (token: string, id: number) =>
    request<FormatoCreditoItem>(`/api/v1/productos-creditos/formatos/${id}`, {}, token),
  getCamposCatalogoFormato: (token: string) =>
    request<CampoCatalogoItem[]>('/api/v1/productos-creditos/formatos/campos-catalogo', {}, token),
  createFormatoCredito: (token: string, body: unknown) =>
    request<FormatoCreditoItem>('/api/v1/productos-creditos/formatos', { method: 'POST', body: JSON.stringify(body) }, token),
  updateFormatoCredito: (token: string, id: number, body: unknown) =>
    request<FormatoCreditoItem>(`/api/v1/productos-creditos/formatos/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteFormatoCredito: (token: string, id: number) =>
    request<void>(`/api/v1/productos-creditos/formatos/${id}`, { method: 'DELETE' }, token),

  // ==========================================
  // FIANZAS (Tipos de fianzas y calificaciones)
  // ==========================================
  listFianzas: (token: string, search?: string) =>
    request<FianzaItem[]>(`/api/v1/productos-creditos/fianzas${search ? `?search=${encodeURIComponent(search)}` : ''}`, {}, token),
  getFianza: (token: string, id: number) =>
    request<FianzaItem>(`/api/v1/productos-creditos/fianzas/${id}`, {}, token),
  createFianza: (token: string, body: unknown) =>
    request<FianzaItem>('/api/v1/productos-creditos/fianzas', { method: 'POST', body: JSON.stringify(body) }, token),
  updateFianza: (token: string, id: number, body: unknown) =>
    request<FianzaItem>(`/api/v1/productos-creditos/fianzas/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  deleteFianza: (token: string, id: number) =>
    request<void>(`/api/v1/productos-creditos/fianzas/${id}`, { method: 'DELETE' }, token),

  // ==========================================
  // DOCUSIGN (eSignature, Sobres, Máquina de Estados)
  // ==========================================
  getDocuSignConfig: (token: string) =>
    request<DocuSignConfig>('/api/v1/firmas/docusign/config', {}, token),

  listDocuSignEnvelopes: (token: string, filter?: { creditoId?: number; estado?: string }) => {
    const params = new URLSearchParams();
    if (filter?.creditoId) params.set('creditoId', String(filter.creditoId));
    if (filter?.estado && filter.estado !== 'TODOS') params.set('estado', filter.estado);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return request<DocuSignEnvelopeItem[]>(`/api/v1/firmas/docusign/envelopes${qs}`, {}, token);
  },

  getDocuSignEnvelopeDetail: (token: string, envelopeId: string) =>
    request<DocuSignEnvelopeDetail>(`/api/v1/firmas/docusign/envelopes/${envelopeId}`, {}, token),

  documentosParaFirma: (token: string, creditoId: number) =>
    request<DocumentoParaFirma[]>(`/api/v1/firmas/docusign/creditos/${creditoId}/documentos`, {}, token),
  createDocuSignEnvelope: (token: string, body: CrearDocuSignEnvelopeInput) =>
    request<DocuSignEnvelopeDetail>('/api/v1/firmas/docusign/envelopes', {
      method: 'POST',
      body: JSON.stringify(body)
    }, token),

  transitionDocuSignEnvelope: (
    token: string,
    envelopeId: string,
    body: { nuevoEstado: DocuSignEstado; accion?: string; actor?: string; motivo?: string }
  ) =>
    request<DocuSignEnvelopeDetail>(`/api/v1/firmas/docusign/envelopes/${envelopeId}/transition`, {
      method: 'POST',
      body: JSON.stringify(body)
    }, token),

  simulateDocuSignAction: (
    token: string,
    envelopeId: string,
    action: 'OPEN' | 'SIGN' | 'DECLINE' | 'VOID',
    motivo?: string
  ) =>
    request<DocuSignEnvelopeDetail>(`/api/v1/firmas/docusign/envelopes/${envelopeId}/simulate-action`, {
      method: 'POST',
      body: JSON.stringify({ action, motivo })
    }, token),

  getDocuSignDocPdfBlob: async (token: string, envelopeId: string, docId: number): Promise<Blob> => {
    const res = await fetch(`${API_URL}/api/v1/firmas/docusign/envelopes/${envelopeId}/docs/${docId}/pdf`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('No se pudo descargar el documento PDF');
    return res.blob();
  },

  getDocuSignCombinedPdfBlob: async (token: string, envelopeId: string): Promise<Blob> => {
    const res = await fetch(`${API_URL}/api/v1/firmas/docusign/envelopes/${envelopeId}/combined-pdf`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('El PDF firmado combinado aún no está disponible');
    return res.blob();
  },

  // ==========================================
  // FINANCIERAS E INTEGRACIONES (TBL_FINANCIERA, TBL_INTEGRACIONES_FINANCIERA)
  // ==========================================
  listFinancieras: (token: string) =>
    request<FinancieraRow[]>('/api/v1/financieras', {}, token),
  createFinanciera: (token: string, body: unknown) =>
    request<FinancieraRow>('/api/v1/financieras', { method: 'POST', body: JSON.stringify(body) }, token),
  updateFinanciera: (token: string, id: number, body: unknown) =>
    request<FinancieraRow>(`/api/v1/financieras/${id}`, { method: 'PUT', body: JSON.stringify(body) }, token),
  listIntegracionesCatalogo: (token: string) =>
    request<IntegracionRow[]>('/api/v1/financieras/catalogo/integraciones', {}, token),
  createIntegracionCatalogo: (token: string, body: unknown) =>
    request<IntegracionRow>('/api/v1/financieras/catalogo/integraciones', { method: 'POST', body: JSON.stringify(body) }, token),
  listIntegracionesFinanciera: (token: string, idFinanciera: number) =>
    request<IntegracionFinancieraRow[]>(`/api/v1/financieras/${idFinanciera}/integraciones`, {}, token),
  upsertIntegracionFinanciera: (token: string, idFinanciera: number, body: unknown) =>
    request<IntegracionFinancieraRow>(`/api/v1/financieras/${idFinanciera}/integraciones`, { method: 'POST', body: JSON.stringify(body) }, token),
  toggleIntegracionFinanciera: (token: string, idFinanciera: number, idIntegracion: number, indActivo: boolean) =>
    request<{ success: boolean }>(`/api/v1/financieras/${idFinanciera}/integraciones/${idIntegracion}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ indActivo })
    }, token)
};

export type FinancieraRow = {
  id_financiera: number;
  v_nit: string;
  v_razon_social: string;
  v_sigla: string | null;
  v_correo: string | null;
  v_telefono: string | null;
  v_direccion: string | null;
  v_sitio_web: string | null;
  id_libranzera: number | null;
  ind_activo: boolean;
  fec_creacion: string;
  fec_actualizacion: string;
  total_integraciones?: number;
  integraciones_activas?: string[];
};

export type IntegracionRow = {
  id_integracion: number;
  codigo: string;
  nombre: string;
  tipo: string;
  descripcion: string | null;
  url_base: string | null;
  configuracion_schema: any;
  ind_activo: boolean;
};

export type IntegracionFinancieraRow = {
  id_integracion_financiera: number;
  id_financiera: number;
  id_integracion: number;
  codigo_integracion: string;
  nombre_integracion: string;
  tipo_integracion: string;
  ambiente: string;
  client_id: string | null;
  client_secret: string | null;
  account_id: string | null;
  api_key: string | null;
  url_base: string | null;
  webhook_url: string | null;
  datos_conexion: any;
  ind_activo: boolean;
  ind_modo_prueba: boolean;
};

// ==========================================
// ARQUITECTURA LIBRANZA & CONTABILIDAD NIIF
// ==========================================
export const libranzaWorkflowApi = {
  getArquitectura: (token?: string) =>
    request<{
      success: boolean;
      descripcion: string;
      actores: Array<{ id: string; descripcion: string }>;
      pasos: Array<{
        paso: number;
        codigo: string;
        actorOrigen: string;
        actorDestino: string;
        nombre: string;
        descripcion: string;
      }>;
    }>('/api/v1/libranza/workflow/arquitectura', {}, token),

  getEstado: (token: string, creditoId: number) =>
    request<{
      success: boolean;
      data: {
        credito: any;
        actores: Array<{ id: string; nombre: string; icon: string }>;
        progresoPorcentaje: number;
        pasoActualNumero: number;
        pasos: Array<{
          paso: number;
          codigo: string;
          actorOrigen: string;
          actorDestino: string;
          nombre: string;
          estado: string;
          referencia?: string;
          observaciones?: string;
          fechaEjecucion?: string;
          payloadSalida?: any;
        }>;
      };
    }>(`/api/v1/libranza/workflow/${creditoId}/estado`, {}, token),

  ejecutarPaso2ValidarMotor: (token: string, creditoId: number, body?: any) =>
    request<any>(`/api/v1/libranza/workflow/${creditoId}/paso-2-validar-motor`, {
      method: 'POST',
      body: JSON.stringify(body || {})
    }, token),

  ejecutarPaso6NotificarPagaduria: (token: string, creditoId: number, body?: any) =>
    request<any>(`/api/v1/libranza/workflow/${creditoId}/paso-6-notificar-pagaduria`, {
      method: 'POST',
      body: JSON.stringify(body || {})
    }, token),

  ejecutarPaso7DesembolsoContable: (token: string, creditoId: number, body?: any) =>
    request<any>(`/api/v1/libranza/workflow/${creditoId}/paso-7-desembolso-contable`, {
      method: 'POST',
      body: JSON.stringify(body || {})
    }, token),

  ejecutarPaso8y9RecaudoNomina: (token: string, creditoId: number, body: any) =>
    request<any>(`/api/v1/libranza/workflow/${creditoId}/paso-8-9-recaudo-nomina`, {
      method: 'POST',
      body: JSON.stringify(body)
    }, token),

  getEstadoCuenta: (token: string, creditoId: number) =>
    request<any>(`/api/v1/libranza/workflow/${creditoId}/estado-cuenta`, {}, token)
};

export const contabilidadApi = {
  getStatus: (token: string) =>
    request<{
      success: boolean;
      data: {
        online: boolean;
        activeUrl?: string;
        companyId: string;
        templatesCount?: number;
        message?: string;
      };
    }>('/api/v1/contabilidad/status', {}, token),

  simularCapacidad: (token: string, body: any) =>
    request<{ success: boolean; data: any }>('/api/v1/contabilidad/simular-capacidad', {
      method: 'POST',
      body: JSON.stringify(body)
    }, token),

  getComprobantesCredito: (token: string, creditoId: number) =>
    request<{
      success: boolean;
      creditoId: number;
      consecutivo: string;
      count: number;
      data: any[];
    }>(`/api/v1/contabilidad/creditos/${creditoId}/comprobantes`, {}, token),

  sincronizarDesembolso: (token: string, creditoId: number, body?: any) =>
    request<any>(`/api/v1/contabilidad/creditos/${creditoId}/sincronizar-desembolso`, {
      method: 'POST',
      body: JSON.stringify(body || {})
    }, token),

  sincronizarRecaudo: (token: string, creditoId: number, body: any) =>
    request<any>(`/api/v1/contabilidad/creditos/${creditoId}/sincronizar-recaudo`, {
      method: 'POST',
      body: JSON.stringify(body)
    }, token),

  getBalanceComprobacion: (token: string) =>
    request<any>('/api/v1/contabilidad/balance-comprobacion', {}, token),

  getPUC: (token: string) =>
    request<any>('/api/v1/contabilidad/puc', {}, token)
};



