const express = require('express');
const { query } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [salesMetrics] = await query(`
      SELECT
        COUNT(CASE WHEN estado_pago <> 'Cancelado' THEN 1 END) AS ventas_activas_count,
        COALESCE(SUM(CASE WHEN estado_pago <> 'Cancelado' THEN monto_total ELSE 0 END), 0) AS total_ventas_bruto,
        COALESCE(SUM(CASE WHEN estado_pago <> 'Cancelado' THEN anticipo_pagado ELSE 0 END), 0) AS total_cobrado,
        COALESCE(SUM(CASE WHEN estado_pago <> 'Cancelado' THEN saldo_pendiente ELSE 0 END), 0) AS saldo_pendiente,
        COUNT(CASE WHEN estado_pago IN ('Pendiente', 'Parcial/Anticipo') THEN 1 END) AS ventas_pendientes_count
      FROM ventas
    `);

    const [clientMetrics] = await query(`
      SELECT
        COUNT(*) AS clientes_totales,
        COUNT(CASE WHEN estatus_cliente = 'Activo' THEN 1 END) AS clientes_activos,
        COALESCE(SUM(CASE WHEN estatus_cliente = 'Activo' THEN mensualidad_acordada ELSE 0 END), 0) AS mrr_estimado
      FROM clientes
    `);

    const [providerMetrics] = await query(`
      SELECT
        COUNT(*) AS proveedores_totales,
        COUNT(CASE WHEN estatus = 'Activo' THEN 1 END) AS proveedores_activos
      FROM proveedores
    `);

    const [expenseMetrics] = await query(`
      SELECT
        COALESCE(SUM(CASE WHEN estatus_pago <> 'Cancelado' THEN monto ELSE 0 END), 0) AS total_gastos_proveedores
      FROM compras_proveedores
    `);

    const [employeeMetrics] = await query(`
      SELECT
        COUNT(CASE WHEN estatus = 'Activo' THEN 1 END) AS empleados_activos,
        COALESCE(SUM(CASE WHEN estatus = 'Activo' THEN salario_mensual ELSE 0 END), 0) AS nomina_mensual
      FROM empleados
    `);

    const [catalogMetrics] = await query(`
      SELECT COUNT(CASE WHEN activo = 1 THEN 1 END) AS servicios_activos
      FROM servicios_productos
    `);

    const [marketingMetrics] = await query(`
      SELECT
        COUNT(CASE WHEN estatus = 'Activa' THEN 1 END) AS campanas_activas,
        COALESCE(SUM(leads_generados), 0) AS leads_totales
      FROM campanas_marketing
    `);

    const [financeMetrics] = await query(`
      SELECT
        COALESCE(SUM(CASE WHEN tipo = 'Ingreso' AND estatus = 'Confirmado' THEN monto ELSE 0 END), 0) AS otros_ingresos,
        COALESCE(SUM(CASE WHEN tipo = 'Egreso' AND estatus = 'Confirmado' THEN monto ELSE 0 END), 0) AS otros_egresos
      FROM movimientos_financieros
    `);

    const ventasPorEstado = await query(`
      SELECT
        estado_pago,
        COUNT(*) AS cantidad,
        COALESCE(SUM(monto_total), 0) AS monto_total
      FROM ventas
      GROUP BY estado_pago
      ORDER BY cantidad DESC
    `);

    const proximosVencimientos = await query(`
      SELECT
        c.cliente_id,
        c.nombre_negocio,
        c.propietario_contacto,
        c.mensualidad_acordada,
        c.proximo_vencimiento_pago,
        c.estatus_cliente,
        p.nombre_plan
      FROM clientes c
      LEFT JOIN planes_servicios p ON c.plan_id = p.plan_id
      WHERE c.estatus_cliente = 'Activo' AND c.proximo_vencimiento_pago IS NOT NULL
      ORDER BY c.proximo_vencimiento_pago ASC
      LIMIT 6
    `);

    const ultimasVentas = await query(`
      SELECT
        v.venta_id,
        v.cliente_id,
        c.nombre_negocio,
        v.concepto_o_paquete,
        v.tipo_venta,
        v.monto_total,
        v.anticipo_pagado,
        v.saldo_pendiente,
        v.estado_pago,
        v.fecha_venta
      FROM ventas v
      INNER JOIN clientes c ON v.cliente_id = c.cliente_id
      ORDER BY v.fecha_venta DESC, v.venta_id DESC
      LIMIT 6
    `);

    const jaguaresSales = await query(`
      SELECT
        v.*,
        c.nombre_negocio,
        c.propietario_contacto,
        c.ciudad_estado,
        c.url_sitio_o_tienda
      FROM ventas v
      INNER JOIN clientes c ON v.cliente_id = c.cliente_id
      WHERE c.nombre_negocio LIKE '%Jaguares%'
         OR v.concepto_o_paquete LIKE '%Jaguares%'
      ORDER BY v.monto_total DESC, v.venta_id ASC
      LIMIT 1
    `);

    let ventaDestacadaJaguares = null;
    if (jaguaresSales.length > 0) {
      const sale = jaguaresSales[0];
      const detalles = await query(
        'SELECT * FROM detalle_ventas WHERE venta_id = ? ORDER BY detalle_id ASC',
        [sale.venta_id]
      );
      ventaDestacadaJaguares = { ...sale, detalles };
    }

    const totalCobrado = Number(salesMetrics.total_cobrado || 0);
    const totalGastos = Number(expenseMetrics.total_gastos_proveedores || 0);
    const otrosIngresos = Number(financeMetrics.otros_ingresos || 0);
    const otrosEgresos = Number(financeMetrics.otros_egresos || 0);

    res.json({
      ok: true,
      resumen: {
        ...salesMetrics,
        ...clientMetrics,
        ...providerMetrics,
        ...employeeMetrics,
        ...catalogMetrics,
        ...marketingMetrics,
        total_gastos_proveedores: totalGastos,
        margen_operativo: Math.round((totalCobrado - totalGastos) * 100) / 100,
        flujo_neto_global: Math.round((totalCobrado + otrosIngresos - totalGastos - otrosEgresos) * 100) / 100,
      },
      ventas_por_estado: ventasPorEstado,
      proximos_vencimientos: proximosVencimientos,
      ultimas_ventas: ultimasVentas,
      venta_destacada_jaguares: ventaDestacadaJaguares,
    });
  })
);

module.exports = router;
