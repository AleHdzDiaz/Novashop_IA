const express = require('express');
const { query } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney } = require('../utils/validators');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const rows = await query('SELECT * FROM planes_servicios ORDER BY activo DESC, plan_id ASC');
    res.json({ ok: true, data: rows });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const nombre_plan = requireText(req.body.nombre_plan, 'nombre_plan');
    const tipo_cobro = optionalText(req.body.tipo_cobro, 'Suscripción mensual');
    const precio_base = parseMoney(req.body.precio_base, 'precio_base', { defaultValue: 0 });
    const descripcion = optionalText(req.body.descripcion);
    const activo = req.body.activo === false || req.body.activo === 0 ? 0 : 1;

    const result = await query(
      `INSERT INTO planes_servicios (nombre_plan, tipo_cobro, precio_base, descripcion, activo)
       VALUES (?, ?, ?, ?, ?)`,
      [nombre_plan, tipo_cobro, precio_base, descripcion, activo]
    );

    const [created] = await query('SELECT * FROM planes_servicios WHERE plan_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT plan_id FROM planes_servicios WHERE plan_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Plan no encontrado.');
    }

    const nombre_plan = requireText(req.body.nombre_plan, 'nombre_plan');
    const tipo_cobro = optionalText(req.body.tipo_cobro, 'Suscripción mensual');
    const precio_base = parseMoney(req.body.precio_base, 'precio_base', { defaultValue: 0 });
    const descripcion = optionalText(req.body.descripcion);
    const activo = req.body.activo === false || req.body.activo === 0 ? 0 : 1;

    await query(
      `UPDATE planes_servicios SET nombre_plan = ?, tipo_cobro = ?, precio_base = ?, descripcion = ?, activo = ?
       WHERE plan_id = ?`,
      [nombre_plan, tipo_cobro, precio_base, descripcion, activo, id]
    );

    const [updated] = await query('SELECT * FROM planes_servicios WHERE plan_id = ?', [id]);
    res.json({ ok: true, data: updated });
  })
);

module.exports = router;
