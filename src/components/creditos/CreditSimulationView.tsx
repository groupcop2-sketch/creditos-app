import React, { useEffect, useMemo, useState } from 'react';
import { api, type CatalogosSimulacion, type SimulacionCredito } from '../../api';
import { incorporarPorcentajeCalificacion } from './fianzaSimulacion';

interface CreditSimulationViewProps {
  token: string;
}

const formatMoney = (value?: number | null) => {
  if (value == null || Number.isNaN(Number(value))) return '$ 0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0
  }).format(Math.round(Number(value)));
};

const formatPercent = (value?: number | null) => {
  if (value == null || Number.isNaN(Number(value))) return '—';
  return `${Number(value).toLocaleString('es-CO', { maximumFractionDigits: 5 })}%`;
};

export const CreditSimulationView: React.FC<CreditSimulationViewProps> = ({ token }) => {
  const [empresas, setEmpresas] = useState<CatalogosSimulacion['empresas']>([]);
  const [lineas, setLineas] = useState<CatalogosSimulacion['lineas']>([]);
  const [plazos, setPlazos] = useState<CatalogosSimulacion['plazos']>([]);
  const [fianzas, setFianzas] = useState<CatalogosSimulacion['fianzas']>([]);
  const [catalogError, setCatalogError] = useState('');
  const [loadingCatalogs, setLoadingCatalogs] = useState(true);
  const [loadingLineas, setLoadingLineas] = useState(false);

  const [idEmpresa, setIdEmpresa] = useState('');
  const [idLinea, setIdLinea] = useState('');
  const [plazoOpcion, setPlazoOpcion] = useState('');
  const [plazo, setPlazo] = useState('');
  const [idFianza, setIdFianza] = useState('');
  const [idCalificacion, setIdCalificacion] = useState('');
  const [valor, setValor] = useState('');
  // The last field typed decides the direction: amount -> installment, or installment -> largest amount.
  const [modo, setModo] = useState<'valor' | 'cuota'>('valor');
  const [cuotaDeseada, setCuotaDeseada] = useState('');

  const [simulation, setSimulation] = useState<SimulacionCredito | null>(null);
  const [calcError, setCalcError] = useState('');
  const [calculating, setCalculating] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingCatalogs(true);
    setLoadingLineas(true);
    api.catalogosSimulacion(token).then((data) => {
      if (!active) return;
      setEmpresas(data.empresas);
      setPlazos(data.plazos);
      setFianzas(data.fianzas);
      setLineas(data.lineas);
      setCatalogError(data.lineas.length ? '' : 'No hay líneas de crédito registradas.');
    }).catch((error: unknown) => {
      if (!active) return;
      setCatalogError(error instanceof Error ? error.message : 'No se pudieron cargar los filtros de simulación');
    }).finally(() => {
      if (active) {
        setLoadingCatalogs(false);
        setLoadingLineas(false);
      }
    });
    return () => { active = false; };
  }, [token]);

  const fianza = fianzas.find((item) => String(item.id) === idFianza) ?? null;
  const calificaciones = fianza?.calificaciones ?? [];
  const calificacion = calificaciones.length === 1
    ? calificaciones[0]
    : calificaciones.find((item) => String(item.id) === idCalificacion) ?? null;
  const porcentajeCalificacion = Number(calificacion?.porcentaje);
  const plazosMeses = useMemo(
    () => [...plazos].sort((a, b) => a.plazo - b.plazo || a.orden - b.orden),
    [plazos]
  );
  const linea = lineas.find((item) => String(item.id) === idLinea) ?? null;
  const monto = Number(valor);
  const cuotaNum = Number(cuotaDeseada);
  const meses = Number(plazo);
  const calificacionId = calificacion?.id;
  const listo = Boolean(
    idEmpresa
    && linea
    && Number.isInteger(meses)
    && meses > 0
    && (modo === 'valor' ? monto > 0 : cuotaNum > 0)
    && fianza
    && calificacionId
    && porcentajeCalificacion > 0
  );

  useEffect(() => {
    if (!listo || !fianza || !calificacion || !calificacionId || !linea) {
      setSimulation(null);
      setCalculating(false);
      return;
    }
    let active = true;
    setCalculating(true);
    setCalcError('');
    const timer = window.setTimeout(() => {
      api.simularCredito(token, {
        idProductoCredito: linea.id,
        idEmpresa: Number(idEmpresa),
        idFianza: fianza.id,
        idCalificacionFianza: calificacionId,
        ...(modo === 'cuota' ? { cuota: cuotaNum } : { montoSolicitado: monto }),
        plazo: meses
      }).then((data) => incorporarPorcentajeCalificacion(token, data, {
        id: fianza.id,
        nombre: fianza.nombre,
        idCalificacion: calificacionId,
        letra: calificacion.letra,
        porcentaje: porcentajeCalificacion
      }, linea.id)).then((data) => {
        if (!active) return;
        setSimulation(data);
        setCalcError('');
      }).catch((error: unknown) => {
        if (!active) return;
        setSimulation(null);
        setCalcError(error instanceof Error ? error.message : 'No se pudo calcular la simulación');
      }).finally(() => {
        if (active) setCalculating(false);
      });
    }, 300);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [token, listo, fianza, calificacion, calificacionId, porcentajeCalificacion, linea, idEmpresa, monto, meses, modo, cuotaNum]);

  const onPlazoCatalogo = (opcion: string) => {
    setPlazoOpcion(opcion);
    const elegido = plazosMeses.find((item) => String(item.id) === opcion);
    if (elegido) setPlazo(String(elegido.plazo));
  };

  const onPlazoNumero = (texto: string) => {
    const limpio = texto.replace(/[^\d]/g, '');
    setPlazo(limpio);
    const coincidencia = plazosMeses.find((item) => String(item.plazo) === limpio);
    setPlazoOpcion(coincidencia ? String(coincidencia.id) : limpio ? 'otro' : '');
  };

  const onFianza = (value: string) => {
    setIdFianza(value);
    const siguiente = fianzas.find((item) => String(item.id) === value);
    const unicas = siguiente?.calificaciones ?? [];
    setIdCalificacion(unicas.length === 1 && unicas[0].id ? String(unicas[0].id) : '');
  };

  const cuotaTexto = calculating
    ? 'Calculando...'
    : simulation
      ? formatMoney(simulation.resumen.cuotaEstimada)
      : '';

  return (
    <section className="sim-view">
      <header className="sim-heading">
        <div>
          <span className="section-kicker">Créditos</span>
          <h2>Simulación</h2>
          <p>Usa el mismo motor del portal. Escribe el valor para saber la cuota, o la cuota para saber cuánto se puede prestar, con la línea, el plazo y la calificación de la fianza.</p>
        </div>
      </header>

      {catalogError && <p className="sim-alert">{catalogError}</p>}

      <div className="sim-layout">
      <form className="sim-card sim-form" onSubmit={(event) => event.preventDefault()}>
        <fieldset className="sim-grupo">
          <legend>Crédito</legend>
          <label className="sim-field sim-ancho">
            <span>Pagaduría</span>
            <select value={idEmpresa} onChange={(event) => setIdEmpresa(event.target.value)} disabled={loadingCatalogs}>
              <option value="">{loadingCatalogs ? 'Cargando empresas...' : 'Selecciona una empresa'}</option>
              {empresas.map((empresa) => (
                <option key={empresa.id} value={empresa.id}>{empresa.razonSocial}</option>
              ))}
            </select>
          </label>

          <label className="sim-field">
            <span>Línea de crédito</span>
            <select value={idLinea} onChange={(event) => setIdLinea(event.target.value)} disabled={loadingLineas || lineas.length === 0}>
              <option value="">{loadingLineas ? 'Cargando líneas...' : lineas.length === 0 ? 'No hay líneas disponibles' : 'Selecciona una línea'}</option>
              {lineas.map((item) => (
                <option key={item.id} value={item.id}>{item.nombre}</option>
              ))}
            </select>
          </label>

          <label className="sim-field">
            <span>Plazo</span>
            <div className="sim-plazo">
              <select value={plazoOpcion} onChange={(event) => onPlazoCatalogo(event.target.value)} aria-label="Plazo del catálogo">
                <option value="">Selecciona un plazo</option>
                {plazosMeses.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.plazo} meses{item.descripcion ? ` · ${item.descripcion}` : ''}
                  </option>
                ))}
                <option value="otro">Otro plazo</option>
              </select>
              <input
                type="text"
                inputMode="numeric"
                value={plazo}
                onChange={(event) => onPlazoNumero(event.target.value)}
                placeholder="Meses"
                aria-label="Plazo en meses"
              />
            </div>
          </label>

        </fieldset>

        <fieldset className="sim-grupo">
          <legend>Fianza</legend>
          <label className="sim-field">
            <span>Tipo de fianza</span>
            <select value={idFianza} onChange={(event) => onFianza(event.target.value)} disabled={loadingCatalogs}>
              <option value="">Selecciona un tipo de fianza</option>
              {fianzas.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nombre}{item.calificaciones.length === 1 ? ` · ${formatPercent(item.calificaciones[0].porcentaje)}` : ''}
                </option>
              ))}
            </select>
          </label>

          {calificaciones.length > 1 && (
            <label className="sim-field">
              <span>Calificación de la fianza</span>
              <select value={idCalificacion} onChange={(event) => setIdCalificacion(event.target.value)}>
                <option value="">Selecciona una calificación</option>
                {calificaciones.map((item) => (
                  <option key={item.id ?? item.letra} value={item.id}>
                    {item.letra} · {formatPercent(item.porcentaje)}
                  </option>
                ))}
              </select>
            </label>
          )}

        </fieldset>

        <fieldset className="sim-grupo sim-par">
          <legend>¿Qué quieres calcular?</legend>
          <p className="sim-par-ayuda">Escribe el valor para saber la cuota, o la cuota para saber cuánto se puede prestar.</p>
          <label className="sim-field" data-activo={modo === 'valor' || undefined}>
            <span>Valor del préstamo</span>
            <input
              type="text"
              inputMode="decimal"
              value={modo === 'cuota' ? (calculating ? '' : simulation ? String(simulation.resumen.montoSolicitado) : '') : valor}
              onChange={(event) => { setModo('valor'); setValor(event.target.value.replace(/[^\d]/g, '')); }}
              placeholder={modo === 'cuota' ? (calculating ? 'Calculando...' : 'Se calcula con la cuota') : 'Mayor a 0'}
              aria-label="Valor solicitado"
            />
            {linea && (linea.montoMinimo != null || linea.montoMaximo != null) && (
              <small>
                Rango de la línea: {linea.montoMinimo != null ? formatMoney(linea.montoMinimo) : 'sin mínimo'}
                {' – '}
                {linea.montoMaximo != null ? formatMoney(linea.montoMaximo) : 'sin máximo'}
              </small>
            )}
          </label>

          <label className="sim-field" data-activo={modo === 'cuota' || undefined}>
            <span>Cuota mensual</span>
            <input
              type="text"
              inputMode="decimal"
              value={modo === 'cuota' ? cuotaDeseada : cuotaTexto}
              onChange={(event) => { setModo('cuota'); setCuotaDeseada(event.target.value.replace(/[^\d]/g, '')); }}
              placeholder="Escribe la cuota para saber cuánto se presta"
              aria-label="Cuota"
            />
            {calificacion && porcentajeCalificacion > 0 && (
              <small>
                {fianza?.nombre}
                {calificacion.letra ? ` · ${calificacion.letra}` : ''}
                {' · '}
                {formatPercent(porcentajeCalificacion)} sobre el capital financiado
              </small>
            )}
          </label>
        </fieldset>
        {calcError && <p className="sim-alert">{calcError}</p>}
        {!calcError && modo === 'valor' && valor !== '' && monto <= 0 && <p className="sim-alert">El valor debe ser mayor a cero.</p>}
        {!calcError && calificacion && !(porcentajeCalificacion > 0) && <p className="sim-alert">La calificación seleccionada no tiene un porcentaje mayor a cero.</p>}
      </form>

      <aside className="sim-ficha" aria-live="polite" aria-busy={calculating}>
        {simulation ? (
          <>
            <p className="sim-ficha-titulo">{modo === 'cuota' ? 'Te pueden prestar' : 'Cuota mensual'}</p>
            <p className="sim-ficha-cifra">{formatMoney(modo === 'cuota' ? simulation.resumen.montoSolicitado : simulation.resumen.cuotaEstimada)}</p>
            <p className="sim-ficha-sub">
              {modo === 'cuota'
                ? <>con una cuota de {formatMoney(simulation.resumen.cuotaEstimada)} a {simulation.resumen.plazo} meses</>
                : <>{simulation.resumen.plazo} cuotas para un préstamo de {formatMoney(simulation.resumen.montoSolicitado)}</>}
            </p>
            <dl>
              <div><dt>Valor del crédito</dt><dd>{formatMoney(simulation.resumen.valorCredito)}</dd></div>
              <div><dt>Cargos financiados</dt><dd>{formatMoney(simulation.resumen.cargosFinanciados)}</dd></div>
              <div><dt>Intereses</dt><dd>{formatMoney(simulation.resumen.totalIntereses)}</dd></div>
              <div><dt>Total a pagar</dt><dd>{formatMoney(simulation.resumen.totalPagar)}</dd></div>
              <div><dt>Tasa mensual</dt><dd>{formatPercent(simulation.resumen.tasaMensual)}</dd></div>
            </dl>
          </>
        ) : (
          <p className="sim-ficha-vacia">{calculating ? 'Calculando…' : 'Elige la empresa, la línea, el plazo y la fianza, y escribe el valor o la cuota.'}</p>
        )}
      </aside>
      </div>

      {simulation && (
        <>

          <section className="sim-card">
            <h3>Desglose del crédito</h3>
            <div className="sim-table-wrap">
              <table className="sim-table">
                <thead>
                  <tr>
                    <th>Concepto</th>
                    <th>Aplicación</th>
                    <th className="num">Porcentaje / valor</th>
                    <th className="num">Valor calculado</th>
                  </tr>
                </thead>
                <tbody>
                  {simulation.atributos.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.nombre}</strong>
                        {item.aplicaIva ? <small>IVA incluido</small> : null}
                      </td>
                      <td>{item.sumaAlCredito ? 'Al crédito' : item.sumaALaCuota ? 'A la cuota' : item.esDescuento ? 'Descuento al desembolso' : item.tipoAtributo}</td>
                      <td className="num">{item.porcentaje != null ? formatPercent(item.porcentaje) : item.valor != null ? formatMoney(item.valor) : '—'}</td>
                      <td className="num">{formatMoney(item.valorCalculado)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="sim-card">
            <h3>Plan de amortización</h3>
            <p className="sim-note">{simulation.plan.length} cuotas. Valores estimados con la configuración actual de la línea.</p>
            <div className="sim-table-wrap sim-plan">
              <table className="sim-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th className="num">Saldo inicial</th>
                    <th className="num">Capital</th>
                    <th className="num">Interés</th>
                    <th className="num">Cargos</th>
                    <th className="num">Cuota</th>
                    <th className="num">Saldo final</th>
                  </tr>
                </thead>
                <tbody>
                  {simulation.plan.map((row) => (
                    <tr key={row.numero}>
                      <td>{row.numero}</td>
                      <td className="num">{formatMoney(row.saldoInicial)}</td>
                      <td className="num">{formatMoney(row.capital)}</td>
                      <td className="num">{formatMoney(row.interes)}</td>
                      <td className="num">{formatMoney(row.cargos)}</td>
                      <td className="num"><strong>{formatMoney(row.cuota)}</strong></td>
                      <td className="num">{formatMoney(row.saldoFinal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </section>
  );
};
