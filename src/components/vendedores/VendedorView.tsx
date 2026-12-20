import React, { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { request, type SecurityUser } from '../../api';
import { FeedbackAlert } from '../../FeedbackAlert';
import { AppExterna, salir } from '../empresas/AppExterna';
import { CreditSimulationView } from '../creditos/CreditSimulationView';
import { ModuloTabs } from '../layout/ModuloHeader';
import { fecha, money } from '../recaudo/recaudo.api';
import { errorMsg, Pill } from '../recaudo/recaudo.shared';

type Grupo = 'PROCESO' | 'APROBADA' | 'DESEMBOLSADA' | 'PAGADA' | 'RECHAZADA';
type MisCreditos = {
  vendedor: string;
  grupos: Array<{ grupo: Grupo; nombre: string; total: number }>;
  creditos: Array<{
    id: number; consecutivo: string; cliente: string; identificacion: string; empresa: string | null; producto: string; monto: number; plazo: number; fecha: string;
    estadoTexto: string; estadoGrupo: Grupo; etapa: { nombre: string; aprobadas: number; total: number } | null;
  }>;
};
const TONO: Record<Grupo, string> = { PROCESO: 'info', APROBADA: 'good', DESEMBOLSADA: 'good', PAGADA: 'neutral', RECHAZADA: 'bad' };
const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The whole app for a seller login: the state of their own credits, read only, and the simulator when the role has it. */
export const VendedorView: React.FC<{ token: string; user: SecurityUser }> = ({ token, user }) => {
  const [data, setData] = useState<MisCreditos | null>(null);
  const [tab, setTab] = useState<'creditos' | 'simulacion'>('creditos');
  const [grupo, setGrupo] = useState<Grupo | ''>('');
  const [busqueda, setBusqueda] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const cargar = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      setData(await request<MisCreditos>('/api/v1/vendedor/creditos', {}, token));
    } catch (e) {
      if ((e as { status?: number })?.status === 401) return salir();
      setError(errorMsg(e, 'No se pudieron cargar tus créditos'));
    } finally {
      setBusy(false);
    }
  }, [token]);
  useEffect(() => { void cargar(); }, [cargar]);

  const texto = plano(busqueda.trim());
  const visibles = (data?.creditos ?? []).filter((c) => (!grupo || c.estadoGrupo === grupo)
    && plano(`${c.consecutivo} ${c.cliente} ${c.identificacion} ${c.empresa ?? ''}`).includes(texto));

  return (
    <AppExterna titulo={user.vendedor?.nombre} subtitulo="Estado de tus créditos">
      {user.permissions.includes('menu:simulacion') && <ModuloTabs<'creditos' | 'simulacion'> tabs={{ creditos: 'Mis créditos', simulacion: 'Simulador' }} valor={tab} onChange={setTab} />}
      {tab === 'simulacion' ? <CreditSimulationView token={token} /> : <>
      <FeedbackAlert message={error} tone="error" onDismiss={() => setError('')} />
      <section className="rec-panel">
        <div className="vend-filtros" role="group" aria-label="Filtrar por estado">
          <button type="button" aria-pressed={!grupo} onClick={() => setGrupo('')}>Todos <b>{data?.creditos.length ?? 0}</b></button>
          {data?.grupos.map((g) => <button key={g.grupo} type="button" aria-pressed={grupo === g.grupo} onClick={() => setGrupo(g.grupo)}>{g.nombre} <b>{g.total}</b></button>)}
        </div>
        <div className="vend-buscar">
          <input type="search" aria-label="Buscar crédito" placeholder="Busca por cliente, cédula, empresa o número" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
          <button type="button" className="rec-btn" disabled={busy} onClick={() => void cargar()}><RefreshCw size={15} aria-hidden="true" /> {busy ? 'Cargando…' : 'Actualizar'}</button>
        </div>
      </section>
      {data && !visibles.length && (
        <p className="rec-callout">{data.creditos.length ? 'Ningún crédito coincide con la búsqueda.' : 'Todavía no tienes créditos asignados. Aparecerán aquí cuando un cliente solicite con tu código.'}</p>
      )}
      <ul className="vend-lista">
        {visibles.map((c) => (
          <li key={c.id} className="rec-panel">
            <div className="vend-cabeza"><strong>{c.cliente}</strong><Pill tone={TONO[c.estadoGrupo]}>{c.estadoTexto}</Pill></div>
            <small>{c.consecutivo} · CC {c.identificacion}{c.empresa ? ` · ${c.empresa}` : ''}</small>
            <dl>
              <div><dt>Monto</dt><dd>{money(c.monto)}</dd></div>
              <div><dt>Plazo</dt><dd>{c.plazo} meses</dd></div>
              <div><dt>Producto</dt><dd>{c.producto}</dd></div>
              <div><dt>Radicado</dt><dd>{fecha(c.fecha)}</dd></div>
            </dl>
            {c.etapa && (
              <div className="vend-etapa">
                <span>Etapa actual: <strong>{c.etapa.nombre}</strong></span><small>{c.etapa.aprobadas} de {c.etapa.total} aprobadas</small>
                <progress aria-label="Avance del crédito" value={c.etapa.aprobadas} max={c.etapa.total} />
              </div>
            )}
          </li>
        ))}
      </ul>
      </>}
    </AppExterna>
  );
};
