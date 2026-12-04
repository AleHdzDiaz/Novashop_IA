const express = require('express');
const { query } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireText, optionalText } = require('../utils/validators');

const router = express.Router();

const TARIFARIO_PYMES = [
  {
    servicio: 'Digitalización de negocios',
    formato_cobro: 'Proyecto único',
    rango_basico_mxn: '$3,500 – $7,000 MXN',
    rango_basico_usd: '~$200 – $400 USD',
    rango_profesional_mxn: '$8,000 – $18,000 MXN',
    rango_profesional_usd: '~$450 – $1,000 USD',
    incluye:
      'Perfil de Google Business, catálogo/WhatsApp Business, pasarela de pago (Mercado Pago/Clip) y orden de menús o inventario en hojas de cálculo/Notion.',
  },
  {
    servicio: 'Venta de páginas web',
    formato_cobro: 'Proyecto único',
    rango_basico_mxn: '$4,500 – $9,000 MXN',
    rango_basico_usd: '~$250 – $500 USD',
    rango_profesional_mxn: '$10,000 – $22,000 MXN',
    rango_profesional_usd: '~$550 – $1,200 USD',
    incluye:
      'Sitio informativo (one-page o 4–5 secciones) en WordPress, o tienda online con pasarela y envíos configurados en Shopify/Tiendanube.',
  },
  {
    servicio: 'Mantenimiento web',
    formato_cobro: 'Mensualidad / Póliza',
    rango_basico_mxn: '$800 – $1,500 MXN/mes',
    rango_basico_usd: '~$45 – $85 USD/mes',
    rango_profesional_mxn: '$1,800 – $3,500 MXN/mes',
    rango_profesional_usd: '~$100 – $200 USD/mes',
    incluye:
      'Respaldos en la nube, renovación de certificados SSL, actualización de plugins/CMS, monitoreo de caídas y corrección de enlaces rotos.',
  },
  {
    servicio: 'Ayuda con administración',
    formato_cobro: 'Mensualidad / Retenedor',
    rango_basico_mxn: '$2,000 – $4,500 MXN/mes',
    rango_basico_usd: '~$110 – $250 USD/mes',
    rango_profesional_mxn: '$5,000 – $10,000 MXN/mes',
    rango_profesional_usd: '~$280 – $550 USD/mes',
    incluye:
      'Control básico de entradas/salidas en software/Excel, sincronización de existencias físicas vs. digitales y emisión/descarga de facturas CFDI.',
  },
  {
    servicio: 'Soporte y actualización',
    formato_cobro: 'Mensual o por paquete de horas',
    rango_basico_mxn: '$1,000 – $2,200 MXN/mes',
    rango_basico_usd: '~$55 – $120 USD/mes',
    rango_profesional_mxn: '$350 – $600 MXN/hora',
    rango_profesional_usd: '~$20 – $35 USD/hora',
    incluye:
      'Subida masiva de nuevos productos, edición de fotos/precios, banners promocionales y soporte técnico por WhatsApp en horario laboral.',
  },
];

const ESQUEMAS_RECOMENDADOS = [
  {
    titulo: 'Paquete de arranque (Venta + Digitalización)',
    modalidad: 'Cobro único',
    rango_precio: '$7,000 a $12,000 MXN',
    descripcion:
      'Resuelve la presencia completa de tu negocio desde cero: sitio web funcional, WhatsApp Business configurado y cobros en línea habilitados.',
    destacados: [
      'Sitio web responsivo profesional',
      'Catálogo inicial y WhatsApp Business',
      'Pasarela de cobros (Mercado Pago / Clip)',
    ],
  },
  {
    titulo: 'Plan recurrente unificado (Soporte + Mantenimiento + Catálogo)',
    modalidad: 'Póliza mensual',
    rango_precio: '$1,500 a $2,500 MXN/mes',
    descripcion:
      'Cubre la parte técnica invisible (respaldos y seguridad) más un número fijo de cambios mensuales (hasta 15–20 actualizaciones de productos o precios al mes).',
    destacados: [
      'Respaldos en la nube y certificado SSL',
      'Hasta 15–20 cambios de catálogo/precios al mes',
      'Soporte técnico directo por WhatsApp',
    ],
  },
];

const CONTACTO_PUBLICO = {
  empresa: 'NovaShop IA',
  eslogan: 'Digitalización Comercial & Inteligencia Artificial para PyMEs',
  telefono_whatsapp: '+52 222 310 4451',
  email: 'contacto@novashop-ia.mx',
  ubicacion: 'Puebla y Huejotzingo, Puebla · Atención remota en todo México',
  horario: 'Lunes a Viernes de 9:00 a 19:00 hrs · Sábados de 9:00 a 14:00 hrs',
};

router.get(
  '/catalogo',
  asyncHandler(async (_req, res) => {
    const productosServicios = await query(`
      SELECT
        item_id,
        codigo_sku,
        nombre,
        tipo,
        categoria,
        modalidad_cobro,
        precio_venta,
        tiempo_entrega_dias,
        stock_disponible,
        descripcion
      FROM servicios_productos
      WHERE activo = 1
      ORDER BY tipo ASC, item_id ASC
    `);

    const planes = await query(`
      SELECT
        plan_id,
        nombre_plan,
        tipo_cobro,
        precio_base,
        descripcion
      FROM planes_servicios
      WHERE activo = 1
      ORDER BY plan_id ASC
    `);

    res.json({
      ok: true,
      productos_servicios: productosServicios,
      planes,
      tarifario_pymes: TARIFARIO_PYMES,
      esquemas_recomendados: ESQUEMAS_RECOMENDADOS,
      contacto: CONTACTO_PUBLICO,
    });
  })
);

router.post(
  '/solicitudes',
  asyncHandler(async (req, res) => {
    const nombre_negocio = requireText(req.body.nombre_negocio, 'nombre_negocio');
    const propietario_contacto = requireText(req.body.propietario_contacto, 'propietario_contacto');
    const telefono = optionalText(req.body.telefono);
    const email = optionalText(req.body.email);
    const giro_comercial = optionalText(req.body.giro_comercial, 'Comercio local');
    const servicio_interes = optionalText(req.body.servicio_interes, 'Cotización general');
    const notas = optionalText(req.body.notas, '');

    if (!telefono && !email) {
      return res.status(400).json({
        ok: false,
        error: 'Proporciona al menos un teléfono/WhatsApp o correo electrónico para poder contactarte.',
      });
    }

    const today = new Date().toISOString().slice(0, 10);
    const observaciones = `[Solicitud Web Pública] Interés: ${servicio_interes}${notas ? ' | Mensaje: ' + notas : ''}`;

    const result = await query(
      `
      INSERT INTO clientes (
        nombre_negocio, propietario_contacto, giro_comercial, telefono, email,
        modalidad_servicio, mensualidad_acordada, estatus_cliente, fecha_alta,
        estado_proyecto, observaciones_generales
      ) VALUES (?, ?, ?, ?, ?, 'Híbrido', 0.00, 'Prospecto', ?, 'En levantamiento', ?)
      `,
      [nombre_negocio, propietario_contacto, giro_comercial, telefono, email, today, observaciones]
    );

    res.status(201).json({
      ok: true,
      folio: result.insertId,
      message: '¡Gracias! Recibimos tu solicitud. Nuestro equipo de NovaShop IA te contactará muy pronto.',
    });
  })
);

module.exports = router;
