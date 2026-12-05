import type { CreditoDesembolsoRow, CreditoExpediente, CreditoPagoRow } from '../../api';

export type ConceptoFinanciado = { nombre: string; cuenta: string | null; valor: number };

export type MovimientoCredito = {
  key: string;
  tipo: 'CE' | 'AE' | 'RC';
  documento: string;
  fecha: string;
  saldoInicial: number;
  capital: number;
  interes: number;
  mora: number;
  cargos: number;
  saldoFinal: number;
  total: number;
  reversado: boolean;
  desembolso?: CreditoDesembolsoRow;
  pago?: CreditoPagoRow;
};

type Fuente = Pick<CreditoExpediente, 'credito' | 'liquidacionDefinitiva' | 'desembolsos' | 'pagos' | 'extracto'>;

export const valorCreditoDe = (e: Pick<CreditoExpediente, 'credito' | 'liquidacionDefinitiva'>) =>
  e.liquidacionDefinitiva?.valorCredito ?? e.credito.valorCredito ?? e.credito.montoSolicitado;

/** What makes up the gap between the credit value and the money paid out (guarantee, insurance, brokerage, discounts). */
export function conceptosFinanciados(liq: CreditoExpediente['liquidacionDefinitiva']): ConceptoFinanciado[] {
  if (!liq) return [];
  const conceptos = liq.conceptos.flatMap((c): ConceptoFinanciado[] => {
    // Our own settlements carry `clase`; the ones migrated from the old system carry the voucher line.
    if (c.clase) {
      return ['CARGO_FINANCIADO', 'DESCUENTO_DESEMBOLSO'].includes(String(c.clase))
        ? [{ nombre: String(c.nombre), cuenta: null, valor: Number(c.valorCalculado) }]
        : [];
    }
    const nombre = String(c.descripcion ?? '');
    if (!/^\d+ - /.test(nombre)) return [];
    return [{ nombre: nombre.replace(/^\d+ - /, ''), cuenta: c.cuenta ? String(c.cuenta) : null, valor: Number(c.valor) }];
  }).filter((c) => c.valor);
  const resto = Math.round(liq.valorCredito - liq.valorDesembolso - conceptos.reduce((s, c) => s + c.valor, 0));
  if (Math.abs(resto) > 1) conceptos.push({ nombre: 'Otros cargos', cuenta: null, valor: resto });
  return conceptos;
}

/** Real movements in order: disbursements (and their annulments), then payments, with the running principal balance. */
export function movimientosCredito(e: Fuente): MovimientoCredito[] {
  const valorCredito = valorCreditoDe(e);
  const movimientos: MovimientoCredito[] = [];
  let saldo = 0;

  for (const d of [...e.desembolsos].sort((a, b) => a.id - b.id)) {
    const documento = d.numeroEgreso ?? d.numeroOrden ?? `Egreso ${d.id}`;
    const base = { documento, interes: 0, mora: 0, cargos: 0, reversado: false, desembolso: d };
    movimientos.push({ ...base, key: `ce-${d.id}`, tipo: 'CE', fecha: d.fechaDesembolso, saldoInicial: saldo, capital: -valorCredito, saldoFinal: saldo + valorCredito, total: valorCredito });
    saldo += valorCredito;
    if (d.estadoDesembolso === 'ANULADO') {
      const reverso = e.extracto.find((m) => m.tipo === 'REVERSO_DESEMBOLSO' && m.referenciaId === d.id);
      movimientos.push({ ...base, key: `ae-${d.id}`, tipo: 'AE', fecha: reverso?.fecha ?? d.fechaDesembolso, saldoInicial: saldo, capital: valorCredito, saldoFinal: saldo - valorCredito, total: -valorCredito });
      saldo -= valorCredito;
    }
  }

  for (const p of [...e.pagos].sort((a, b) => a.fechaPago.localeCompare(b.fechaPago) || a.id - b.id)) {
    const suma = (campo: 'capital' | 'interes' | 'mora' | 'cargos') => p.aplicaciones.reduce((s, a) => s + a[campo], 0);
    const reversado = p.estadoPago === 'REVERSADO';
    const capital = suma('capital');
    const saldoFinal = reversado ? saldo : saldo - capital;
    movimientos.push({
      key: `rc-${p.id}`, tipo: 'RC', documento: p.referenciaPago ?? `Pago ${p.id}`, fecha: p.fechaPago, saldoInicial: saldo,
      capital, interes: suma('interes'), mora: suma('mora'), cargos: suma('cargos'), saldoFinal, total: p.valorPago, reversado, pago: p
    });
    saldo = saldoFinal;
  }
  return movimientos;
}
