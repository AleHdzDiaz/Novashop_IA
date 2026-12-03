const express = require('express');
const { query } = require('../config/db');
const { HttpError, asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText, parseMoney } = require('../utils/validators');

const router = express.Router();

function buildServicioPayload(body) {
  const stockRaw = body.stock_disponible;
  const stock =
    stockRaw === undefined || stockRaw === null || String(stockRaw).trim() === ''
      ? null
      : Math.max(Number.parseInt(stockRaw, 10) || 0, 0);

  return {
    codigo_sku: optionalText(body.codigo_sku),
    nombre: requireText(body.nombre, 'nombre'),
    tipo: optionalText(body.tipo, 'Servicio'),
    categoria: requireText(body.categoria || 'Desarrollo Web', 'categoria'),
    modalidad_cobro: optionalText(body.modalidad_cobro, 'Pago único'),
    precio_venta: parseMoney(body.precio_venta, 'precio_venta', { required: true }),
    costo_interno: parseMoney(body.costo_interno, 'costo_interno', { defaultValue: 0 }),
    tiempo_entrega_dias: Math.max(Number.parseInt(body.tiempo_entrega_dias || 7, 10) || 1, 0),
    stock_disponible: stock,
    activo: body.activo === false || body.activo === 0 || body.activo === '0' ? 0 : 1,
    descripcion: optionalText(body.descripcion),
  };
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { search, tipo, categoria, activo } = req.query;
    const conditions = [];
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      conditions.push('(nombre LIKE ? OR codigo_sku LIKE ? OR categoria LIKE ? OR descripcion LIKE ?)');
      params.push(term, term, term, term);
    }
    if (tipo && tipo.trim()) {
      conditions.push('tipo = ?');
      params.push(tipo.trim());
    }
    if (categoria && categoria.trim()) {
      conditions.push('categoria = ?');
      params.push(categoria.trim());
    }
    if (activo !== undefined && activo !== '') {
      conditions.push('activo = ?');
      params.push(Number(activo) ? 1 : 0);
    }

    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await query(
      `
      SELECT
        *,
        ROUND(precio_venta - costo_interno, 2) AS margen_estimado
      FROM servicios_productos
      ${whereSql}
      ORDER BY activo DESC, tipo ASC, item_id ASC
      `,
      params
    );

    res.json({ ok: true, data: rows });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const s = buildServicioPayload(req.body);
    const result = await query(
      `
      INSERT INTO servicios_productos (
        codigo_sku, nombre, tipo, categoria, modalidad_cobro,
        precio_venta, costo_interno, tiempo_entrega_dias, stock_disponible, activo, descripcion
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        s.codigo_sku,
        s.nombre,
        s.tipo,
        s.categoria,
        s.modalidad_cobro,
        s.precio_venta,
        s.costo_interno,
        s.tiempo_entrega_dias,
        s.stock_disponible,
        s.activo,
        s.descripcion,
      ]
    );

    const [created] = await query('SELECT * FROM servicios_productos WHERE item_id = ?', [result.insertId]);
    res.status(201).json({ ok: true, data: created });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const existing = await query('SELECT item_id FROM servicios_productos WHERE item_id = ?', [id]);
    if (existing.length === 0) {
      throw new HttpError(404, 'Servicio o producto no encontrado.');
    }

    const s = buildServicioPayload(req.body);
    await query(
      `
      UPDATE servicios_productos SET
        codigo_sku = ?,
        nombre = ?,
        tipo = ?,
        categoria = ?,
        modalidad_cobro = ?,
        precio_venta = ?,
        costo_interno = ?,
        tiempo_entrega_dias = ?,
        stock_disponible = ?,
        activo = ?,
        descripcion = ?
      WHERE item_id = ?
      `,
      [
        s.codigo_sku,
        s.nombre,
        s.tipo,
        s.categoria,
        s.modalidad_cobro,
        s.precio_venta,
        s.costo_interno,
        s.tiempo_entrega_dias,
        s.stock_disponible,
        s.activo,
        s.descripcion,
        id,
      ]
    );

    const [updated] = await query('SELECT * FROM servicios_productos WHERE item_id = ?', [id]);
    res.json({ ok: true, data: updated });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = Number.parseInt(req.params.id, 10);
    const result = await query('DELETE FROM servicios_productos WHERE item_id = ?', [id]);
    if (result.affectedRows === 0) {
      throw new HttpError(404, 'Servicio o producto no encontrado.');
    }
    res.json({ ok: true, message: 'Elemento eliminado del catálogo.' });
  })
);

module.exports = router;
