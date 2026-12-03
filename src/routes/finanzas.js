const express = require('express');
const { query } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney, parseOptionalInt } = require('../utils/validators');

const router = express.Router();

function buildMovimientoPayload(body) {
  const today = new Date().toISOString().slice(0, 10);
  const tipo = body.tipo === 'Egreso' ? 'Egreso' : 'Ingreso';
  return {
    tipo,
    categoria: requireText(body.categoria, 'categoria'),
    concepto: requireText(body.concepto, 'concepto'),
    monto: parseMoney(body.monto, 'monto', { required: true }),
    fecha_movimiento: optionalText(body.fecha_movimiento, today),
    metodo_pago: optionalText(body.metodo_pago, 'Transferencia'),
    estatus: optionalText(body.estatus, 'Confirmado'),
    cliente_id: parseOptionalInt(body.cliente_id),
    proveedor_id: parseOptionalInt(body.proveedor_id),
    empleado_id: parseOptionalInt(body.empleado_id),
    referencia: optionalText(body.referencia),
    notas: optionalText(body.notas),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, tipo, categoria, estatus } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(mf.concepto LIKE ? OR mf.categoria LIKE ? OR mf.referencia LIKE ? OR mf.notas LIKE ?)');
      params.push(term, term, term, term);
    }
    if (tipo && tipo.trim()) {
      conditions.push('mf.tipo = ?');
      params.push(tipo.trim());
    }
    if (categoria && categoria.trim()) {
      conditions.push('mf.categoria = ?');
      params.push(categoria.trim());
    }
    if (estatus && estatus.trim()) {
      conditions.push('mf.estatus = ?');
      params.push(estatus.trim());
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const movimientos = await query(
      `
      SELECT
        mf.*,
        c.nombre_negocio AS cliente_nombre,
        p.nombre_empresa AS proveedor_nombre,
        e.nombre_completo AS empleado_nombre
      FROM movimientos_financieros mf
      LEFT JOIN clientes c ON mf.cliente_id = c.cliente_id
      LEFT JOIN proveedores p ON mf.proveedor_id = p.proveedor_id
      LEFT JOIN empleados e ON mf.empleado_id = e.empleado_id
      ${whereSql}
      ORDER BY mf.fecha_movimiento DESC, mf.movimiento_id DESC
      `,
      params
    );

    const [ventasTotales] = await query(`
      SELECT
        COALESCE(SUM(CASE WHEN estado_pago <> 'Cancelado' THEN anticipo_pagado ELSE 0 END), 0) AS ingresos_ventas,
        COALESCE(SUM(CASE WHEN estado_pago <> 'Cancelado' THEN saldo_pendiente ELSE 0 END), 0) AS cuentas_por_cobrar
      FROM ventas
    `);

    const [gastosProv] = await query(`
      SELECT
        COALESCE(SUM(CASE WHEN estatus_pago <> 'Cancelado' THEN monto ELSE 0 END), 0) AS egresos_proveedores
      FROM compras_proveedores
    `);

    const [movResumen] = await query(`
      SELECT
        COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estatus = 'Confirmado' THEN monto ELSE 0 END), 0) AS otros_ingresos,
        COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estatus = 'Confirmado' THEN monto ELSE 0 END), 0) AS otros_egresos,
        COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estatus = 'Pendiente' THEN monto ELSE 0 END), 0) AS egresos_pendientes
      FROM movimientos_financieros
    `);

    const [nomina] = await query(`
      SELECT COALESCE(SUM(salario_mensual), 0) AS nomina_mensual
      FROM empleados
      WHERE estatus = 'Activo'
    `);

    const ingresosVentas = Number(ventasTotales.ingresos_ventas || 0);
    const otrosIngresos = Number(movResumen.otros_ingresos || 0);
    const egresosProveedores = Number(gastosProv.egresos_proveedores || 0);
    const otrosEgresos = Number(movResumen.otros_egresos || 0);

    const ingresosTotales = Math.round((ingresosVentas + otrosIngresos) * 100) / 100;
    const egresosTotales = Math.round((egresosProveedores + otrosEgresos) * 100) / 100;

    res.json({
      ok: true,
      data: movimientos,
      resumen: {
        ingresos_ventas: ingresosVentas,
        otros_ingresos: otrosIngresos,
        ingresos_totales: ingresosTotales,
        egresos_proveedores: egresosProveedores,
        otros_egresos: otrosEgresos,
        egresos_totales: egresosTotales,
        flujo_neto: Math.round((ingresosTotales - egresosTotales) * 100) / 100,
        cuentas_por_cobrar: Number(ventasTotales.cuentas_por_cobrar || 0),
        egresos_pendientes: Number(movResumen.egresos_pendientes || 0),
        nomina_mensual_referencia: Number(nomina.nomina_mensual || 0),
      },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const m = buildMovimientoPayload(req.body);
    const result = await query(
      `
      INSERT INTO movimientos_financieros (
        tipo, categoria, concepto, monto, fecha_movimiento, metodo_pago,
        estatus, cliente_id, proveedor_id, empleado_id, referencia, notas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        m.tipo,
        m.categoria,
        m.concepto,
        m.monto,
        m.fecha_movimiento,
        m.metodo_pago,
        m.estatus,
        m.cliente_id,
        m.proveedor_id,
        m.empleado_id,
        m.referencia,
        m.notas,
      ]
    );

    const [created] = await query('SELECT * FROM movimientos_financieros WHERE movimiento_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT movimiento_id FROM movimientos_financieros WHERE movimiento_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Movimiento financiero no encontrado.');
    }

    const m = buildMovimientoPayload(req.body);
    await query(
      `
      UPDATE movimientos_financieros SET
        tipo = ?,
        categoria = ?,
        concepto = ?,
        monto = ?,
        fecha_movimiento = ?,
        metodo_pago = ?,
        estatus = ?,
        cliente_id = ?,
        proveedor_id = ?,
        empleado_id = ?,
        referencia = ?,
        notas = ?
      WHERE movimiento_id = ?
      `,
      [
        m.tipo,
        m.categoria,
        m.concepto,
        m.monto,
        m.fecha_movimiento,
        m.metodo_pago,
        m.estatus,
        m.cliente_id,
        m.proveedor_id,
        m.empleado_id,
        m.referencia,
        m.notas,
        id,
      ]
    );

    const [updated] = await query('SELECT * FROM movimientos_financieros WHERE movimiento_id = ?', [id]);
    res.json({ ok: true, data: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM movimientos_financieros WHERE movimiento_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Movimiento financiero no encontrado.');
    }
    res.json({ ok: true, message: 'Movimiento eliminado correctamente.' });
  })
);

module.exports = router;
