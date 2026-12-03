const express = require('express');
const { query } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney } = require('../utils/validators');

const router = express.Router();

function buildEmpleadoPayload(body) {
  const today = new Date().toISOString().slice(0, 10);
  return {
    nombre_completo: requireText(body.nombre_completo, 'nombre_completo'),
    puesto: requireText(body.puesto, 'puesto'),
    departamento: optionalText(body.departamento, 'Desarrollo/Web'),
    email: optionalText(body.email),
    telefono: optionalText(body.telefono),
    tipo_contrato: optionalText(body.tipo_contrato, 'Tiempo completo'),
    salario_mensual: parseMoney(body.salario_mensual, 'salario_mensual', { defaultValue: 0 }),
    comision_porcentaje: parseMoney(body.comision_porcentaje, 'comision_porcentaje', { defaultValue: 0 }),
    fecha_ingreso: optionalText(body.fecha_ingreso, today),
    estatus: optionalText(body.estatus, 'Activo'),
    habilidades: optionalText(body.habilidades),
    notas: optionalText(body.notas),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, departamento, estatus } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(
        '(e.nombre_completo LIKE ? OR e.puesto LIKE ? OR e.habilidades LIKE ? OR e.email LIKE ?)'
      );
      params.push(term, term, term, term);
    }
    if (departamento && departamento.trim()) {
      conditions.push('e.departamento = ?');
      params.push(departamento.trim());
    }
    if (estatus && estatus.trim()) {
      conditions.push('e.estatus = ?');
      params.push(estatus.trim());
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `
      SELECT
        e.*,
        COALESCE(c_cnt.clientes_asignados, 0) AS clientes_asignados,
        COALESCE(m_cnt.campanas_asignadas, 0) AS campanas_asignadas
      FROM empleados e
      LEFT JOIN (
        SELECT responsable_asignado, COUNT(*) AS clientes_asignados
        FROM clientes
        WHERE responsable_asignado IS NOT NULL AND responsable_asignado <> ''
        GROUP BY responsable_asignado
      ) c_cnt ON e.nombre_completo = c_cnt.responsable_asignado
      LEFT JOIN (
        SELECT responsable_id, COUNT(*) AS campanas_asignadas
        FROM campanas_marketing
        GROUP BY responsable_id
      ) m_cnt ON e.empleado_id = m_cnt.responsable_id
      ${whereSql}
      ORDER BY e.estatus = 'Activo' DESC, e.empleado_id ASC
      `,
      params
    );

    const nominaActiva = rows
      .filter((r) => r.estatus === 'Activo')
      .reduce((acc, r) => acc + Number(r.salario_mensual || 0), 0);

    res.json({
      ok: true,
      data: rows,
      resumen: {
        total_empleados: rows.length,
        empleados_activos: rows.filter((r) => r.estatus === 'Activo').length,
        nomina_mensual_activa: Math.round(nominaActiva * 100) / 100,
      },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const e = buildEmpleadoPayload(req.body);
    const result = await query(
      `
      INSERT INTO empleados (
        nombre_completo, puesto, departamento, email, telefono,
        tipo_contrato, salario_mensual, comision_porcentaje,
        fecha_ingreso, estatus, habilidades, notas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        e.nombre_completo,
        e.puesto,
        e.departamento,
        e.email,
        e.telefono,
        e.tipo_contrato,
        e.salario_mensual,
        e.comision_porcentaje,
        e.fecha_ingreso,
        e.estatus,
        e.habilidades,
        e.notas,
      ]
    );

    const [created] = await query('SELECT * FROM empleados WHERE empleado_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT empleado_id FROM empleados WHERE empleado_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Empleado no encontrado.');
    }

    const e = buildEmpleadoPayload(req.body);
    await query(
      `
      UPDATE empleados SET
        nombre_completo = ?,
        puesto = ?,
        departamento = ?,
        email = ?,
        telefono = ?,
        tipo_contrato = ?,
        salario_mensual = ?,
        comision_porcentaje = ?,
        fecha_ingreso = ?,
        estatus = ?,
        habilidades = ?,
        notas = ?
      WHERE empleado_id = ?
      `,
      [
        e.nombre_completo,
        e.puesto,
        e.departamento,
        e.email,
        e.telefono,
        e.tipo_contrato,
        e.salario_mensual,
        e.comision_porcentaje,
        e.fecha_ingreso,
        e.estatus,
        e.habilidades,
        e.notas,
        id,
      ]
    );

    const [updated] = await query('SELECT * FROM empleados WHERE empleado_id = ?', [id]);
    res.json({ ok: true, data: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM empleados WHERE empleado_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Empleado no encontrado.');
    }
    res.json({ ok: true, message: 'Empleado eliminado correctamente.' });
  })
);

module.exports = router;
