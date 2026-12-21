import React, { useState, useEffect, useMemo } from 'react';
import type { DocuSignEnvelopeItem, DocuSignEnvelopeDetail, DocuSignConfig } from '../../api';
import { api } from '../../api';
import { DocuSignStateMachine } from './DocuSignStateMachine';
import { ModuloHeader } from '../layout/ModuloHeader';
import {
  FileSignature,
  Plus,
  Search,
  RefreshCw,
  CheckCircle,
  CheckCircle2,
  Percent,
  Clock,
  Eye,
  XCircle,
  FileText,
  Download,
  AlertCircle,
  ExternalLink,
  Shield,
  Layers,
  ArrowRight,
  TrendingUp,
  Settings,
  Sparkles
} from 'lucide-react';

interface Props {
  token: string;
}

export const DocuSignFirmasView: React.FC<Props> = ({ token }) => {
  const [envelopes, setEnvelopes] = useState<DocuSignEnvelopeItem[]>([]);
  const [selectedEnvelope, setSelectedEnvelope] = useState<DocuSignEnvelopeDetail | null>(null);
  const [config, setConfig] = useState<DocuSignConfig | null>(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('TODOS');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creditsList, setCreditsList] = useState<Array<{ id: number; consecutivo: string; cliente: string; identificacion: string; correo: string; telefono: string; monto: number }>>([]);

  // Form State
  const [formCreditoId, setFormCreditoId] = useState<number | ''>('');
  const [formNombre, setFormNombre] = useState('');
  const [formCorreo, setFormCorreo] = useState('');
  const [formTelefono, setFormTelefono] = useState('');
  const [formIdentificacion, setFormIdentificacion] = useState('');
  const [formAsunto, setFormAsunto] = useState('');
  const [formMensaje, setFormMensaje] = useState('');
  const [includePagare, setIncludePagare] = useState(true);
  const [includeContrato, setIncludeContrato] = useState(true);
  const [creating, setCreating] = useState(false);
  const [actionMessage, setActionMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [envList, cfg] = await Promise.all([
        api.listDocuSignEnvelopes(token, { estado: statusFilter }),
        api.getDocuSignConfig(token).catch(() => null)
      ]);
      setEnvelopes(envList);
      if (cfg) setConfig(cfg);
    } catch (err) {
      console.error('Error loading DocuSign data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadCredits = async () => {
    try {
      const creds = await api.listCreditos(token);
      setCreditsList(
        (creds || []).map((c: any) => ({
          id: c.id ?? c.idCredito,
          consecutivo: c.consecutivo || `CR-${c.id ?? c.idCredito}`,
          cliente: c.nombreCliente || c.v_nombre_cliente || 'Sin nombre',
          identificacion: c.identificacionCliente || c.v_identificacion_cliente || '',
          correo: c.correoCliente || c.v_correo_cliente || '',
          telefono: c.telefonoCliente || c.v_telefono_cliente || '',
          monto: Number(c.montoSolicitado || c.val_monto_solicitado || 0)
        }))
      );
    } catch (err) {
      console.warn('Could not load credits list:', err);
    }
  };

  useEffect(() => {
    loadData();
    loadCredits();
  }, [token, statusFilter]);

  const handleSelectCredit = (creditId: number) => {
    setFormCreditoId(creditId);
    const found = creditsList.find((c) => c.id === creditId);
    if (found) {
      setFormNombre(found.cliente);
      setFormIdentificacion(found.identificacion);
      setFormCorreo(found.correo || `${found.identificacion || 'cliente'}@ejemplo.com`);
      setFormTelefono(found.telefono || '3000000000');
      setFormAsunto(`Firma digital de Pagaré y Contrato de Crédito - ${found.consecutivo}`);
      setFormMensaje(`Apreciado(a) ${found.cliente}, adjuntamos para su firma electrónica el pagaré y contrato de su crédito.`);
    }
  };

  const handleCreateEnvelope = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCreditoId || !formNombre || !formCorreo) {
      alert('Por favor completa los campos obligatorios');
      return;
    }

    setCreating(true);
    setActionMessage(null);
    try {
      const docsTipos: Array<'PAGARE' | 'CONTRATO'> = [];
      if (includePagare) docsTipos.push('PAGARE');
      if (includeContrato) docsTipos.push('CONTRATO');

      const created = await api.createDocuSignEnvelope(token, {
        creditoId: Number(formCreditoId),
        firmanteNombre: formNombre,
        firmanteCorreo: formCorreo,
        firmanteTelefono: formTelefono || null,
        firmanteIdentificacion: formIdentificacion || null,
        asunto: formAsunto,
        mensaje: formMensaje,
        documentosTipos: docsTipos
      });

      setActionMessage({
        type: 'success',
        text: `¡Sobre generado exitosamente! ID: ${created.envelopeId}. Listo para simular o firmar.`
      });
      setShowCreateModal(false);
      setSelectedEnvelope(created);
      loadData();
    } catch (err) {
      setActionMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Error al crear el envío a firma'
      });
    } finally {
      setCreating(false);
    }
  };

  const handleOpenDetail = async (envelopeId: string) => {
    try {
      const detail = await api.getDocuSignEnvelopeDetail(token, envelopeId);
      setSelectedEnvelope(detail);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'No se pudo cargar el detalle del sobre');
    }
  };

  const filteredEnvelopes = useMemo(() => {
    return envelopes.filter((item) => {
      const q = searchTerm.toLowerCase();
      return (
        item.envelopeId.toLowerCase().includes(q) ||
        item.firmanteNombre.toLowerCase().includes(q) ||
        item.consecutivo.toLowerCase().includes(q) ||
        (item.firmanteIdentificacion || '').toLowerCase().includes(q) ||
        (item.firmanteCorreo || '').toLowerCase().includes(q)
      );
    });
  }, [envelopes, searchTerm]);

  // Metrics
  const metrics = useMemo(() => {
    const total = envelopes.length;
    const completed = envelopes.filter((e) => e.estado === 'COMPLETED').length;
    const inProgress = envelopes.filter((e) => e.estado === 'SENT' || e.estado === 'DELIVERED').length;
    const declined = envelopes.filter((e) => e.estado === 'DECLINED').length;
    const rate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { total, completed, inProgress, declined, rate };
  }, [envelopes]);

  const formatCurrency = (val: number) => {
    return new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(val);
  };

  return (
    <div className="docusign-module-container modulo">
      <ModuloHeader titulo="Firmas y pagarés" descripcion={`Pagaré con carta de instrucciones y contrato de mutuo, enviados a firma por ZapSign (${config?.authServer || 'account-d.docusign.com'}).`}
        accion={{ texto: 'Nuevo envío a firma', onClick: () => { setShowCreateModal(true); if (creditsList.length > 0) handleSelectCredit(creditsList[0].id); } }} />

      <div className="requests-metrics cuatro">
        {([
          ['Sobres enviados', metrics.total, 'Pagarés y contratos', FileSignature, 'blue'],
          ['En proceso de firma', metrics.inProgress, 'Enviados o entregados', Clock, 'blue'],
          ['Firmados', metrics.completed, 'Con las dos partes', CheckCircle2, 'green'],
          ['Completitud', `${metrics.rate} %`, 'Firmados sobre enviados', Percent, 'green']
        ] as const).map(([label, valor, nota, Icon, tono]) => (
          <article className="requests-metric" key={label}><span className={`requests-metric-icon ${tono}`}><Icon size={22} aria-hidden="true" /></span><div><span>{label}</span><strong>{valor}</strong><small>{nota}</small></div></article>
        ))}
      </div>

      {actionMessage && (
        <div style={{
          marginBottom: '20px',
          padding: '14px 18px',
          borderRadius: '10px',
          background: actionMessage.type === 'success' ? '#ecfdf5' : '#fef2f2',
          border: `1px solid ${actionMessage.type === 'success' ? '#10b981' : '#ef4444'}`,
          color: actionMessage.type === 'success' ? '#065f46' : '#991b1b',
          fontSize: '0.88rem',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <span>{actionMessage.text}</span>
          <button type="button" onClick={() => setActionMessage(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 700 }}>✕</button>
        </div>
      )}

      {/* DETAIL MODAL / DRAWER (INTERACTIVE STATE MACHINE) */}
      {selectedEnvelope && (
        <div style={{ marginBottom: '28px' }}>
          <DocuSignStateMachine
            envelope={selectedEnvelope}
            token={token}
            onRefresh={() => handleOpenDetail(selectedEnvelope.envelopeId)}
            onClose={() => setSelectedEnvelope(null)}
          />
        </div>
      )}

      {/* Filters Toolbar */}
      <section className="requests-filters docusign-filtros" aria-label="Filtros de firmas">
        <label className="requests-search"><Search size={17} aria-hidden="true" /><input aria-label="Buscar sobres" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="Buscar por sobre, deudor, cédula o crédito…" /></label>
        <select aria-label="Estado" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="TODOS">Todos los estados</option>
          <option value="SENT">Enviados</option>
          <option value="DELIVERED">Entregados o vistos</option>
          <option value="COMPLETED">Firmados</option>
          <option value="DECLINED">Rechazados</option>
          <option value="VOIDED">Anulados</option>
        </select>
        <button type="button" className="rec-btn" onClick={loadData} disabled={loading}><RefreshCw size={14} className={loading ? 'spin' : ''} aria-hidden="true" /> Refrescar</button>
      </section>

      {/* Main Envelopes Table */}
      <section className="rec-panel flush">
        <div className="rec-tscroll"><table className="rec-table">
          <thead><tr><th>Envío ZapSign</th><th>Crédito</th><th>Firmante / Deudor</th><th>Documentos</th><th>Estado</th><th>Fechas</th><th /></tr></thead>
          <tbody>
            {filteredEnvelopes.length === 0 ? (
              <tr>
                <td colSpan={7} className="muted-note">Todavía no hay sobres. Usa «Nuevo envío a firma» para emitir el pagaré y el contrato.</td>
              </tr>
            ) : (
              filteredEnvelopes.map((env) => {
                const isCompleted = env.estado === 'COMPLETED';
                const isDelivered = env.estado === 'DELIVERED';
                const isSent = env.estado === 'SENT';
                const isDeclined = env.estado === 'DECLINED';

                const badgeBg =
                  isCompleted ? '#ecfdf5' :
                  isDelivered ? '#e0f2fe' :
                  isSent ? '#fef3c7' :
                  isDeclined ? '#fef2f2' : '#f1f5f9';

                const badgeColor =
                  isCompleted ? '#065f46' :
                  isDelivered ? '#0369a1' :
                  isSent ? '#92400e' :
                  isDeclined ? '#991b1b' : '#475569';

                return (
                  <tr key={env.id}>
                    <td>
                      <strong className="rec-mono">
                        {env.envelopeId}
                      </strong>
                      <small>{env.modo}</small>
                    </td>
                    <td>
                      <strong>#{env.consecutivo}</strong>
                    </td>
                    <td>
                      <strong>{env.firmanteNombre}</strong>
                      <small>
                        {env.firmanteCorreo} {env.firmanteIdentificacion ? `· C.C. ${env.firmanteIdentificacion}` : ''}
                      </small>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{ background: '#e0f2fe', color: '#0369a1', fontSize: '0.7rem', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          PAGARÉ
                        </span>
                        <span style={{ background: '#dcfce7', color: '#15803d', fontSize: '0.7rem', padding: '2px 6px', borderRadius: '4px', fontWeight: 700 }}>
                          CONTRATO
                        </span>
                      </div>
                    </td>
                    <td>
                      <span style={{
                        background: badgeBg,
                        color: badgeColor,
                        padding: '4px 10px',
                        borderRadius: '999px',
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px'
                      }}>
                        <span style={{
                          width: '6px',
                          height: '6px',
                          borderRadius: '50%',
                          background: badgeColor
                        }} />
                        {env.estado}
                      </span>
                    </td>
                    <td>
                      <div>Envío: {env.fechaEnvio ? new Date(env.fechaEnvio).toLocaleDateString('es-CO') : '-'}</div>
                      {env.fechaFirma && (
                        <div style={{ color: '#059669', fontWeight: 700 }}>
                          Firma: {new Date(env.fechaFirma).toLocaleDateString('es-CO')}
                        </div>
                      )}
                    </td>
                    <td>
                      <button type="button" className="rec-btn link" onClick={() => handleOpenDetail(env.envelopeId)}>
                        <Layers size={13} aria-hidden="true" /> Ver estado
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table></div>
      </section>

      {/* CREATE ENVELOPE MODAL */}
      {showCreateModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(15, 23, 42, 0.75)',
          backdropFilter: 'blur(4px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 9999,
          padding: '20px'
        }}>
          <div style={{
            background: 'var(--bg-surface)',
            borderRadius: '16px',
            width: '100%',
            maxWidth: '680px',
            maxHeight: '90vh',
            overflowY: 'auto',
            padding: '28px',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid var(--border-color)', paddingBottom: '14px' }}>
              <div>
                <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#0284c7', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  ORIGINACIÓN DOCUSIGN · MULTI-DOCUMENTO
                </span>
                <h2 style={{ margin: '2px 0 0 0', fontSize: '1.3rem', fontWeight: 800, color: 'var(--text-main)' }}>
                  Enviar Pagaré y Contrato de Crédito a Firma
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateEnvelope}>
              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                  Seleccionar Crédito Radicado *
                </label>
                <select
                  value={formCreditoId}
                  onChange={(e) => handleSelectCredit(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    fontSize: '0.85rem'
                  }}
                  required
                >
                  <option value="">Selecciona un crédito...</option>
                  {creditsList.map((c) => (
                    <option key={c.id} value={c.id}>
                      #{c.consecutivo} - {c.cliente} (C.C. {c.identificacion}) - {formatCurrency(c.monto)}
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                    Nombre del Firmante / Deudor *
                  </label>
                  <input
                    value={formNombre}
                    onChange={(e) => setFormNombre(e.target.value)}
                    required
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                    Cédula / Identificación *
                  </label>
                  <input
                    value={formIdentificacion}
                    onChange={(e) => setFormIdentificacion(e.target.value)}
                    required
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px', marginBottom: '16px' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                    Correo Electrónico (enlace de firma) *
                  </label>
                  <input
                    type="email"
                    value={formCorreo}
                    onChange={(e) => setFormCorreo(e.target.value)}
                    required
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                    Teléfono Celular
                  </label>
                  <input
                    value={formTelefono}
                    onChange={(e) => setFormTelefono(e.target.value)}
                    style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}
                  />
                </div>
              </div>

              {/* Document Selection */}
              <div style={{
                background: 'var(--bg-soft)',
                border: '1px solid var(--border-color)',
                borderRadius: '10px',
                padding: '16px',
                marginBottom: '16px'
              }}>
                <span style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-main)', marginBottom: '10px' }}>
                  Documentos a incluir en el envío a firma (se unen en un solo PDF; el pagaré va aparte):
                </span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: 'var(--text-main)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={includePagare}
                      onChange={(e) => setIncludePagare(e.target.checked)}
                      style={{ width: '16px', height: '16px' }}
                    />
                    <span><strong>Pagaré en Blanco con Carta de Instrucciones (Título Valor)</strong> - Obligatorio para exigibilidad</span>
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', color: 'var(--text-main)', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={includeContrato}
                      onChange={(e) => setIncludeContrato(e.target.checked)}
                      style={{ width: '16px', height: '16px' }}
                    />
                    <span><strong>Contrato de Mutuo Comercial de Crédito</strong> - Términos financieros, libranza y garantía</span>
                  </label>
                </div>
              </div>

              <div style={{ marginBottom: '16px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                  Asunto del Correo
                </label>
                <input
                  value={formAsunto}
                  onChange={(e) => setFormAsunto(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem' }}
                />
              </div>

              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                  Mensaje personalizado para el firmante
                </label>
                <textarea
                  value={formMensaje}
                  onChange={(e) => setFormMensaje(e.target.value)}
                  rows={2}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.85rem', resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px' }}>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  style={{ background: 'var(--bg-soft)', border: '1px solid var(--border-color)', padding: '10px 18px', borderRadius: '8px', fontWeight: 700, cursor: 'pointer' }}
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating || (!includePagare && !includeContrato)}
                  style={{
                    background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                    color: '#ffffff',
                    border: 'none',
                    padding: '10px 24px',
                    borderRadius: '8px',
                    fontWeight: 800,
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(2, 132, 199, 0.3)'
                  }}
                >
                  {creating ? 'Generando Documentos y Sobre...' : '🚀 Enviar a firma por ZapSign'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
