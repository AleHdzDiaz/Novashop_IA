const express = require('express');
const { query } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney } = require('../utils/validators');

const router = express.Router();

function buildProveedorPayload(body) {
  return {
    nombre_empresa: requireText(body.nombre_empresa, 'nombre_empresa'),
    contacto_nombre: optionalText(body.contacto_nombre),
    telefono: optionalText(body.telefono),
    email: optionalText(body.email),
    categoria_servicio: requireText(body.categoria_servicio || 'Hosting/Dominios', 'categoria_servicio'),
    condiciones_pago: optionalText(body.condiciones_pago, 'Mensual'),
    costo_referencia: parseMoney(body.costo_referencia, 'costo_referencia', { defaultValue: 0 }),
    estatus: optionalText(body.estatus, 'Activo'),
    notas: optionalText(body.notas),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, categoria, estatus } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(p.nombre_empresa LIKE ? OR p.contacto_nombre LIKE ? OR p.email LIKE ? OR p.notas LIKE ?)');
      params.push(term, term, term, term);
    }
    if (categoria && categoria.trim()) {
      conditions.push('p.categoria_servicio = ?');
      params.push(categoria.trim());
    }
    if (estatus && estatus.trim()) {
      conditions.push('p.estatus = ?');
      params.push(estatus.trim());
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `
      SELECT
        p.*,
        COALESCE(cp.total_gastado, 0) AS total_gastado
      FROM proveedores p
      LEFT JOIN (
        SELECT proveedor_id, SUM(monto) AS total_gastado
        FROM compras_proveedores
        WHERE estatus_pago <> 'Cancelado'
        GROUP BY proveedor_id
      ) cp ON p.proveedor_id = cp.proveedor_id
      ${whereSql}
      ORDER BY p.estatus = 'Activo' DESC, p.proveedor_id DESC
      `,
      params
    );

    res.json({ ok: true, data: rows });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const rows = await query('SELECT * FROM proveedores WHERE proveedor_id = ?', [id]);
    if (rows.length === 0) {
      throw new HttpError(404, 'Proveedor no encontrado.');
    }

    const compras = await query(
      `
      SELECT cp.*, c.nombre_negocio
      FROM compras_proveedores cp
      LEFT JOIN clientes c ON cp.cliente_id = c.cliente_id
      WHERE cp.proveedor_id = ?
      ORDER BY cp.fecha_gasto DESC, cp.compra_id DESC
      `,
      [id]
    );

    res.json({ ok: true, data: { ...rows[0], compras } });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const p = buildProveedorPayload(req.body);
    const result = await query(
      `
      INSERT INTO proveedores (
        nombre_empresa, contacto_nombre, telefono, email,
        categoria_servicio, condiciones_pago, costo_referencia, estatus, notas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        p.nombre_empresa,
        p.contacto_nombre,
        p.telefono,
        p.email,
        p.categoria_servicio,
        p.condiciones_pago,
        p.costo_referencia,
        p.estatus,
        p.notas,
      ]
    );

    const [created] = await query('SELECT * FROM proveedores WHERE proveedor_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT proveedor_id FROM proveedores WHERE proveedor_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Proveedor no encontrado.');
    }

    const p = buildProveedorPayload(req.body);
    await query(
      `
      UPDATE proveedores SET
        nombre_empresa = ?,
        contacto_nombre = ?,
        telefono = ?,
        email = ?,
        categoria_servicio = ?,
        condiciones_pago = ?,
        costo_referencia = ?,
        estatus = ?,
        notas = ?
      WHERE proveedor_id = ?
      `,
      [
        p.nombre_empresa,
        p.contacto_nombre,
        p.telefono,
        p.email,
        p.categoria_servicio,
        p.condiciones_pago,
        p.costo_referencia,
        p.estatus,
        p.notas,
        id,
      ]
    );

    const [updated] = await query('SELECT * FROM proveedores WHERE proveedor_id = ?', [id]);
    res.json({ ok: true, data: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM proveedores WHERE proveedor_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Proveedor no encontrado.');
    }
    res.json({ ok: true, message: 'Proveedor eliminado correctamente.' });
  })
);

module.exports = router;
