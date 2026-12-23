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
    valorCredito: number; ganancia: number;
  }>;
  ganancias: { tipo: string; valor: number; ganada: number; porGanar: number };
};
const TONO: Record<Grupo, string> = { PROCESO: 'info', APROBADA: 'good', DESEMBOLSADA: 'good', PAGADA: 'neutral', RECHAZADA: 'bad' };
const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

/** The whole app for a seller login: the state of their own credits, read only, and the simulator when the role has it. */
export const VendedorView: React.FC<{ token: string; user: SecurityUser }> = ({ token, user }) => {
  const [data, setData] = useState<MisCreditos | null>(null);
  const [tab, setTab] = useState<'creditos' | 'ganancias' | 'simulacion'>('creditos');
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
      <ModuloTabs<'creditos' | 'ganancias' | 'simulacion'>
        tabs={user.permissions.includes('menu:simulacion') ? { creditos: 'Mis créditos', ganancias: 'Mis ganancias', simulacion: 'Simulador' } : { creditos: 'Mis créditos', ganancias: 'Mis ganancias' }}
        valor={tab} onChange={setTab} />
      {tab === 'simulacion' ? <CreditSimulationView token={token} /> : tab === 'ganancias' ? <Ganancias data={data} /> : <>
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
              <div><dt>Tu ganancia</dt><dd>{c.estadoGrupo === 'RECHAZADA' ? '—' : money(c.ganancia)}</dd></div>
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

/** Earnings: the seller's % of the total value of each credit. Earned once disbursed; in process and approved are still to come. */
const Ganancias: React.FC<{ data: MisCreditos | null }> = ({ data }) => {
  if (!data) return null;
  const g = data.ganancias;
  const regla = g.tipo === 'PORCENTAJE' ? `${g.valor.toLocaleString('es-CO')}% del valor total de cada crédito` : `${money(g.valor)} por cada crédito`;
  const conGanancia = data.creditos.filter((c) => c.estadoGrupo !== 'RECHAZADA');
  return (
    <>
      <section className="rec-panel vend-ganancias">
        <div><span>Ganado</span><strong>{money(g.ganada)}</strong><small>Créditos desembolsados y pagados</small></div>
        <div><span>Por ganar</span><strong>{money(g.porGanar)}</strong><small>Créditos en proceso y aprobados</small></div>
        <p>{g.valor > 0 ? `Ganas el ${regla}.` : 'Todavía no tienes un porcentaje de comisión configurado. Pídelo a la financiera.'}</p>
      </section>
      {conGanancia.length ? (
        <section className="rec-panel flush">
          <div className="rec-tscroll">
            <table className="rec-table">
              <thead><tr><th>Cliente</th><th>Crédito</th><th>Estado</th><th className="num">Valor del crédito</th><th className="num">Tu ganancia</th></tr></thead>
              <tbody>
                {conGanancia.map((c) => (
                  <tr key={c.id}>
                    <td><strong>{c.cliente}</strong><small>CC {c.identificacion}</small></td>
                    <td>{c.consecutivo}</td>
                    <td><Pill tone={TONO[c.estadoGrupo]}>{c.estadoTexto}</Pill></td>
                    <td className="num">{money(c.valorCredito)}</td>
                    <td className="num"><strong>{money(c.ganancia)}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : <p className="rec-callout">Cuando tengas créditos, aquí verás cuánto ganas con cada uno.</p>}
    </>
  );
};
