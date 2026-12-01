const express = require('express');
const { query, withTransaction } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney, parseOptionalInt } = require('../utils/validators');

const router = express.Router();

function buildClientePayload(body) {
  const today = new Date().toISOString().slice(0, 10);
  return {
    nombre_negocio: requireText(body.nombre_negocio, 'nombre_negocio'),
    propietario_contacto: requireText(body.propietario_contacto, 'propietario_contacto'),
    giro_comercial: optionalText(body.giro_comercial, 'Comercio local'),
    telefono: optionalText(body.telefono),
    email: optionalText(body.email),
    ciudad_estado: optionalText(body.ciudad_estado),
    direccion: optionalText(body.direccion),
    plan_id: parseOptionalInt(body.plan_id),
    modalidad_servicio: optionalText(body.modalidad_servicio, 'Suscripción mensual'),
    mensualidad_acordada: parseMoney(body.mensualidad_acordada, 'mensualidad_acordada', { defaultValue: 0 }),
    estatus_cliente: optionalText(body.estatus_cliente, 'Activo'),
    fecha_alta: optionalText(body.fecha_alta, today),
    proximo_vencimiento_pago: optionalText(body.proximo_vencimiento_pago),
    url_sitio_o_tienda: optionalText(body.url_sitio_o_tienda),
    estado_proyecto: optionalText(body.estado_proyecto, 'En levantamiento'),
    responsable_asignado: optionalText(body.responsable_asignado),
    observaciones_generales: optionalText(body.observaciones_generales),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, estatus, estado_proyecto, plan_id } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push(
        '(c.nombre_negocio LIKE ? OR c.propietario_contacto LIKE ? OR c.giro_comercial LIKE ? OR c.ciudad_estado LIKE ? OR c.email LIKE ?)'
      );
      params.push(term, term, term, term, term);
    }
    if (estatus && estatus.trim()) {
      conditions.push('c.estatus_cliente = ?');
      params.push(estatus.trim());
    }
    if (estado_proyecto && estado_proyecto.trim()) {
      conditions.push('c.estado_proyecto = ?');
      params.push(estado_proyecto.trim());
    }
    if (plan_id && plan_id.trim()) {
      conditions.push('c.plan_id = ?');
      params.push(parseOptionalInt(plan_id));
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `
      SELECT
        c.*,
        p.nombre_plan,
        p.tipo_cobro AS plan_tipo_cobro,
        p.precio_base AS plan_precio_base,
        COALESCE(vs.total_ventas_count, 0) AS total_ventas_count,
        COALESCE(vs.total_facturado, 0) AS total_facturado,
        COALESCE(vs.total_pagado, 0) AS total_pagado,
        COALESCE(vs.saldo_pendiente, 0) AS saldo_pendiente
      FROM clientes c
      LEFT JOIN planes_servicios p ON c.plan_id = p.plan_id
      LEFT JOIN (
        SELECT
          cliente_id,
          COUNT(*) AS total_ventas_count,
          SUM(monto_total) AS total_facturado,
          SUM(anticipo_pagado) AS total_pagado,
          SUM(saldo_pendiente) AS saldo_pendiente
        FROM ventas
        WHERE estado_pago <> 'Cancelado'
        GROUP BY cliente_id
      ) vs ON c.cliente_id = vs.cliente_id
      ${whereSql}
      ORDER BY c.estatus_cliente = 'Activo' DESC, c.cliente_id ASC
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
    const clientes = await query(
      `
      SELECT
        c.*,
        p.nombre_plan,
        p.tipo_cobro AS plan_tipo_cobro,
        p.precio_base AS plan_precio_base,
        p.descripcion AS plan_descripcion
      FROM clientes c
      LEFT JOIN planes_servicios p ON c.plan_id = p.plan_id
      WHERE c.cliente_id = ?
      `,
      [id]
    );

    if (clientes.length === 0) {
      throw new HttpError(404, 'Cliente no encontrado.');
    }

    const proyectos = await query(
      'SELECT * FROM tiendas_proyectos WHERE cliente_id = ? ORDER BY proyecto_id ASC',
      [id]
    );

    const ventas = await query(
      `
      SELECT v.*, p.nombre_plan
      FROM ventas v
      LEFT JOIN planes_servicios p ON v.plan_id = p.plan_id
      WHERE v.cliente_id = ?
      ORDER BY v.fecha_venta DESC, v.venta_id DESC
      `,
      [id]
    );

    const ventaIds = ventas.map((v) => v.venta_id);
    const detallesPorVenta = new Map();
    if (ventaIds.length > 0) {
      const placeholders = ventaIds.map(() => '?').join(',');
      const detalles = await query(
        `SELECT * FROM detalle_ventas WHERE venta_id IN (${placeholders}) ORDER BY detalle_id ASC`,
        ventaIds
      );
      for (const item of detalles) {
        if (!detallesPorVenta.has(item.venta_id)) {
          detallesPorVenta.set(item.venta_id, []);
        }
        detallesPorVenta.get(item.venta_id).push(item);
      }
    }

    const ventasConDetalle = ventas.map((v) => ({
      ...v,
      detalles: detallesPorVenta.get(v.venta_id) || [],
    }));

    const gastos = await query(
      `
      SELECT cp.*, pr.nombre_empresa AS proveedor_nombre
      FROM compras_proveedores cp
      INNER JOIN proveedores pr ON cp.proveedor_id = pr.proveedor_id
      WHERE cp.cliente_id = ?
      ORDER BY cp.fecha_gasto DESC
      `,
      [id]
    );

    const ventasActivas = ventas.filter((v) => v.estado_pago !== 'Cancelado');
    const totalFacturado = ventasActivas.reduce((acc, v) => acc + Number(v.monto_total || 0), 0);
    const totalPagado = ventasActivas.reduce((acc, v) => acc + Number(v.anticipo_pagado || 0), 0);
    const saldoPendiente = ventasActivas.reduce((acc, v) => acc + Number(v.saldo_pendiente || 0), 0);
    const totalGastos = gastos
      .filter((g) => g.estatus_pago !== 'Cancelado')
      .reduce((acc, g) => acc + Number(g.monto || 0), 0);

    res.json({
      ok: true,
      data: {
        cliente: clientes[0],
        proyectos,
        ventas: ventasConDetalle,
        gastos_asociados: gastos,
        resumen_financiero: {
          total_ventas: ventasActivas.length,
          total_facturado: Math.round(totalFacturado * 100) / 100,
          total_pagado: Math.round(totalPagado * 100) / 100,
          saldo_pendiente: Math.round(saldoPendiente * 100) / 100,
          total_gastos_asociados: Math.round(totalGastos * 100) / 100,
          estatus_pago_global:
            ventasActivas.length === 0
              ? 'Sin ventas'
              : saldoPendiente > 0
                ? 'Con saldo pendiente'
                : 'Al corriente',
        },
      },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const c = buildClientePayload(req.body);

    const createdId = await withTransaction(async (conn) => {
      const [result] = await conn.query(
        `
        INSERT INTO clientes (
          nombre_negocio, propietario_contacto, giro_comercial, telefono, email,
          ciudad_estado, direccion, plan_id, modalidad_servicio, mensualidad_acordada,
          estatus_cliente, fecha_alta, proximo_vencimiento_pago, url_sitio_o_tienda,
          estado_proyecto, responsable_asignado, observaciones_generales
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          c.nombre_negocio,
          c.propietario_contacto,
          c.giro_comercial,
          c.telefono,
          c.email,
          c.ciudad_estado,
          c.direccion,
          c.plan_id,
          c.modalidad_servicio,
          c.mensualidad_acordada,
          c.estatus_cliente,
          c.fecha_alta,
          c.proximo_vencimiento_pago,
          c.url_sitio_o_tienda,
          c.estado_proyecto,
          c.responsable_asignado,
          c.observaciones_generales,
        ]
      );

      const clienteId = result.insertId;
      if (c.url_sitio_o_tienda || req.body.nombre_proyecto) {
        await conn.query(
          `
          INSERT INTO tiendas_proyectos (
            cliente_id, nombre_proyecto, tipo_solucion, url_produccion,
            catalogo_ia_activo, estado_proyecto, responsable_asignado, fecha_inicio
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            clienteId,
            optionalText(req.body.nombre_proyecto, `Proyecto Digital - ${c.nombre_negocio}`),
            optionalText(req.body.tipo_solucion, 'Tienda E-commerce'),
            c.url_sitio_o_tienda,
            req.body.catalogo_ia_activo ? 1 : 0,
            c.estado_proyecto,
            c.responsable_asignado,
            c.fecha_alta,
          ]
        );
      }
      return clienteId;
    });

    const [created] = await query('SELECT * FROM clientes WHERE cliente_id = ?', [createdId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT cliente_id FROM clientes WHERE cliente_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Cliente no encontrado.');
    }

    const c = buildClientePayload(req.body);
    await query(
      `
      UPDATE clientes SET
        nombre_negocio = ?,
        propietario_contacto = ?,
        giro_comercial = ?,
        telefono = ?,
        email = ?,
        ciudad_estado = ?,
        direccion = ?,
        plan_id = ?,
        modalidad_servicio = ?,
        mensualidad_acordada = ?,
        estatus_cliente = ?,
        fecha_alta = ?,
        proximo_vencimiento_pago = ?,
        url_sitio_o_tienda = ?,
        estado_proyecto = ?,
        responsable_asignado = ?,
        observaciones_generales = ?
      WHERE cliente_id = ?
      `,
      [
        c.nombre_negocio,
        c.propietario_contacto,
        c.giro_comercial,
        c.telefono,
        c.email,
        c.ciudad_estado,
        c.direccion,
        c.plan_id,
        c.modalidad_servicio,
        c.mensualidad_acordada,
        c.estatus_cliente,
        c.fecha_alta,
        c.proximo_vencimiento_pago,
        c.url_sitio_o_tienda,
        c.estado_proyecto,
        c.responsable_asignado,
        c.observaciones_generales,
        id,
      ]
    );

    const [updated] = await query('SELECT * FROM clientes WHERE cliente_id = ?', [id]);
    res.json({ ok: true, data: updated });
  })
);

router.post(
  '/:id/proyectos',
  asyncHandler(async (req, res) => {
    const clienteId = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT cliente_id FROM clientes WHERE cliente_id = ?', [clienteId]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Cliente no encontrado.');
    }

    const nombre_proyecto = requireText(req.body.nombre_proyecto, 'nombre_proyecto');
    const tipo_solucion = optionalText(req.body.tipo_solucion, 'Tienda E-commerce');
    const url_produccion = optionalText(req.body.url_produccion);
    const catalogo_ia_activo = req.body.catalogo_ia_activo ? 1 : 0;
    const estado_proyecto = optionalText(req.body.estado_proyecto, 'En levantamiento');
    const responsable_asignado = optionalText(req.body.responsable_asignado);
    const fecha_inicio = optionalText(req.body.fecha_inicio, new Date().toISOString().slice(0, 10));
    const fecha_publicacion = optionalText(req.body.fecha_publicacion);
    const notas_tecnicas = optionalText(req.body.notas_tecnicas);

    const result = await query(
      `
      INSERT INTO tiendas_proyectos (
        cliente_id, nombre_proyecto, tipo_solucion, url_produccion,
        catalogo_ia_activo, estado_proyecto, responsable_asignado,
        fecha_inicio, fecha_publicacion, notas_tecnicas
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        clienteId,
        nombre_proyecto,
        tipo_solucion,
        url_produccion,
        catalogo_ia_activo,
        estado_proyecto,
        responsable_asignado,
        fecha_inicio,
        fecha_publicacion,
        notas_tecnicas,
      ]
    );

    const [created] = await query('SELECT * FROM tiendas_proyectos WHERE proyecto_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM clientes WHERE cliente_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Cliente no encontrado.');
    }
    res.json({ ok: true, message: 'Cliente eliminado correctamente.' });
  })
);

module.exports = router;
