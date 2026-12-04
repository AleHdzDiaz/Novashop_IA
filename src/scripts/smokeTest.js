const assert = require('node:assert');
const http = require('node:http');
const { app } = require('../server');
const { buildConnectionConfig } = require('../config/db');
const { computeSaleFinancials } = require('../utils/validators');
const fs = require('node:fs');
const path = require('node:path');

async function run() {
  // 1. Verificar SQL Schema y presencia de Club Jaguares Huejotzingo
  const schemaPath = path.join(__dirname, '..', '..', 'database', 'schema.sql');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  for (const table of [
    'planes_servicios',
    'proveedores',
    'clientes',
    'tiendas_proyectos',
    'ventas',
    'detalle_ventas',
    'compras_proveedores',
    'empleados',
    'servicios_productos',
    'movimientos_financieros',
    'campanas_marketing',
  ]) {
    assert.ok(schema.includes(`CREATE TABLE ${table}`), `Falta la tabla ${table}`);
  }
  assert.ok(
    schema.includes('Publicidad, Base de Datos y Página web para el Club Jaguares Huejotzingo'),
    'Falta el concepto obligatorio de Club Jaguares Huejotzingo en schema.sql'
  );

  // 2. Verificar cálculo financiero de ventas
  const paid = computeSaleFinancials(16500, 16500, 'Pendiente');
  assert.strictEqual(paid.saldo_pendiente, 0);
  assert.strictEqual(paid.estado_pago, 'Pagado');

  const partial = computeSaleFinancials(8500, 5000, 'Pendiente');
  assert.strictEqual(partial.saldo_pendiente, 3500);
  assert.strictEqual(partial.estado_pago, 'Parcial/Anticipo');

  // 3. Verificar parseo de MYSQL_URL con SSL
  const prevUrl = process.env.MYSQL_URL;
  process.env.MYSQL_URL = 'mysql://avnadmin:secret123@mysql-demo.aivencloud.com:24055/defaultdb?ssl-mode=REQUIRED';
  const cfg = buildConnectionConfig();
  assert.strictEqual(cfg.host, 'mysql-demo.aivencloud.com');
  assert.strictEqual(cfg.port, 24055);
  assert.strictEqual(cfg.database, 'defaultdb');
  assert.ok(cfg.ssl, 'Debe habilitar SSL cuando ssl-mode=REQUIRED');
  if (prevUrl === undefined) {
    delete process.env.MYSQL_URL;
  } else {
    process.env.MYSQL_URL = prevUrl;
  }

  // 4. Verificar levantamiento HTTP de Express (frontend estático + /api/health)
  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const htmlRes = await fetch(`http://127.0.0.1:${port}/`);
  assert.strictEqual(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert.ok(html.includes('Catálogo de Productos y Servicios'), 'index.html debe mostrar la vista pública');
  assert.ok(!html.includes('Administración de Empleados'), 'La vista pública no debe exponer secciones administrativas');

  const adminRes = await fetch(`http://127.0.0.1:${port}/admin`);
  assert.strictEqual(adminRes.status, 200);
  const adminHtml = await adminRes.text();
  assert.ok(adminHtml.includes('Panel Administrativo'), '/admin debe servir el panel administrativo');

  const logoRes = await fetch(`http://127.0.0.1:${port}/assets/novashop-logo.png`);
  assert.strictEqual(logoRes.status, 200);

  process.env.MYSQL_HOST = '127.0.0.1';
  process.env.MYSQL_PORT = '1';
  const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
  assert.ok([200, 503].includes(healthRes.status));

  server.close();
  console.log('[NovaShop IA] Smoke test superado correctamente.');
  process.exit(0);
}

run().catch((err) => {
  console.error('[Smoke Test Error]', err);
  process.exit(1);
});
