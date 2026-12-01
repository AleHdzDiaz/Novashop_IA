-- ============================================================================
-- NovaShop IA - Esquema Relacional MySQL en la Nube
-- Agencia de Comercio Electrónico, Digitalización, Catálogos IA y Soporte
-- Compatible con MySQL 8.0+ / TiDB Cloud / Aiven / Railway / AWS RDS
-- ============================================================================

CREATE DATABASE IF NOT EXISTS novashop_ia
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE novashop_ia;

-- Limpieza ordenada para re-ejecución segura en entornos de prueba
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS compras_proveedores;
DROP TABLE IF EXISTS detalle_ventas;
DROP TABLE IF EXISTS ventas;
DROP TABLE IF EXISTS tiendas_proyectos;
DROP TABLE IF EXISTS clientes;
DROP TABLE IF EXISTS planes_servicios;
DROP TABLE IF EXISTS proveedores;
SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- 1. CATÁLOGO DE PLANES Y SERVICIOS
-- ============================================================================
CREATE TABLE planes_servicios (
  plan_id INT AUTO_INCREMENT PRIMARY KEY,
  nombre_plan VARCHAR(120) NOT NULL,
  tipo_cobro ENUM('Pago único', 'Suscripción mensual', 'Híbrido') NOT NULL DEFAULT 'Suscripción mensual',
  precio_base DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  descripcion TEXT,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_planes_tipo (tipo_cobro),
  INDEX idx_planes_activo (activo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 2. PROVEEDORES
-- ============================================================================
CREATE TABLE proveedores (
  proveedor_id INT AUTO_INCREMENT PRIMARY KEY,
  nombre_empresa VARCHAR(150) NOT NULL,
  contacto_nombre VARCHAR(120),
  telefono VARCHAR(30),
  email VARCHAR(150),
  categoria_servicio VARCHAR(80) NOT NULL COMMENT 'Hosting/Dominios, Herramientas IA, Publicidad/Marketing, Pasarelas de Pago, Diseño/Desarrollo, Insumos',
  condiciones_pago VARCHAR(80) NOT NULL DEFAULT 'Mensual' COMMENT 'Mensual, Por proyecto, Contado, Crédito 15 días',
  costo_referencia DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  estatus ENUM('Activo', 'Inactivo', 'En evaluación') NOT NULL DEFAULT 'Activo',
  notas TEXT,
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_proveedores_estatus (estatus),
  INDEX idx_proveedores_categoria (categoria_servicio),
  INDEX idx_proveedores_nombre (nombre_empresa)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 3. CLIENTES
-- ============================================================================
CREATE TABLE clientes (
  cliente_id INT AUTO_INCREMENT PRIMARY KEY,
  nombre_negocio VARCHAR(160) NOT NULL,
  propietario_contacto VARCHAR(140) NOT NULL,
  giro_comercial VARCHAR(100),
  telefono VARCHAR(30),
  email VARCHAR(150),
  ciudad_estado VARCHAR(140),
  direccion VARCHAR(255),
  plan_id INT NULL,
  modalidad_servicio ENUM('Pago único', 'Suscripción mensual', 'Híbrido') NOT NULL DEFAULT 'Suscripción mensual',
  mensualidad_acordada DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  estatus_cliente ENUM('Prospecto', 'Activo', 'Pausado', 'Finalizado') NOT NULL DEFAULT 'Activo',
  fecha_alta DATE NOT NULL,
  proximo_vencimiento_pago DATE NULL,
  url_sitio_o_tienda VARCHAR(255),
  estado_proyecto ENUM('En levantamiento', 'En desarrollo/IA', 'Publicado', 'En mantenimiento') NOT NULL DEFAULT 'En levantamiento',
  responsable_asignado VARCHAR(120),
  observaciones_generales TEXT,
  fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_clientes_plan
    FOREIGN KEY (plan_id) REFERENCES planes_servicios(plan_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_clientes_estatus (estatus_cliente),
  INDEX idx_clientes_estado_proyecto (estado_proyecto),
  INDEX idx_clientes_plan (plan_id),
  INDEX idx_clientes_vencimiento (proximo_vencimiento_pago),
  INDEX idx_clientes_nombre (nombre_negocio)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 4. TIENDAS Y PROYECTOS DIGITALES POR CLIENTE
-- ============================================================================
CREATE TABLE tiendas_proyectos (
  proyecto_id INT AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT NOT NULL,
  nombre_proyecto VARCHAR(160) NOT NULL,
  tipo_solucion ENUM('Tienda E-commerce', 'Página Web', 'Catálogo IA', 'Base de Datos / Sistema', 'Campaña Digital') NOT NULL DEFAULT 'Tienda E-commerce',
  url_produccion VARCHAR(255),
  catalogo_ia_activo TINYINT(1) NOT NULL DEFAULT 0,
  estado_proyecto ENUM('En levantamiento', 'En desarrollo/IA', 'Publicado', 'En mantenimiento') NOT NULL DEFAULT 'En levantamiento',
  responsable_asignado VARCHAR(120),
  fecha_inicio DATE,
  fecha_publicacion DATE NULL,
  notas_tecnicas TEXT,
  CONSTRAINT fk_proyectos_cliente
    FOREIGN KEY (cliente_id) REFERENCES clientes(cliente_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_proyectos_cliente (cliente_id),
  INDEX idx_proyectos_estado (estado_proyecto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 5. VENTAS Y DETALLE DE VENTAS
-- ============================================================================
CREATE TABLE ventas (
  venta_id INT AUTO_INCREMENT PRIMARY KEY,
  cliente_id INT NOT NULL,
  plan_id INT NULL,
  concepto_o_paquete VARCHAR(220) NOT NULL,
  descripcion_alcance TEXT,
  tipo_venta ENUM('Proyecto inicial', 'Mensualidad/Mantenimiento', 'Servicio adicional') NOT NULL DEFAULT 'Proyecto inicial',
  monto_total DECIMAL(10,2) NOT NULL,
  anticipo_pagado DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  saldo_pendiente DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  metodo_pago ENUM('Transferencia', 'Efectivo', 'Tarjeta', 'Mercado Pago/Stripe') NOT NULL DEFAULT 'Transferencia',
  estado_pago ENUM('Pagado', 'Parcial/Anticipo', 'Pendiente', 'Cancelado') NOT NULL DEFAULT 'Pendiente',
  fecha_venta DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  fecha_entrega_estimada DATE NULL,
  CONSTRAINT fk_ventas_cliente
    FOREIGN KEY (cliente_id) REFERENCES clientes(cliente_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_ventas_plan
    FOREIGN KEY (plan_id) REFERENCES planes_servicios(plan_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_ventas_cliente (cliente_id),
  INDEX idx_ventas_estado_pago (estado_pago),
  INDEX idx_ventas_tipo (tipo_venta),
  INDEX idx_ventas_fecha (fecha_venta)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE detalle_ventas (
  detalle_id INT AUTO_INCREMENT PRIMARY KEY,
  venta_id INT NOT NULL,
  componente VARCHAR(160) NOT NULL,
  descripcion_componente TEXT,
  cantidad INT NOT NULL DEFAULT 1,
  precio_unitario DECIMAL(10,2) NOT NULL,
  subtotal DECIMAL(10,2) NOT NULL,
  CONSTRAINT fk_detalle_venta
    FOREIGN KEY (venta_id) REFERENCES ventas(venta_id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  INDEX idx_detalle_venta_id (venta_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- 6. COMPRAS / PAGOS A PROVEEDORES (Control de costos y margen operativo)
-- ============================================================================
CREATE TABLE compras_proveedores (
  compra_id INT AUTO_INCREMENT PRIMARY KEY,
  proveedor_id INT NOT NULL,
  cliente_id INT NULL,
  concepto_gasto VARCHAR(180) NOT NULL,
  categoria_gasto VARCHAR(80),
  monto DECIMAL(10,2) NOT NULL,
  fecha_gasto DATE NOT NULL,
  estatus_pago ENUM('Pagado', 'Pendiente', 'Cancelado') NOT NULL DEFAULT 'Pagado',
  notas TEXT,
  CONSTRAINT fk_compras_proveedor
    FOREIGN KEY (proveedor_id) REFERENCES proveedores(proveedor_id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_compras_cliente
    FOREIGN KEY (cliente_id) REFERENCES clientes(cliente_id)
    ON DELETE SET NULL ON UPDATE CASCADE,
  INDEX idx_compras_proveedor (proveedor_id),
  INDEX idx_compras_cliente (cliente_id),
  INDEX idx_compras_fecha (fecha_gasto)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- DATOS SEMILLA DE PRUEBA (SEED DATA)
-- ============================================================================

INSERT INTO planes_servicios (plan_id, nombre_plan, tipo_cobro, precio_base, descripcion, activo) VALUES
(1, 'E-Commerce Starter IA', 'Híbrido', 6500.00, 'Tienda en línea responsiva + carga inicial de hasta 100 productos con descripciones generadas por IA y soporte mensual.', 1),
(2, 'Digitalización Integral + BD + Web', 'Pago único', 14500.00, 'Sitio web profesional, base de datos en la nube a medida y campaña de publicidad digital de lanzamiento.', 1),
(3, 'Mantenimiento & Catálogo IA Mensual', 'Suscripción mensual', 1800.00, 'Actualización de catálogo con IA, respaldos en la nube, monitoreo SSL/hosting y soporte prioritario.', 1),
(4, 'Catálogo Inteligente WhatsApp + Web', 'Híbrido', 4900.00, 'Digitalización rápida para comercios locales con pedidos directos a WhatsApp y panel administrativo.', 1);

INSERT INTO proveedores (proveedor_id, nombre_empresa, contacto_nombre, telefono, email, categoria_servicio, condiciones_pago, costo_referencia, estatus, notas) VALUES
(1, 'CloudCore Hosting & Domains', 'Ing. Mauricio Vega', '222-418-9021', 'soporte@cloudcore.mx', 'Hosting/Dominios', 'Mensual', 680.00, 'Activo', 'Servidores VPS, certificados SSL y registro de dominios .mx / .com'),
(2, 'OpenRouter / Gemini AI API', 'Atención Enterprise', '55-8001-3340', 'billing@ai-gateway.io', 'Herramientas IA', 'Mensual', 950.00, 'Activo', 'Tokens para generación automática de fichas de producto, SEO y clasificación de catálogos'),
(3, 'Meta Ads & Google Partner Studio', 'Lic. Valeria Domínguez', '222-774-1102', 'valeria@adsstudio.mx', 'Publicidad/Marketing', 'Por proyecto', 2400.00, 'Activo', 'Gestión de pauta en Facebook, Instagram y Google Ads para clientes locales'),
(4, 'Stripe & Mercado Pago Integraciones', 'Soporte Comercial', '55-9120-4400', 'partners@pagoscloud.mx', 'Pasarelas de Pago', 'Contado', 0.00, 'Activo', 'Comisión por transacción; sin renta fija mensual'),
(5, 'PixelCraft UI/UX Collective', 'Diego Santamaría', '227-109-8834', 'diego@pixelcraft.design', 'Diseño/Desarrollo', 'Crédito 15 días', 1850.00, 'En evaluación', 'Apoyo freelance en identidad visual, fotografía de producto y banners');

INSERT INTO clientes (
  cliente_id, nombre_negocio, propietario_contacto, giro_comercial, telefono, email,
  ciudad_estado, direccion, plan_id, modalidad_servicio, mensualidad_acordada,
  estatus_cliente, fecha_alta, proximo_vencimiento_pago, url_sitio_o_tienda,
  estado_proyecto, responsable_asignado, observaciones_generales
) VALUES
(
  1, 'Club Jaguares Huejotzingo', 'Prof. Ricardo Morales Méndez', 'Club deportivo',
  '227-112-4590', 'contacto@clubjaguareshuejotzingo.mx',
  'Huejotzingo, Puebla', 'Av. Insurgentes Sur #412, Col. Centro',
  2, 'Híbrido', 1500.00,
  'Activo', '2026-02-10', '2026-12-10', 'https://clubjaguareshuejotzingo.mx',
  'Publicado', 'Alex Hernández',
  'Cliente estratégico regional. Se entregó paquete integral de Publicidad, Base de Datos de jugadores/cuotas y Página Web oficial.'
),
(
  2, 'Boutique Esencia Poblana', 'Mariana Castillo Ruiz', 'Boutique',
  '222-534-8812', 'ventas@esenciapoblana.com',
  'San Andrés Cholula, Puebla', 'Calle 14 Oriente #208, Local 3',
  1, 'Híbrido', 1800.00,
  'Activo', '2026-03-18', '2026-12-05', 'https://tienda.esenciapoblana.com',
  'En mantenimiento', 'Sofía Navarro',
  'Catálogo de 140 prendas optimizado con IA y pasarela de Mercado Pago activa.'
),
(
  3, 'Ferretería El Yunque', 'Ing. Héctor Ramírez Flores', 'Ferretería',
  '227-276-3319', 'compras@ferreteriayunque.mx',
  'San Martín Texmelucan, Puebla', 'Blvd. Xicoténcatl #109',
  4, 'Suscripción mensual', 1800.00,
  'Activo', '2026-05-04', '2026-12-15', 'https://catalogo.ferreteriayunque.mx',
  'En desarrollo/IA', 'Alex Hernández',
  'En proceso de limpieza de inventario de 850 SKUs mediante IA para búsqueda rápida por voz y texto.'
),
(
  4, 'Cafetería & Tostadores Sierra', 'Lucía Mendoza Paredes', 'Comercio local',
  '222-901-6743', 'hola@sierratostadores.mx',
  'Puebla, Puebla', 'Av. Juárez #2310, Col. La Paz',
  3, 'Pago único', 0.00,
  'Prospecto', '2026-11-12', NULL, '',
  'En levantamiento', 'Sofía Navarro',
  'Solicitó cotización para tienda en línea de suscripción de café artesanal.'
);

INSERT INTO tiendas_proyectos (
  proyecto_id, cliente_id, nombre_proyecto, tipo_solucion, url_produccion,
  catalogo_ia_activo, estado_proyecto, responsable_asignado, fecha_inicio, fecha_publicacion, notas_tecnicas
) VALUES
(1, 1, 'Portal Web, BD de Jugadores y Pauta Club Jaguares', 'Página Web', 'https://clubjaguareshuejotzingo.mx', 0, 'Publicado', 'Alex Hernández', '2026-02-10', '2026-03-01', 'Incluye BD MySQL en la nube para registro de categorías, pagos y calendario + campañas Meta Ads.'),
(2, 2, 'E-Commerce Boutique Esencia Poblana', 'Tienda E-commerce', 'https://tienda.esenciapoblana.com', 1, 'En mantenimiento', 'Sofía Navarro', '2026-03-18', '2026-04-12', 'Sincronización de catálogo IA y checkout con Mercado Pago.'),
(3, 3, 'Catálogo Inteligente Ferretería El Yunque', 'Catálogo IA', 'https://catalogo.ferreteriayunque.mx', 1, 'En desarrollo/IA', 'Alex Hernández', '2026-05-04', NULL, 'Normalización automática de SKU y sinónimos con IA.');

-- ============================================================================
-- VENTAS (Incluye venta obligatoria de Club Jaguares Huejotzingo)
-- ============================================================================
INSERT INTO ventas (
  venta_id, cliente_id, plan_id, concepto_o_paquete, descripcion_alcance,
  tipo_venta, monto_total, anticipo_pagado, saldo_pendiente,
  metodo_pago, estado_pago, fecha_venta, fecha_entrega_estimada
) VALUES
(
  1, 1, 2,
  'Publicidad, Base de Datos y Página web para el Club Jaguares Huejotzingo',
  'Paquete integral de digitalización deportiva compuesto por: (1) Publicidad digital segmentada en Huejotzingo y región, (2) Base de Datos relacional en la nube para gestión de jugadores, categorías y mensualidades, y (3) Página web oficial responsiva con formularios de inscripción.',
  'Proyecto inicial', 16500.00, 16500.00, 0.00,
  'Transferencia', 'Pagado', '2026-02-12 11:30:00', '2026-03-01'
),
(
  2, 2, 1,
  'Implementación Tienda E-Commerce + Catálogo IA (140 productos)',
  'Diseño de tienda en línea, configuración de pasarela de pago y generación de fichas SEO con IA.',
  'Proyecto inicial', 8500.00, 5000.00, 3500.00,
  'Mercado Pago/Stripe', 'Parcial/Anticipo', '2026-03-20 16:15:00', '2026-04-15'
),
(
  3, 3, 4,
  'Digitalización de Catálogo Ferretero con IA y Pedidos WhatsApp',
  'Estructuración de inventario de ferretería con IA, buscador inteligente y módulo de cotización por WhatsApp.',
  'Proyecto inicial', 7200.00, 3600.00, 3600.00,
  'Transferencia', 'Parcial/Anticipo', '2026-05-06 10:00:00', '2026-06-05'
),
(
  4, 1, 3,
  'Mantenimiento mensual de Página Web, BD y Soporte Cloud - Club Jaguares',
  'Renovación mensual de hosting en la nube, respaldos automáticos de base de datos y actualización de banners.',
  'Mensualidad/Mantenimiento', 1500.00, 1500.00, 0.00,
  'Transferencia', 'Pagado', '2026-11-10 09:45:00', '2026-11-12'
),
(
  5, 2, 3,
  'Mensualidad Soporte + Actualización de Temporada Catálogo IA',
  'Soporte continuo, optimización de imágenes y actualización de colección de invierno.',
  'Mensualidad/Mantenimiento', 1800.00, 0.00, 1800.00,
  'Tarjeta', 'Pendiente', '2026-11-25 14:20:00', '2026-12-05'
);

-- Desglose explícito de la venta de Club Jaguares Huejotzingo y las demás ventas
INSERT INTO detalle_ventas (venta_id, componente, descripcion_componente, cantidad, precio_unitario, subtotal) VALUES
(1, 'Publicidad', 'Campaña de publicidad digital en Meta Ads, diseño de artes promocionales y segmentación local para captación de jugadores y patrocinadores.', 1, 4500.00, 4500.00),
(1, 'Base de Datos', 'Arquitectura e implementación de base de datos MySQL en la nube para control de jugadores, categorías, asistencias y pagos.', 1, 5500.00, 5500.00),
(1, 'Página web', 'Desarrollo y publicación de página web oficial responsiva del Club Jaguares Huejotzingo con galería, calendario y registro en línea.', 1, 6500.00, 6500.00),
(2, 'Tienda E-Commerce Base', 'Configuración de plataforma, diseño UI responsivo y pasarela de pago.', 1, 5500.00, 5500.00),
(2, 'Catálogo con IA', 'Redacción automatizada con IA y etiquetado de 140 productos.', 1, 3000.00, 3000.00),
(3, 'Catálogo IA Ferretero', 'Limpieza y estandarización con IA de 850 SKUs + buscador inteligente.', 1, 7200.00, 7200.00),
(4, 'Soporte y Base de Datos Cloud', 'Respaldos, monitoreo y ajustes mensuales para Club Jaguares Huejotzingo.', 1, 1500.00, 1500.00),
(5, 'Mantenimiento Mensual', 'Soporte y carga de nuevos productos de temporada.', 1, 1800.00, 1800.00);

-- Compras / Gastos vinculados a proveedores
INSERT INTO compras_proveedores (proveedor_id, cliente_id, concepto_gasto, categoria_gasto, monto, fecha_gasto, estatus_pago, notas) VALUES
(3, 1, 'Pauta Meta Ads lanzamiento Club Jaguares Huejotzingo', 'Publicidad/Marketing', 2100.00, '2026-02-18', 'Pagado', 'Pauta directa para campaña de inscripciones'),
(1, 1, 'Dominio .mx y VPS Cloud primer trimestre - Club Jaguares', 'Hosting/Dominios', 980.00, '2026-02-14', 'Pagado', 'Incluye certificado SSL y backups'),
(2, 2, 'Consumo API IA generación de catálogo Boutique Esencia', 'Herramientas IA', 420.00, '2026-03-25', 'Pagado', 'Tokens de generación de descripciones y etiquetas SEO'),
(1, NULL, 'Infraestructura Cloud NovaShop IA (Noviembre)', 'Hosting/Dominios', 680.00, '2026-11-01', 'Pagado', 'Plan mensual de servidores compartidos de agencia');
