// node --test scripts/test-detalle-credito.mjs
import assert from 'node:assert/strict';
import test from 'node:test';
import { conceptosFinanciados, movimientosCredito } from '../src/components/creditos/detalleCredito.ts';

// CR-001167, checked against the old system's statement.
const liq = {
  valorCredito: 197388928, valorDesembolso: 184000000,
  conceptos: [
    { descripcion: 'GARANTIA 6 Tasa 2% Plazo 1 Vr. cuota', valor: 201336707 },
    { descripcion: 'GARANTIA 6 - CLIENTE', cuenta: '1305', valor: 197388928 },
    { descripcion: 'VALOR DESEMBOLSO CLIENTE', valor: 184000000 },
    { descripcion: '001012 - FIANZA UNO - COOPHUMANA', cuenta: '28150502', valor: 2348928 },
    { descripcion: '001011 - CORRETAJE GARANTIA SEIS - P&S', cuenta: '28150511', valor: 11040000 }
  ]
};
const pago = (id, fechaPago, capital, interes, estadoPago = 'APLICADO') => ({ id, fechaPago, valorPago: capital + interes, referenciaPago: `RC-${id}`, estadoPago, aplicaciones: [{ cuota: 1, capital, interes, cargos: 0, mora: 0, total: capital + interes }] });
const desembolso = (id, estadoDesembolso) => ({ id, numeroEgreso: `CE-${id}`, fechaDesembolso: '2026-06-17', estadoDesembolso });
const base = { credito: {}, liquidacionDefinitiva: liq, extracto: [], desembolsos: [desembolso(1, 'EJECUTADO')] };

test('running balance matches the old statement; payments out of order are sorted', () => {
  const m = movimientosCredito({ ...base, pagos: [pago(2, '2026-09-23', 20000000, 0), pago(1, '2026-07-17', 6552221, 3947779)] });
  assert.deepEqual(m.map((x) => x.saldoFinal), [197388928, 190836707, 170836707]);
});

test('a reversed payment does not lower the balance', () => {
  const m = movimientosCredito({ ...base, pagos: [pago(1, '2026-07-17', 1000, 0, 'REVERSADO')] });
  assert.equal(m.at(-1).saldoFinal, 197388928);
});

test('an annulled disbursement brings the balance back to zero', () => {
  const m = movimientosCredito({ ...base, desembolsos: [desembolso(1, 'ANULADO')], pagos: [] });
  assert.deepEqual(m.map((x) => [x.tipo, x.saldoFinal]), [['CE', 197388928], ['AE', 0]]);
});

test('concepts add up to credit value minus cash paid, for migrated and native settlements', () => {
  assert.deepEqual(conceptosFinanciados(liq).map((c) => c.valor), [2348928, 11040000]);
  const nativa = { valorCredito: 110, valorDesembolso: 95, conceptos: [{ clase: 'CARGO_FINANCIADO', nombre: 'Fianza', valorCalculado: 10 }, { clase: 'INTERES', nombre: 'Tasa', valorCalculado: 2 }] };
  assert.deepEqual(conceptosFinanciados(nativa), [{ nombre: 'Fianza', cuenta: null, valor: 10 }, { nombre: 'Otros cargos', cuenta: null, valor: 5 }]);
});
