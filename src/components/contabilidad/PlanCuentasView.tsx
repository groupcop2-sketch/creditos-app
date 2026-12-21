import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, ChevronRight, ChevronsDownUp, ChevronsUpDown, Pencil, Plus, Power, Search } from 'lucide-react';
import { contableApi, NIVELES, type Cuenta, type Naturaleza } from './contabilidad.api';
import { errorMsg, type Notify } from '../recaudo/recaudo.shared';
import { CatalogFormDrawer, CatalogSectionHeader } from '../creditos/CatalogFormDrawer';

type Form = {
  cuenta: Cuenta | null; // null = crear
  codigoPadre: string;
  sufijo: string;
  nombre: string;
  naturaleza: Naturaleza;
  exigeTercero: boolean;
  exigeCentroCosto: boolean;
};

const MAX_RESULTADOS = 300;
const NAT = { D: 'Débito', C: 'Crédito' } as const;

function Resaltado({ texto, q }: { texto: string; q: string }) {
  const i = q ? texto.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{texto}</>;
  return <>{texto.slice(0, i)}<mark>{texto.slice(i, i + q.length)}</mark>{texto.slice(i + q.length)}</>;
}

/** Plan único de cuentas (Decreto 2650): árbol de clases a auxiliares, búsqueda y gestión de auxiliares. */
export const PlanCuentasView: React.FC<{ token: string; notify: Notify; puedeEditar: boolean }> = ({ token, notify, puedeEditar }) => {
  const [cuentas, setCuentas] = useState<Cuenta[] | null>(null);
  const [error, setError] = useState('');
  const [abiertas, setAbiertas] = useState<Set<string>>(new Set());
  const [buscar, setBuscar] = useState('');
  const [clase, setClase] = useState<string | null>(null);
  const [verInactivas, setVerInactivas] = useState(false);
  const [form, setForm] = useState<Form | null>(null);
  const [formError, setFormError] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try { setCuentas(await contableApi.cuentas(token)); setError(''); }
    catch (e) { setError(errorMsg(e, 'No se pudo cargar el plan de cuentas')); }
  }, [token]);
  useEffect(() => { void cargar(); }, [cargar]);

  const porCodigo = useMemo(() => new Map((cuentas ?? []).map((c) => [c.codigo, c])), [cuentas]);
  const clases = useMemo(() => (cuentas ?? []).filter((c) => c.nivel === 1), [cuentas]);

  const hijas = useMemo(() => {
    const mapa = new Map<string | null, Cuenta[]>();
    for (const c of cuentas ?? []) {
      if (!verInactivas && !c.activa) continue;
      const lista = mapa.get(c.codigoPadre) ?? [];
      lista.push(c);
      mapa.set(c.codigoPadre, lista);
    }
    return mapa;
  }, [cuentas, verInactivas]);

  const q = buscar.trim().toLowerCase();
  const filas = useMemo(() => {
    if (q) {
      return (cuentas ?? [])
        .filter((c) => (verInactivas || c.activa) && (!clase || c.codigo.startsWith(clase)) && (c.codigo.startsWith(q) || c.nombre.toLowerCase().includes(q)))
        .slice(0, MAX_RESULTADOS);
    }
    const visibles: Cuenta[] = [];
    const recorrer = (padre: string | null) => {
      for (const c of hijas.get(padre) ?? []) {
        if (padre === null && clase && c.codigo !== clase) continue;
        visibles.push(c);
        if (abiertas.has(c.codigo)) recorrer(c.codigo);
      }
    };
    recorrer(null);
    return visibles;
  }, [cuentas, hijas, abiertas, q, clase, verInactivas]);

  const ruta = (c: Cuenta) => {
    const partes: string[] = [];
    for (let p = c.codigoPadre ? porCodigo.get(c.codigoPadre) : undefined; p; p = p.codigoPadre ? porCodigo.get(p.codigoPadre) : undefined) partes.unshift(p.nombre);
    return partes.join(' › ');
  };

  const alternar = (codigo: string) => setAbiertas((prev) => {
    const next = new Set(prev);
    if (next.has(codigo)) next.delete(codigo); else next.add(codigo);
    return next;
  });
  const expandirGrupos = () => setAbiertas(new Set((cuentas ?? []).filter((c) => c.nivel <= 2 && (!clase || c.codigo.startsWith(clase))).map((c) => c.codigo)));
  const elegirClase = (codigo: string | null) => {
    setClase(codigo);
    if (codigo) setAbiertas((prev) => new Set(prev).add(codigo));
  };

  const sufijoLibre = (codigoPadre: string) => {
    const usados = new Set((cuentas ?? []).filter((c) => c.codigoPadre === codigoPadre).map((c) => c.codigo.slice(-2)));
    return Array.from({ length: 99 }, (_, i) => String(i + 1).padStart(2, '0')).find((s) => !usados.has(s)) ?? '';
  };
  const abrirCrear = (padre?: Cuenta) => {
    setFormError('');
    setForm({
      cuenta: null, codigoPadre: padre?.codigo ?? '', sufijo: padre ? sufijoLibre(padre.codigo) : '', nombre: '',
      naturaleza: padre?.naturaleza ?? 'D', exigeTercero: false, exigeCentroCosto: false
    });
  };
  const abrirEditar = (c: Cuenta) => {
    setFormError('');
    setForm({ cuenta: c, codigoPadre: c.codigoPadre ?? '', sufijo: '', nombre: c.nombre, naturaleza: c.naturaleza, exigeTercero: c.exigeTercero, exigeCentroCosto: c.exigeCentroCosto });
  };
  const cambiarPadre = (codigo: string) => {
    if (!form) return;
    const padre = porCodigo.get(codigo);
    setForm({ ...form, codigoPadre: codigo, ...(padre && padre.nivel >= 4 ? { sufijo: sufijoLibre(codigo), naturaleza: padre.naturaleza } : {}) });
  };

  const padreForm = form ? porCodigo.get(form.codigoPadre) : undefined;
  const padreValido = Boolean(padreForm && padreForm.nivel >= 4 && padreForm.activa);
  const esPuc = form?.cuenta?.origen === 'PUC';
  const padresPosibles = useMemo(() => (cuentas ?? []).filter((c) => c.nivel >= 4 && c.activa), [cuentas]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.cuenta && !padreValido) { setFormError('Elige una subcuenta (6 dígitos) o una auxiliar activa como cuenta padre'); return; }
    setGuardando(true);
    setFormError('');
    try {
      if (!form.cuenta) {
        const creada = await contableApi.crearAuxiliar(token, {
          codigoPadre: form.codigoPadre, sufijo: form.sufijo, nombre: form.nombre, naturaleza: form.naturaleza,
          exigeTercero: form.exigeTercero, exigeCentroCosto: form.exigeCentroCosto
        });
        // Deja visible la cuenta nueva: abre su rama completa
        setAbiertas((prev) => {
          const next = new Set(prev);
          for (let p: string | null = form.codigoPadre; p; p = porCodigo.get(p)?.codigoPadre ?? null) next.add(p);
          return next;
        });
        notify(`Cuenta ${creada.codigo} creada`, 'success');
      } else {
        await contableApi.actualizar(token, form.cuenta.codigo, {
          ...(esPuc ? {} : { nombre: form.nombre, naturaleza: form.naturaleza }),
          exigeTercero: form.exigeTercero, exigeCentroCosto: form.exigeCentroCosto
        });
        notify(`Cuenta ${form.cuenta.codigo} actualizada`, 'success');
      }
      setForm(null);
      await cargar();
    } catch (err) {
      setFormError(errorMsg(err, 'No se pudo guardar la cuenta'));
    } finally {
      setGuardando(false);
    }
  };

  const cambiarEstado = async (c: Cuenta) => {
    try {
      await contableApi.actualizar(token, c.codigo, { activa: !c.activa });
      notify(`Cuenta ${c.codigo} ${c.activa ? 'desactivada' : 'activada'}`, 'success');
      await cargar();
    } catch (err) {
      notify(errorMsg(err, 'No se pudo cambiar el estado'), 'error');
    }
  };

  const activas = cuentas?.filter((c) => c.activa) ?? [];
  const kpis = [
    ['Cuentas activas', activas.length],
    ['Reciben movimiento', activas.filter((c) => c.aceptaMovimiento).length],
    ['Auxiliares propias', cuentas?.filter((c) => c.origen === 'ENTIDAD').length ?? 0],
    ['Inactivas', (cuentas?.length ?? 0) - activas.length]
  ] as const;

  return (
    <div className="rec pc">
      <header className="rec-head">
        <div>
          <span className="section-kicker">Contabilidad</span>
          <h1>Plan de cuentas</h1>
          <p className="rec-hint">PUC del Decreto 2650 de 1993. Las cuentas auxiliares (8 dígitos o más) las crea la entidad.</p>
        </div>
        {puedeEditar && (
          <button type="button" className="rec-btn primary" onClick={() => abrirCrear()}>
            <Plus size={16} aria-hidden="true" /> Nueva auxiliar
          </button>
        )}
      </header>

      {error && <p className="rec-callout bad" role="alert">{error}</p>}

      <div className="rec-tiles">
        {kpis.map(([label, valor]) => (
          <div key={label}><span>{label}</span><strong>{cuentas ? valor.toLocaleString('es-CO') : '—'}</strong></div>
        ))}
      </div>

      <section className="rec-panel flush">
        <div className="pc-toolbar">
          <label className="pc-search" htmlFor="pc-buscar">
            <Search size={16} aria-hidden="true" />
            <span className="sr-only">Buscar cuenta</span>
            <input id="pc-buscar" type="search" value={buscar} placeholder="Buscar por código o nombre (ej: 1305, cartera)" onChange={(e) => setBuscar(e.target.value)} />
          </label>
          <div className="rec-actions">
            {!q && (
              <>
                <button type="button" className="rec-btn" onClick={expandirGrupos}><ChevronsUpDown size={15} aria-hidden="true" /> Expandir grupos</button>
                <button type="button" className="rec-btn" onClick={() => setAbiertas(new Set())}><ChevronsDownUp size={15} aria-hidden="true" /> Contraer</button>
              </>
            )}
            <label className="pc-check"><input type="checkbox" checked={verInactivas} onChange={(e) => setVerInactivas(e.target.checked)} /> Ver inactivas</label>
          </div>
        </div>

        <div className="pc-chips" role="group" aria-label="Filtrar por clase">
          <button type="button" className={!clase ? 'active' : ''} aria-pressed={!clase} onClick={() => elegirClase(null)}>Todas</button>
          {clases.map((c) => (
            <button key={c.codigo} type="button" className={clase === c.codigo ? 'active' : ''} aria-pressed={clase === c.codigo} onClick={() => elegirClase(c.codigo)}>
              <b>{c.codigo}</b> {c.nombre.charAt(0) + c.nombre.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        {!cuentas && !error && <div className="rec-empty">Cargando plan de cuentas…</div>}
        {cuentas && filas.length === 0 && (
          <div className="rec-empty">
            <Search size={22} aria-hidden="true" />
            <span>No hay cuentas que coincidan{q ? ` con “${buscar.trim()}”` : ''}.</span>
          </div>
        )}
        {cuentas && filas.length > 0 && (
          <div className="rec-tscroll pc-scroll">
            <table className="rec-table pc-table">
              <thead>
                <tr>
                  <th>Código</th><th>Nombre</th><th>Nivel</th><th>Naturaleza</th><th>Movimiento</th><th>Estado</th>
                  {puedeEditar && <th><span className="sr-only">Acciones</span></th>}
                </tr>
              </thead>
              <tbody>
                {filas.map((c) => {
                  const tieneHijas = (hijas.get(c.codigo)?.length ?? 0) > 0;
                  const abierta = abiertas.has(c.codigo);
                  return (
                    <tr key={c.codigo} className={`pc-n${c.nivel} ${c.activa ? '' : 'pc-off'}`}>
                      <td className="pc-code" style={{ paddingLeft: q ? 14 : 14 + (c.nivel - 1) * 20 }}>
                        {!q && tieneHijas ? (
                          <button type="button" className="pc-toggle" onClick={() => alternar(c.codigo)} aria-expanded={abierta}
                            aria-label={`${abierta ? 'Contraer' : 'Expandir'} ${c.codigo} ${c.nombre}`}>
                            {abierta ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
                          </button>
                        ) : <span className="pc-toggle-space" />}
                        <Resaltado texto={c.codigo} q={/^\d+$/.test(q) ? q : ''} />
                      </td>
                      <td className="pc-name">
                        <Resaltado texto={c.nombre} q={q} />
                        {q && c.codigoPadre && <small>{ruta(c)}</small>}
                        {(c.exigeTercero || c.exigeCentroCosto) && (
                          <span className="rec-chips pc-tags">
                            {c.exigeTercero && <span className="rec-pill rec-neutral">Tercero</span>}
                            {c.exigeCentroCosto && <span className="rec-pill rec-neutral">Centro de costo</span>}
                          </span>
                        )}
                      </td>
                      <td><span className={`pc-level pc-level-${c.nivel}`}>{NIVELES[c.nivel]}</span></td>
                      <td><span className={`rec-pill ${c.naturaleza === 'D' ? 'rec-info' : 'rec-warn'}`}>{NAT[c.naturaleza]}</span></td>
                      <td>{c.aceptaMovimiento ? <span className="pc-mov"><Check size={14} aria-hidden="true" /> Recibe</span> : <span className="rec-muted">—</span>}</td>
                      <td><span className={`rec-pill ${c.activa ? 'rec-good' : 'rec-neutral'}`}>{c.activa ? 'Activa' : 'Inactiva'}</span></td>
                      {puedeEditar && (
                        <td>
                          <div className="rec-row-actions pc-actions">
                            {c.nivel >= 4 && c.activa && (
                              <button type="button" className="rec-btn link" onClick={() => abrirCrear(c)} title={`Nueva auxiliar en ${c.codigo}`}>
                                <Plus size={14} aria-hidden="true" /> Auxiliar
                              </button>
                            )}
                            <button type="button" className="rec-btn link" onClick={() => abrirEditar(c)} aria-label={`Editar ${c.codigo}`} title="Editar">
                              <Pencil size={14} aria-hidden="true" />
                            </button>
                            <button type="button" className={`rec-btn link ${c.activa ? 'danger' : ''}`} onClick={() => void cambiarEstado(c)}
                              aria-label={`${c.activa ? 'Desactivar' : 'Activar'} ${c.codigo}`} title={c.activa ? 'Desactivar' : 'Activar'}>
                              <Power size={14} aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {q && filas.length === MAX_RESULTADOS && (
              <p className="rec-hint pc-foot">Se muestran los primeros {MAX_RESULTADOS} resultados. Afina la búsqueda.</p>
            )}
          </div>
        )}
      </section>

      {form && (
        <CatalogFormDrawer kind="cuenta" editing={Boolean(form.cuenta)} busy={guardando} message={formError} messageTone="error"
          onDismissMessage={() => setFormError('')} onClose={() => { if (!guardando) setForm(null); }} onSubmit={guardar}>
          <div className="pc-form">
            <div className="pc-preview">
              <span>{form.cuenta ? NIVELES[form.cuenta.nivel] : 'Código de la nueva cuenta'}</span>
              <strong>{form.cuenta ? form.cuenta.codigo : `${form.codigoPadre || '······'}${form.sufijo || '··'}`}</strong>
              <small>{form.cuenta ? ruta(form.cuenta) || 'Clase del PUC' : padreForm ? `${ruta(padreForm)} › ${padreForm.nombre}` : 'Elige la cuenta padre'}</small>
            </div>

            <CatalogSectionHeader title="Identificación" description={form.cuenta ? 'Datos básicos de la cuenta.' : 'Ubicación en el plan de cuentas y nombre.'} />
            <div className="field-grid">
              {!form.cuenta && (
                <>
                  <label className="product-field"><span>Cuenta padre *</span>
                    <input required list="pc-padres" inputMode="numeric" value={form.codigoPadre} placeholder="Ej: 130505"
                      onChange={(e) => cambiarPadre(e.target.value.replace(/\D/g, ''))} aria-invalid={Boolean(form.codigoPadre) && !padreValido} />
                    <datalist id="pc-padres">
                      {padresPosibles.map((c) => <option key={c.codigo} value={c.codigo}>{c.nombre}</option>)}
                    </datalist>
                  </label>
                  <label className="product-field"><span>Dígitos finales *</span>
                    <input required inputMode="numeric" pattern="0[1-9]|[1-9][0-9]" maxLength={2} value={form.sufijo} placeholder="01"
                      onChange={(e) => setForm({ ...form, sufijo: e.target.value.replace(/\D/g, '') })} />
                  </label>
                </>
              )}
              <label className="product-field pc-span"><span>Nombre *</span>
                <input required minLength={3} maxLength={200} disabled={esPuc} value={form.nombre} placeholder="Ej: Cartera libranza vigente"
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })} />
              </label>
            </div>

            <CatalogSectionHeader title="Naturaleza" description="Columna en la que aumenta el saldo de la cuenta." kind="calculation" />
            <div className="pc-segmented" role="radiogroup" aria-label="Naturaleza">
              {(['D', 'C'] as const).map((n) => (
                <label key={n} className={form.naturaleza === n ? 'active' : ''}>
                  <input type="radio" name="pc-nat" value={n} checked={form.naturaleza === n} disabled={esPuc} onChange={() => setForm({ ...form, naturaleza: n })} />
                  {NAT[n]}
                </label>
              ))}
            </div>

            <CatalogSectionHeader title="Controles" description="Datos obligatorios al registrar movimientos en esta cuenta." kind="additional" />
            <div className="pc-switches">
              <label>
                <input type="checkbox" checked={form.exigeTercero} onChange={(e) => setForm({ ...form, exigeTercero: e.target.checked })} />
                <span><strong>Exige tercero</strong><small>Cada movimiento debe indicar cliente, proveedor o entidad.</small></span>
              </label>
              <label>
                <input type="checkbox" checked={form.exigeCentroCosto} onChange={(e) => setForm({ ...form, exigeCentroCosto: e.target.checked })} />
                <span><strong>Exige centro de costo</strong><small>Cada movimiento debe indicar el área o línea que lo genera.</small></span>
              </label>
            </div>

            {esPuc && <p className="rec-callout warn">El nombre y la naturaleza los fija el Decreto 2650. Para personalizarla, crea una auxiliar debajo.</p>}
          </div>
        </CatalogFormDrawer>
      )}
    </div>
  );
};
