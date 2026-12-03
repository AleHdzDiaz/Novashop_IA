const express = require('express');
const { query } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney, parseOptionalInt } = require('../utils/validators');

const router = express.Router();

function buildCampanaPayload(body) {
  const today = new Date().toISOString().slice(0, 10);
  return {
    nombre_campana: requireText(body.nombre_campana, 'nombre_campana'),
    cliente_id: parseOptionalInt(body.cliente_id),
    proveedor_id: parseOptionalInt(body.proveedor_id),
    responsable_id: parseOptionalInt(body.responsable_id),
    canal: optionalText(body.canal, 'Meta Ads (FB/IG)'),
    objetivo: optionalText(body.objetivo),
    presupuesto_asignado: parseMoney(body.presupuesto_asignado, 'presupuesto_asignado', { defaultValue: 0 }),
    gasto_ejecutado: parseMoney(body.gasto_ejecutado, 'gasto_ejecutado', { defaultValue: 0 }),
    leads_generados: Math.max(Number.parseInt(body.leads_generados || 0, 10) || 0, 0),
    conversiones: Math.max(Number.parseInt(body.conversiones || 0, 10) || 0, 0),
    ingresos_atribuidos: parseMoney(body.ingresos_atribuidos, 'ingresos_atribuidos', { defaultValue: 0 }),
    fecha_inicio: optionalText(body.fecha_inicio, today),
    fecha_fin: optionalText(body.fecha_fin),
    estatus: optionalText(body.estatus, 'Activa'),
    notas: optionalText(body.notas),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, canal, estatus, cliente_id } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(cm.nombre_campana LIKE ? OR cm.objetivo LIKE ? OR c.nombre_negocio LIKE ?)');
      params.push(term, term, term);
    }
    if (canal && canal.trim()) {
      conditions.push('cm.canal = ?');
      params.push(canal.trim());
    }
    if (estatus && estatus.trim()) {
      conditions.push('cm.estatus = ?');
      params.push(estatus.trim());
    }
    if (cliente_id && cliente_id.trim()) {
      conditions.push('cm.cliente_id = ?');
      params.push(parseOptionalInt(cliente_id));
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `
      SELECT
        cm.*,
        c.nombre_negocio AS cliente_nombre,
        p.nombre_empresa AS proveedor_nombre,
        e.nombre_completo AS responsable_nombre
      FROM campanas_marketing cm
      LEFT JOIN clientes c ON cm.cliente_id = c.cliente_id
      LEFT JOIN proveedores p ON cm.proveedor_id = p.proveedor_id
      LEFT JOIN empleados e ON cm.responsable_id = e.empleado_id
      ${whereSql}
      ORDER BY cm.estatus = 'Activa' DESC, cm.fecha_inicio DESC, cm.campana_id DESC
      `,
      params
    );

    const presupuestoTotal = rows.reduce((a, r) => a + Number(r.presupuesto_asignado || 0), 0);
    const gastoTotal = rows.reduce((a, r) => a + Number(r.gasto_ejecutado || 0), 0);
    const leadsTotal = rows.reduce((a, r) => a + Number(r.leads_generados || 0), 0);
    const conversionesTotal = rows.reduce((a, r) => a + Number(r.conversiones || 0), 0);
    const ingresosTotal = rows.reduce((a, r) => a + Number(r.ingresos_atribuidos || 0), 0);

    res.json({
      ok: true,
      data: rows,
      resumen: {
        campanas_activas: rows.filter((r) => r.estatus === 'Activa').length,
        presupuesto_total: Math.round(presupuestoTotal * 100) / 100,
        gasto_total: Math.round(gastoTotal * 100) / 100,
        leads_total: leadsTotal,
        conversiones_total: conversionesTotal,
        ingresos_atribuidos: Math.round(ingresosTotal * 100) / 100,
        cpl_promedio: leadsTotal > 0 ? Math.round((gastoTotal / leadsTotal) * 100) / 100 : 0,
        roas_estimado: gastoTotal > 0 ? Math.round((ingresosTotal / gastoTotal) * 100) / 100 : 0,
      },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const m = buildCampanaPayload(req.body);
    const result = await query(
      `
      INSERT INTO campanas_marketing (
        nombre_campana, cliente_id, proveedor_id, responsable_id, canal,
        objetivo, presupuesto_asignado, gasto_ejecutado, leads_generados,
        conversiones, ingresos_atribuidos, fecha_inicio, fecha_fin, estatus, notas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        m.nombre_campana,
        m.cliente_id,
        m.proveedor_id,
        m.responsable_id,
        m.canal,
        m.objetivo,
        m.presupuesto_asignado,
        m.gasto_ejecutado,
        m.leads_generados,
        m.conversiones,
        m.ingresos_atribuidos,
        m.fecha_inicio,
        m.fecha_fin,
        m.estatus,
        m.notas,
      ]
    );

    const [created] = await query('SELECT * FROM campanas_marketing WHERE campana_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT campana_id FROM campanas_marketing WHERE campana_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Campaña de marketing no encontrada.');
    }

    const m = buildCampanaPayload(req.body);
    await query(
      `
      UPDATE campanas_marketing SET
        nombre_campana = ?,
        cliente_id = ?,
        proveedor_id = ?,
        responsable_id = ?,
        canal = ?,
        objetivo = ?,
        presupuesto_asignado = ?,
        gasto_ejecutado = ?,
        leads_generados = ?,
        conversiones = ?,
        ingresos_atribuidos = ?,
        fecha_inicio = ?,
        fecha_fin = ?,
        estatus = ?,
        notas = ?
      WHERE campana_id = ?
      `,
      [
        m.nombre_campana,
        m.cliente_id,
        m.proveedor_id,
        m.responsable_id,
        m.canal,
        m.objetivo,
        m.presupuesto_asignado,
        m.gasto_ejecutado,
        m.leads_generados,
        m.conversiones,
        m.ingresos_atribuidos,
        m.fecha_inicio,
        m.fecha_fin,
        m.estatus,
        m.notas,
        id,
      ]
    );

    const [updated] = await query('SELECT * FROM campanas_marketing WHERE campana_id = ?', [id]);
    res.json({ ok: true, data: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM campanas_marketing WHERE campana_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Campaña de marketing no encontrada.');
    }
    res.json({ ok: true, message: 'Campaña eliminada correctamente.' });
  })
);

module.exports = router;
