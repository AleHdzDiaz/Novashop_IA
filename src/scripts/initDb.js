require('dotenv').config();
const { initializeDatabase } = require('../config/db');

async function main() {
  const force = process.argv.includes('--force');
  try {
    const result = await initializeDatabase({ force });
    if (result.initialized) {
      console.log(`[NovaShop IA] Base de datos '${result.database}' inicializada con tablas y datos semilla.`);
    } else {
      console.log(`[NovaShop IA] La base de datos '${result.database}' ya contiene las tablas. Usa --force para recrear.`);
    }
    process.exit(0);
  } catch (error) {
    console.error('[NovaShop IA] Error al inicializar MySQL:', error.message);
    process.exit(1);
  }
}

main();
