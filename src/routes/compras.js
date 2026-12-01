const express = require('express');
const { query } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney, parseOptionalInt } = require('../utils/validators');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { proveedor_id, cliente_id, estatus_pago } = req.query;
    const conditions = [];
    const params = [];

    if (proveedor_id) {
      conditions.push('cp.proveedor_id = ?');
      params.push(parseOptionalInt(proveedor_id));
    }
    if (cliente_id) {
      conditions.push('cp.cliente_id = ?');
      params.push(parseOptionalInt(cliente_id));
    }
    if (estatus_pago) {
      conditions.push('cp.estatus_pago = ?');
      params.push(estatus_pago.trim());
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `
      SELECT
        cp.*,
        pr.nombre_empresa AS proveedor_nombre,
        c.nombre_negocio AS cliente_nombre
      FROM compras_proveedores cp
      INNER JOIN proveedores pr ON cp.proveedor_id = pr.proveedor_id
      LEFT JOIN clientes c ON cp.cliente_id = c.cliente_id
      ${whereSql}
      ORDER BY cp.fecha_gasto DESC, cp.compra_id DESC
      `,
      params
    );

    res.json({ ok: true, data: rows });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const proveedor_id = parseOptionalInt(req.body.proveedor_id);
    if (!proveedor_id) {
      throw new HttpError(400, "El campo 'proveedor_id' es obligatorio.");
    }
    const cliente_id = parseOptionalInt(req.body.cliente_id);
    const concepto_gasto = requireText(req.body.concepto_gasto, 'concepto_gasto');
    const categoria_gasto = optionalText(req.body.categoria_gasto, 'Operativo');
    const monto = parseMoney(req.body.monto, 'monto', { required: true });
    const fecha_gasto = optionalText(req.body.fecha_gasto, new Date().toISOString().slice(0, 10));
    const estatus_pago = optionalText(req.body.estatus_pago, 'Pagado');
    const notas = optionalText(req.body.notas);

    const result = await query(
      `
      INSERT INTO compras_proveedores (
        proveedor_id, cliente_id, concepto_gasto, categoria_gasto,
        monto, fecha_gasto, estatus_pago, notas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [proveedor_id, cliente_id, concepto_gasto, categoria_gasto, monto, fecha_gasto, estatus_pago, notas]
    );

    const [created] = await query('SELECT * FROM compras_proveedores WHERE compra_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM compras_proveedores WHERE compra_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Gasto no encontrado.');
    }
    res.json({ ok: true, message: 'Gasto eliminado correctamente.' });
  })
);

module.exports = router;
