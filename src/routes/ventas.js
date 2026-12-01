const express = require('express');
const { query, withTransaction } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const {
  requireText,
  optionalText,
  parseMoney,
  parseOptionalInt,
  computeSaleFinancials,
} = require('../utils/validators');

const router = express.Router();

function normalizeSaleDetails(rawDetalles) {
  if (!Array.isArray(rawDetalles)) return [];
  return rawDetalles
    .filter((d) => d && String(d.componente || '').trim() !== '')
    .map((d) => {
      const cantidad = Math.max(Number.parseInt(d.cantidad || 1, 10) || 1, 1);
      const precioUnitario = parseMoney(d.precio_unitario, 'precio_unitario', { defaultValue: 0 });
      return {
        componente: String(d.componente).trim(),
        descripcion_componente: optionalText(d.descripcion_componente),
        cantidad,
        precio_unitario: precioUnitario,
        subtotal: Math.round(cantidad * precioUnitario * 100) / 100,
      };
    });
}

async function attachDetailsToSales(sales) {
  if (sales.length === 0) return [];
  const ids = sales.map((s) => s.venta_id);
  const placeholders = ids.map(() => '?').join(',');
  const detalles = await query(
    `SELECT * FROM detalle_ventas WHERE venta_id IN (${placeholders}) ORDER BY detalle_id ASC`,
    ids
  );

  const grouped = new Map();
  for (const row of detalles) {
    if (!grouped.has(row.venta_id)) grouped.set(row.venta_id, []);
    grouped.get(row.venta_id).push(row);
  }

  return sales.map((s) => ({
    ...s,
    detalles: grouped.get(s.venta_id) || [],
  }));
}

function buildSalePayload(body) {
  const cliente_id = parseOptionalInt(body.cliente_id);
  if (!cliente_id) {
    throw new HttpError(400, "El campo 'cliente_id' es obligatorio.");
  }

  const detalles = normalizeSaleDetails(body.detalles);
  const montoFromDetails =
    detalles.length > 0 && (body.monto_total === undefined || body.monto_total === '' || body.monto_total === null)
      ? detalles.reduce((sum, item) => sum + item.subtotal, 0)
      : body.monto_total;

  const financials = computeSaleFinancials(montoFromDetails, body.anticipo_pagado, body.estado_pago);

  return {
    cliente_id,
    plan_id: parseOptionalInt(body.plan_id),
    concepto_o_paquete: requireText(body.concepto_o_paquete, 'concepto_o_paquete'),
    descripcion_alcance: optionalText(body.descripcion_alcance),
    tipo_venta: optionalText(body.tipo_venta, 'Proyecto inicial'),
    ...financials,
    metodo_pago: optionalText(body.metodo_pago, 'Transferencia'),
    fecha_venta: optionalText(body.fecha_venta, new Date().toISOString().slice(0, 19).replace('T', ' ')),
    fecha_entrega_estimada: optionalText(body.fecha_entrega_estimada),
    detalles,
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, estado_pago, cliente_id, tipo_venta } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(
        '(v.concepto_o_paquete LIKE ? OR v.descripcion_alcance LIKE ? OR c.nombre_negocio LIKE ? OR c.propietario_contacto LIKE ?)'
      );
      params.push(term, term, term, term);
    }
    if (estado_pago && estado_pago.trim()) {
      conditions.push('v.estado_pago = ?');
      params.push(estado_pago.trim());
    }
    if (cliente_id && cliente_id.trim()) {
      conditions.push('v.cliente_id = ?');
      params.push(parseOptionalInt(cliente_id));
    }
    if (tipo_venta && tipo_venta.trim()) {
      conditions.push('v.tipo_venta = ?');
      params.push(tipo_venta.trim());
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `
      SELECT
        v.*,
        c.nombre_negocio,
        c.propietario_contacto,
        c.ciudad_estado,
        p.nombre_plan
      FROM ventas v
      INNER JOIN clientes c ON v.cliente_id = c.cliente_id
      LEFT JOIN planes_servicios p ON v.plan_id = p.plan_id
      ${whereSql}
      ORDER BY v.fecha_venta DESC, v.venta_id DESC
      `,
      params
    );

    const data = await attachDetailsToSales(rows);
    res.json({ ok: true, data });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const rows = await query(
      `
      SELECT v.*, c.nombre_negocio, c.propietario_contacto, p.nombre_plan
      FROM ventas v
      INNER JOIN clientes c ON v.cliente_id = c.cliente_id
      LEFT JOIN planes_servicios p ON v.plan_id = p.plan_id
      WHERE v.venta_id = ?
      `,
      [id]
    );
    if (rows.length === 0) {
      throw new HttpError(404, 'Venta no encontrada.');
    }

    const [saleWithDetails] = await attachDetailsToSales(rows);
    res.json({ ok: true, data: saleWithDetails });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const s = buildSalePayload(req.body);

    const ventaId = await withTransaction(async (conn) => {
      const [result] = await conn.query(
        `
        INSERT INTO ventas (
          cliente_id, plan_id, concepto_o_paquete, descripcion_alcance,
          tipo_venta, monto_total, anticipo_pagado, saldo_pendiente,
          metodo_pago, estado_pago, fecha_venta, fecha_entrega_estimada
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          s.cliente_id,
          s.plan_id,
          s.concepto_o_paquete,
          s.descripcion_alcance,
          s.tipo_venta,
          s.monto_total,
          s.anticipo_pagado,
          s.saldo_pendiente,
          s.metodo_pago,
          s.estado_pago,
          s.fecha_venta,
          s.fecha_entrega_estimada,
        ]
      );

      const newId = result.insertId;
      for (const item of s.detalles) {
        await conn.query(
          `
          INSERT INTO detalle_ventas (venta_id, componente, descripcion_componente, cantidad, precio_unitario, subtotal)
          VALUES (?, ?, ?, ?, ?, ?)
          `,
          [newId, item.componente, item.descripcion_componente, item.cantidad, item.precio_unitario, item.subtotal]
        );
      }
      return newId;
    });

    const rows = await query(
      `SELECT v.*, c.nombre_negocio FROM ventas v INNER JOIN clientes c ON v.cliente_id = c.cliente_id WHERE v.venta_id = ?`,
      [ventaId]
    );
    const [created] = await attachDetailsToSales(rows);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT venta_id FROM ventas WHERE venta_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Venta no encontrada.');
    }

    const s = buildSalePayload(req.body);
    await withTransaction(async (conn) => {
      await conn.query(
        `
        UPDATE ventas SET
          cliente_id = ?,
          plan_id = ?,
          concepto_o_paquete = ?,
          descripcion_alcance = ?,
          tipo_venta = ?,
          monto_total = ?,
          anticipo_pagado = ?,
          saldo_pendiente = ?,
          metodo_pago = ?,
          estado_pago = ?,
          fecha_venta = ?,
          fecha_entrega_estimada = ?
        WHERE venta_id = ?
        `,
        [
          s.cliente_id,
          s.plan_id,
          s.concepto_o_paquete,
          s.descripcion_alcance,
          s.tipo_venta,
          s.monto_total,
          s.anticipo_pagado,
          s.saldo_pendiente,
          s.metodo_pago,
          s.estado_pago,
          s.fecha_venta,
          s.fecha_entrega_estimada,
          id,
        ]
      );

      if (Array.isArray(req.body.detalles)) {
        await conn.query('DELETE FROM detalle_ventas WHERE venta_id = ?', [id]);
        for (const item of s.detalles) {
          await conn.query(
            `
            INSERT INTO detalle_ventas (venta_id, componente, descripcion_componente, cantidad, precio_unitario, subtotal)
            VALUES (?, ?, ?, ?, ?, ?)
            `,
            [id, item.componente, item.descripcion_componente, item.cantidad, item.precio_unitario, item.subtotal]
          );
        }
      }
    });

    const rows = await query(
      `SELECT v.*, c.nombre_negocio FROM ventas v INNER JOIN clientes c ON v.cliente_id = c.cliente_id WHERE v.venta_id = ?`,
      [id]
    );
    const [updated] = await attachDetailsToSales(rows);
    res.json({ ok: true, data: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM ventas WHERE venta_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Venta no encontrada.');
    }
    res.json({ ok: true, message: 'Venta eliminada correctamente.' });
  })
);

module.exports = router;
