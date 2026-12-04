require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

const { query, initializeDatabase } = require('./config/db');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const dashboardRoutes = require('./routes/dashboard');
const proveedoresRoutes = require('./routes/proveedores');
const clientesRoutes = require('./routes/clientes');
const ventasRoutes = require('./routes/ventas');
const planesRoutes = require('./routes/planes');
const comprasRoutes = require('./routes/compras');
const empleadosRoutes = require('./routes/empleados');
const serviciosRoutes = require('./routes/servicios');
const finanzasRoutes = require('./routes/finanzas');
const marketingRoutes = require('./routes/marketing');
const publicApiRoutes = require('./routes/publicApi');

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
      },
    },
  })
);
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await query('SELECT 1 AS ok');
    res.json({
      ok: true,
      service: 'NovaShop IA Cloud API',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      ok: false,
      service: 'NovaShop IA Cloud API',
      database: 'disconnected',
      error: error.message,
    });
  }
});

app.use('/api/dashboard', dashboardRoutes);
app.use('/api/proveedores', proveedoresRoutes);
app.use('/api/clientes', clientesRoutes);
app.use('/api/ventas', ventasRoutes);
app.use('/api/planes', planesRoutes);
app.use('/api/compras', comprasRoutes);
app.use('/api/empleados', empleadosRoutes);
app.use('/api/servicios', serviciosRoutes);
app.use('/api/finanzas', finanzasRoutes);
app.use('/api/marketing', marketingRoutes);
app.use('/api/public', publicApiRoutes);

const publicDir = path.join(__dirname, '..', 'public');
app.use(express.static(publicDir));

app.use('/api', notFoundHandler);

app.get(['/admin', '/admin/'], (_req, res) => {
  res.sendFile(path.join(publicDir, 'admin.html'));
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.use(errorHandler);

async function startServer() {
  if (process.env.AUTO_INIT_DB === 'true') {
    try {
      const initResult = await initializeDatabase({ force: false });
      if (initResult.initialized) {
        console.log(`[NovaShop IA] Esquema y datos semilla cargados automáticamente en '${initResult.database}'.`);
      } else {
        const extra = initResult.migrated?.length
          ? ` (módulos añadidos: ${initResult.migrated.join(', ')})`
          : '';
        console.log(`[NovaShop IA] Base de datos '${initResult.database}' lista${extra}.`);
      }
    } catch (error) {
      console.warn('[NovaShop IA] Aviso al auto-inicializar BD:', error.message);
    }
  }

  app.listen(PORT, () => {
    console.log(`[NovaShop IA] Servidor Cloud activo en el puerto ${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
