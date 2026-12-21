import React from 'react';
import { logoSrc, useBranding } from '../../branding';
import { fecha } from '../recaudo/recaudo.api';
import { numeroComprobante, valor, type ComprobanteDetalle } from './contabilidad.api';
import { valorEnLetras } from './letras';

const TITULO: Record<string, [string, string]> = { RC: ['Recibo de caja', 'Recibido de'], CE: ['Comprobante de egreso', 'Pagado a'] };

/** Recibo de caja o comprobante de egreso listo para imprimir (también sirve para cualquier otro comprobante). */
export const Recibo: React.FC<{ c: ComprobanteDetalle }> = ({ c }) => {
  const branding = useBranding();
  const logo = logoSrc(branding);
  const [titulo, quien] = TITULO[c.tipo] ?? [c.tipoNombre, 'Tercero'];
  const tercero = c.lineas.find((l) => l.terceroIdentificacion);
  return (
    <article className="cb-recibo">
      <header>
        <div className="cb-recibo-marca">
          {logo && <img src={logo} alt="" />}
          <strong>{branding.nombreComercial}</strong>
        </div>
        <div className="cb-recibo-num">
          <span>{titulo}</span>
          <strong>N.º {numeroComprobante(c)}</strong>
          <small>{fecha(c.fecha)}</small>
        </div>
      </header>
      {c.estado === 'ANULADO' && <p className="cb-recibo-anulado">ANULADO: {c.motivoAnulacion}</p>}
      <dl>
        <dt>{quien}</dt><dd>{tercero ? `${tercero.terceroNombre} · ${tercero.terceroIdentificacion}` : '—'}</dd>
        <dt>La suma de</dt><dd><strong>{valor(c.total)}</strong> · {valorEnLetras(c.total)}</dd>
        <dt>Por concepto de</dt><dd>{c.descripcion}</dd>
      </dl>
      <table>
        <thead><tr><th>Cuenta</th><th>Nombre</th><th>Detalle</th><th className="num">Débito</th><th className="num">Crédito</th></tr></thead>
        <tbody>
          {c.lineas.map((l, i) => (
            <tr key={i}><td>{l.cuenta}</td><td>{l.cuentaNombre}</td><td>{l.descripcion}</td><td className="num">{valor(l.debito)}</td><td className="num">{valor(l.credito)}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={3}>Sumas iguales</td><td className="num">{valor(c.total)}</td><td className="num">{valor(c.total)}</td></tr></tfoot>
      </table>
      <footer>
        <div>Elaboró<small>{c.creadoPor ?? ''}</small></div>
        <div>Aprobó</div>
        <div>{c.tipo === 'CE' ? 'Beneficiario' : 'Entregó'}<small>C.C. / NIT</small></div>
      </footer>
    </article>
  );
};
