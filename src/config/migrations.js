/**
 * Migraciones idempotentes para bases de datos ya inicializadas en la nube
 * (crea las tablas nuevas sin borrar ni alterar los datos existentes).
 */

const MODULE_DEFINITIONS = [
  {
    table: 'empleados',
    ddl: `
      CREATE TABLE IF NOT EXISTS empleados (
        empleado_id INT AUTO_INCREMENT PRIMARY KEY,
        nombre_completo VARCHAR(140) NOT NULL,
        puesto VARCHAR(100) NOT NULL,
        departamento ENUM('Desarrollo/Web', 'IA & Datos', 'Marketing', 'Diseño', 'Ventas/Soporte', 'Administración') NOT NULL DEFAULT 'Desarrollo/Web',
        email VARCHAR(150),
        telefono VARCHAR(30),
        tipo_contrato ENUM('Tiempo completo', 'Medio tiempo', 'Por proyecto / Freelance') NOT NULL DEFAULT 'Tiempo completo',
        salario_mensual DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        comision_porcentaje DECIMAL(5,2) NOT NULL DEFAULT 0.00,
        fecha_ingreso DATE NOT NULL,
        estatus ENUM('Activo', 'Vacaciones/Permiso', 'Inactivo') NOT NULL DEFAULT 'Activo',
        habilidades VARCHAR(255),
        notas TEXT,
        fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_empleados_departamento (departamento),
        INDEX idx_empleados_estatus (estatus)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `,
    seed: `
      INSERT INTO empleados (
        empleado_id, nombre_completo, puesto, departamento, email, telefono,
        tipo_contrato, salario_mensual, comision_porcentaje, fecha_ingreso, estatus, habilidades, notas
      ) VALUES
      (1, 'Alex Hernández', 'Arquitecto Cloud & Full-Stack Lead', 'Desarrollo/Web', 'alex@novashop-ia.mx', '222-310-4451', 'Tiempo completo', 14500.00, 5.00, '2026-01-10', 'Activo', 'Node.js, MySQL Cloud, Arquitectura SaaS, Tiendas Web', 'Responsable técnico de Club Jaguares Huejotzingo y Ferretería El Yunque.'),
      (2, 'Sofía Navarro', 'Especialista en Catálogos IA & E-Commerce', 'IA & Datos', 'sofia@novashop-ia.mx', '222-489-1208', 'Tiempo completo', 11800.00, 7.50, '2026-01-20', 'Activo', 'Prompt Engineering, SEO, Shopify/WooCommerce, Mercado Pago', 'Lidera implementación de Boutique Esencia Poblana.'),
      (3, 'Mateo Domínguez', 'Trafficker & Growth Marketing', 'Marketing', 'mateo@novashop-ia.mx', '227-145-9023', 'Medio tiempo', 7200.00, 10.00, '2026-02-05', 'Activo', 'Meta Ads, Google Ads, Embudos WhatsApp, Analytics', 'Opera campañas locales en Puebla y Huejotzingo.'),
      (4, 'Camila Reyes', 'Diseñadora UI/UX & Branding', 'Diseño', 'camila@novashop-ia.mx', '222-671-3304', 'Por proyecto / Freelance', 6500.00, 4.00, '2026-03-12', 'Activo', 'Figma, Identidad Visual, Creativos para Pauta', 'Apoyo visual en landing pages y artes publicitarios.')
    `,
  },
  {
    table: 'servicios_productos',
    ddl: `
      CREATE TABLE IF NOT EXISTS servicios_productos (
        item_id INT AUTO_INCREMENT PRIMARY KEY,
        codigo_sku VARCHAR(40),
        nombre VARCHAR(160) NOT NULL,
        tipo ENUM('Servicio', 'Producto', 'Paquete') NOT NULL DEFAULT 'Servicio',
        categoria VARCHAR(80) NOT NULL,
        modalidad_cobro ENUM('Pago único', 'Mensual', 'Anual', 'Por unidad') NOT NULL DEFAULT 'Pago único',
        precio_venta DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        costo_interno DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        tiempo_entrega_dias INT NOT NULL DEFAULT 7,
        stock_disponible INT NULL,
        activo TINYINT(1) NOT NULL DEFAULT 1,
        descripcion TEXT,
        fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_servicios_tipo (tipo),
        INDEX idx_servicios_categoria (categoria),
        INDEX idx_servicios_activo (activo)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `,
    seed: `
      INSERT INTO servicios_productos (
        item_id, codigo_sku, nombre, tipo, categoria, modalidad_cobro,
        precio_venta, costo_interno, tiempo_entrega_dias, stock_disponible, activo, descripcion
      ) VALUES
      (1, 'SRV-WEB-01', 'Página Web Corporativa / Deportiva Responsiva', 'Servicio', 'Desarrollo Web', 'Pago único', 6500.00, 1800.00, 10, NULL, 1, 'Diseño responsivo, SSL, formulario de contacto/registro y optimización móvil.'),
      (2, 'SRV-DB-01', 'Base de Datos Relacional MySQL en la Nube + API', 'Servicio', 'Bases de Datos', 'Pago único', 5500.00, 1400.00, 7, NULL, 1, 'Modelado relacional, despliegue en la nube, respaldos y panel administrativo.'),
      (3, 'SRV-IA-01', 'Digitalización de Catálogo con IA (hasta 250 SKUs)', 'Servicio', 'Inteligencia Artificial', 'Pago único', 3800.00, 650.00, 5, NULL, 1, 'Limpieza de inventario, descripciones persuasivas y etiquetas SEO generadas con IA.'),
      (4, 'SRV-MKT-01', 'Campaña de Publicidad Digital Local (Meta + Google)', 'Servicio', 'Marketing Digital', 'Mensual', 4500.00, 2100.00, 3, NULL, 1, 'Configuración de pauta segmentada, creativos publicitarios y reporte de leads.'),
      (5, 'PRD-DOM-01', 'Dominio .mx / .com + Hosting Cloud Anual', 'Producto', 'Infraestructura', 'Anual', 1950.00, 890.00, 1, 25, 1, 'Registro anual de dominio, certificado SSL y hospedaje administrado.'),
      (6, 'PRD-QR-01', 'Kit Mostrador Digital QR + NFC para Comercios', 'Producto', 'E-Commerce', 'Por unidad', 650.00, 210.00, 4, 40, 1, 'Exhibidor acrílico personalizado con QR y chip NFC directo al catálogo web.')
    `,
  },
  {
    table: 'movimientos_financieros',
    ddl: `
      CREATE TABLE IF NOT EXISTS movimientos_financieros (
        movimiento_id INT AUTO_INCREMENT PRIMARY KEY,
        tipo ENUM('Ingreso', 'Egreso') NOT NULL,
        categoria VARCHAR(80) NOT NULL,
        concepto VARCHAR(200) NOT NULL,
        monto DECIMAL(10,2) NOT NULL,
        fecha_movimiento DATE NOT NULL,
        metodo_pago ENUM('Transferencia', 'Efectivo', 'Tarjeta', 'Mercado Pago/Stripe') NOT NULL DEFAULT 'Transferencia',
        estatus ENUM('Confirmado', 'Pendiente', 'Cancelado') NOT NULL DEFAULT 'Confirmado',
        cliente_id INT NULL,
        proveedor_id INT NULL,
        empleado_id INT NULL,
        referencia VARCHAR(100),
        notas TEXT,
        fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_finanzas_cliente
          FOREIGN KEY (cliente_id) REFERENCES clientes(cliente_id)
          ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_finanzas_proveedor
          FOREIGN KEY (proveedor_id) REFERENCES proveedores(proveedor_id)
          ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_finanzas_empleado
          FOREIGN KEY (empleado_id) REFERENCES empleados(empleado_id)
          ON DELETE SET NULL ON UPDATE CASCADE,
        INDEX idx_finanzas_tipo (tipo),
        INDEX idx_finanzas_fecha (fecha_movimiento),
        INDEX idx_finanzas_estatus (estatus)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `,
    seed: `
      INSERT INTO movimientos_financieros (
        movimiento_id, tipo, categoria, concepto, monto, fecha_movimiento,
        metodo_pago, estatus, cliente_id, proveedor_id, empleado_id, referencia, notas
      ) VALUES
      (1, 'Ingreso', 'Reserva / Fondo Inicial', 'Aportación de capital operativo Q4 NovaShop IA', 12000.00, '2026-11-01', 'Transferencia', 'Confirmado', NULL, NULL, 1, 'CAP-2026-11', 'Fondo de liquidez para pauta y servidores'),
      (2, 'Egreso', 'Nómina', 'Pago quincenal equipo técnico (1ra quincena Nov)', 16750.00, '2026-11-15', 'Transferencia', 'Confirmado', NULL, NULL, 1, 'NOM-2026-11A', 'Nómina operativa de desarrollo e IA'),
      (3, 'Egreso', 'Operación/Oficina', 'Suscripción suite colaborativa y herramientas diseño', 890.00, '2026-11-18', 'Tarjeta', 'Confirmado', NULL, NULL, NULL, 'OPS-9921', 'Herramientas cloud de productividad'),
      (4, 'Ingreso', 'Asesoría Express', 'Consultoría de arquitectura de catálogo IA - Comercio Puebla', 2200.00, '2026-11-22', 'Mercado Pago/Stripe', 'Confirmado', NULL, NULL, 2, 'MP-88412', 'Sesión de diagnóstico y mapa de digitalización')
    `,
  },
  {
    table: 'campanas_marketing',
    ddl: `
      CREATE TABLE IF NOT EXISTS campanas_marketing (
        campana_id INT AUTO_INCREMENT PRIMARY KEY,
        nombre_campana VARCHAR(160) NOT NULL,
        cliente_id INT NULL,
        proveedor_id INT NULL,
        responsable_id INT NULL,
        canal ENUM('Meta Ads (FB/IG)', 'Google Ads', 'TikTok Ads', 'Email / WhatsApp', 'SEO / Contenido', 'Otro') NOT NULL DEFAULT 'Meta Ads (FB/IG)',
        objetivo VARCHAR(120),
        presupuesto_asignado DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        gasto_ejecutado DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        leads_generados INT NOT NULL DEFAULT 0,
        conversiones INT NOT NULL DEFAULT 0,
        ingresos_atribuidos DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        fecha_inicio DATE NOT NULL,
        fecha_fin DATE NULL,
        estatus ENUM('Planeada', 'Activa', 'Pausada', 'Finalizada') NOT NULL DEFAULT 'Activa',
        notas TEXT,
        fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_marketing_cliente
          FOREIGN KEY (cliente_id) REFERENCES clientes(cliente_id)
          ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_marketing_proveedor
          FOREIGN KEY (proveedor_id) REFERENCES proveedores(proveedor_id)
          ON DELETE SET NULL ON UPDATE CASCADE,
        CONSTRAINT fk_marketing_empleado
          FOREIGN KEY (responsable_id) REFERENCES empleados(empleado_id)
          ON DELETE SET NULL ON UPDATE CASCADE,
        INDEX idx_marketing_canal (canal),
        INDEX idx_marketing_estatus (estatus),
        INDEX idx_marketing_cliente (cliente_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `,
    seed: `
      INSERT INTO campanas_marketing (
        campana_id, nombre_campana, cliente_id, proveedor_id, responsable_id, canal,
        objetivo, presupuesto_asignado, gasto_ejecutado, leads_generados, conversiones,
        ingresos_atribuidos, fecha_inicio, fecha_fin, estatus, notas
      ) VALUES
      (1, 'Campaña Lanzamiento e Inscripciones - Club Jaguares Huejotzingo', 1, 3, 3, 'Meta Ads (FB/IG)', 'Captación de jugadores y patrocinadores locales', 4500.00, 2100.00, 148, 42, 16500.00, '2026-02-15', '2026-03-31', 'Finalizada', 'Segmentación en Huejotzingo, San Martín Texmelucan y Cholula.'),
      (2, 'Colección Invierno Boutique Esencia Poblana', 2, 3, 3, 'Meta Ads (FB/IG)', 'Ventas directas en tienda E-Commerce', 3200.00, 1850.00, 96, 28, 11400.00, '2026-11-05', '2026-12-20', 'Activa', 'Anuncios dinámicos conectados al catálogo generado con IA.'),
      (3, 'Captación B2B Digitalización de Comercios Puebla (NovaShop IA)', NULL, 3, 3, 'Google Ads', 'Generación de prospectos para paquetes Web + IA', 4000.00, 1920.00, 54, 6, 15700.00, '2026-11-01', NULL, 'Activa', 'Campaña propia de agencia para atraer negocios locales.')
    `,
  },
];

async function ensureAdditionalModules(connection) {
  const createdModules = [];
  for (const mod of MODULE_DEFINITIONS) {
    await connection.query(mod.ddl);
    const [countRows] = await connection.query(`SELECT COUNT(*) AS total FROM \`${mod.table}\``);
    if (Number(countRows[0]?.total || 0) === 0) {
      await connection.query(mod.seed);
      createdModules.push(mod.table);
    }
  }
  return createdModules;
}

module.exports = {
  MODULE_DEFINITIONS,
  ensureAdditionalModules,
};
