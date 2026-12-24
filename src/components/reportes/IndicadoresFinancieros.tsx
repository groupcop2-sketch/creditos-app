import type { ReactNode } from 'react';
import type { DashboardGerencial } from '../../api';
import { money } from '../recaudo/recaudo.api';

type F = DashboardGerencial['financieros'];
type Nivel = F['niveles'][keyof F['niveles']];

const pct = (v: number) => `${v.toLocaleString('es-CO', { maximumFractionDigits: 2 })}%`;
const NIVEL: Record<string, string> = { BUENO: 'Sano', ALERTA: 'Vigilar', CRITICO: 'Crítico' };

/** One line of the scorecard: label and figure, an optional meter (0–100%) with the target tick, then the detail. */
function Fila({ titulo, valor, detalle, nivel, medidor, meta }: { titulo: string; valor: string; detalle: ReactNode; nivel?: Nivel; medidor?: number; meta?: number }) {
  return (
    <div className="fin-row" data-nivel={nivel ?? undefined}>
      <div className="fin-row-top"><span>{titulo}</span><strong>{valor}</strong></div>
      {medidor !== undefined && (
        <div className="fin-meter" role="img" aria-label={`${valor}${meta !== undefined ? `, meta ${meta}%` : ''}`}>
          <i style={{ width: `${Math.min(Math.max(medidor, 0), 100)}%` }} />
          {meta !== undefined && <b style={{ left: `${meta}%` }} title={`Meta ${meta}%`} />}
        </div>
      )}
      <p><span>{detalle}</span>{nivel && <em>{NIVEL[nivel]}</em>}</p>
    </div>
  );
}

/** Financial KPIs computed by the API (values, levels and targets); this only lays them out. */
export function IndicadoresFinancieros({ f }: { f: F }) {
  const c = f.colocacion;
  const m = f.metas;
  return (
    <section className="surface fin-panel">
      <header className="fin-head">
        <div><span className="section-kicker">Indicadores financieros</span><h2>Salud del negocio</h2></div>
        <p>La cartera se mide a hoy. Colocación y recaudo, en el periodo elegido; sin fechas, todo el histórico. La línea vertical marca la meta.</p>
      </header>

      <div className="fin-cols">
        <div className="fin-col">
          <h3>Calidad de la cartera</h3>
          <Fila titulo="Vencida a más de 30 días (ICV)" valor={pct(f.icv)} nivel={f.niveles.icv} medidor={f.icv} meta={m.icv}
            detalle={`${money(f.carteraMora30)} · ${f.creditosMora30} de ${f.creditosActivos} créditos · meta < ${m.icv}%`} />
          <Fila titulo="En mora a más de 90 días" valor={pct(f.icv90)} nivel={f.niveles.icv90} medidor={f.icv90} meta={m.icv90}
            detalle={`${money(f.carteraMora90)} · meta < ${m.icv90}%`} />
          <Fila titulo="Con algún día de atraso" valor={pct(f.indiceMora)} medidor={f.indiceMora}
            detalle={`${money(f.carteraMora1)} de ${money(f.carteraBruta)}`} />
          <Fila titulo="Mayor pagaduría" valor={f.concentracion ? pct(f.concentracion.participacion) : '-'} nivel={f.niveles.concentracion}
            medidor={f.concentracion?.participacion} meta={f.concentracion ? m.concentracion : undefined}
            detalle={f.concentracion ? `${f.concentracion.nombre} · meta < ${m.concentracion}%` : 'Sin cartera activa'} />
        </div>

        <div className="fin-col">
          <h3>Colocación</h3>
          <Fila titulo="Desembolsado" valor={money(c.valor)} detalle={`${c.cantidad} créditos`} />
          <Fila titulo="Crédito promedio" valor={money(c.ticketPromedio)} detalle="Valor desembolsado por crédito" />
          <Fila titulo="Plazo promedio" valor={`${c.plazoPromedio} meses`} detalle={`Tasa ponderada ${pct(c.tasaPromedio)} mensual`} />
          <Fila titulo="Tiempo de respuesta" valor={`${c.diasRadicacionDesembolso} días`} detalle="De la radicación al desembolso" />
        </div>

        <div className="fin-col">
          <h3>Recaudo y eficiencia</h3>
          <Fila titulo="Eficiencia de recaudo" valor={f.recaudoEsperado ? pct(f.eficienciaRecaudo) : '-'} nivel={f.niveles.eficienciaRecaudo}
            medidor={f.recaudoEsperado ? f.eficienciaRecaudo : undefined} meta={f.recaudoEsperado ? m.eficienciaRecaudo : undefined}
            detalle={`${money(f.recaudoCumplido)} de ${money(f.recaudoEsperado)} vencido · meta ≥ ${m.eficienciaRecaudo}%`} />
          <Fila titulo="Tasa de aprobación" valor={pct(f.tasaAprobacion)} medidor={f.tasaAprobacion}
            detalle={`${f.aprobados} aprobados, ${f.rechazados} rechazados`} />
          <Fila titulo="Uso del capital" valor={pct(f.usoCapital)} medidor={f.usoCapital}
            detalle="Cartera sobre el capital de inversionistas" />
        </div>
      </div>
    </section>
  );
}
