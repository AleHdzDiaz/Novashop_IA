# NovaShop IA · Sistema Cloud de Administración (MySQL + API REST + Panel Web)

Plataforma web **100% en la nube** (sin depender de una laptop local) para administrar **NovaShop IA**: proveedores, clientes con vista integral, planes/suscripciones, tiendas/proyectos digitales, gastos operativos y ventas (incluyendo el paquete estratégico **"Publicidad, Base de Datos y Página web para el Club Jaguares Huejotzingo"**).

---

## Arquitectura del Proyecto

```text
novashop-ia/
├── database/
│   └── schema.sql            # Esquema MySQL completo (7 tablas, PK, FK, índices, seed data)
├── public/
│   ├── index.html            # SPA responsiva (Dashboard, Clientes, Vista Completa, Ventas, Proveedores, Planes/Gastos)
│   ├── styles.css            # Diseño SaaS oscuro profesional y adaptable a móvil/tablet/desktop
│   └── app.js                # Lógica cliente conectada a la API REST (/api/*)
├── src/
│   ├── config/db.js          # Pool MySQL2 con soporte SSL nube y auto-inicialización
│   ├── middleware/errorHandler.js
│   ├── routes/
│   │   ├── dashboard.js      # Métricas clave, cobrado vs pendiente, margen y venta destacada Jaguares
│   │   ├── clientes.js       # CRUD + Vista completa del cliente (/api/clientes/:id)
│   │   ├── ventas.js         # CRUD + desglose detalle_ventas y cálculo automático de saldo
│   │   ├── proveedores.js    # CRUD + filtros + gasto acumulado
│   │   ├── planes.js         # Catálogo planes_servicios
│   │   └── compras.js        # Registro compras_proveedores
│   ├── scripts/
│   │   ├── initDb.js         # Carga schema.sql en MySQL Cloud
│   │   └── smokeTest.js      # Prueba rápida de arranque y rutas
│   └── server.js             # Servidor Express unificado (API + Frontend)
├── Dockerfile
├── render.yaml               # Blueprint de despliegue en Render
└── .env.example
```

---

## Despliegue 100% en la Nube (Sin entorno local, desde cualquier navegador)

Esta guía te permite levantar **MySQL en la nube** y la **App Web con URL pública** directamente desde el navegador (incluso desde una computadora de la universidad).

### Paso 1: Subir el proyecto a GitHub desde el navegador
1. Crea una cuenta o inicia sesión en [github.com](https://github.com) y crea un repositorio nuevo llamado `novashop-ia`.
2. Sube los archivos del proyecto (puedes usar **Add file -> Upload files** directamente en el navegador o `git push` si estás en tu equipo).

---

### Paso 2: Crear la Base de Datos MySQL en la Nube

#### Opción A (Gratuita permanente, sin tarjeta): **TiDB Cloud Starter (100% compatible con MySQL)**
1. Entra a [tidbcloud.com](https://tidbcloud.com) y crea una cuenta gratuita.
2. Haz clic en **Create Cluster** -> elige el plan **Starter (Free)** (`$0/mes`) en la región más cercana.
3. Una vez creado, haz clic en **Connect**, genera la contraseña y copia la cadena `MYSQL_URL` (puerto `4000`, con SSL habilitado).
4. **No necesitas cargar el SQL manualmente**: al iniciar en Render con `AUTO_INIT_DB=true` y `MYSQL_SSL=true`, la app crea automáticamente las 7 tablas y los datos semilla (incluido Club Jaguares Huejotzingo).

#### Opción B (Con créditos de prueba gratis): **Aiven for MySQL**
1. Entra a [aiven.io](https://aiven.io) -> **Create Service** -> selecciona **MySQL**.
2. Elige el plan **Developer ($5 con Use trial credits)** y región **North America**, y haz clic en **Create service**. *(Nota: Aiven ya no tiene MySQL gratuito permanente; funciona con los créditos de prueba iniciales).*
3. Cuando el servicio muestre estado **Running**, copia la **Service URI**:
   `mysql://avnadmin:PASSWORD@mysql-xxxx.aivencloud.com:24055/defaultdb?ssl-mode=REQUIRED`

#### Opción C (Alternativa todo-en-uno): **Railway**
1. Entra a [railway.app](https://railway.app) e inicia sesión con GitHub.
2. Haz clic en **New Project -> Database -> Add MySQL**.
3. En la pestaña **Variables** del servicio MySQL copia `MYSQL_URL`.

*(Si prefieres cargar `database/schema.sql` manualmente en cualquier consola MySQL o TiDB Cloud SQL Editor, solo pega el contenido de `database/schema.sql` y ejecútalo).*

---

### Paso 3: Desplegar el Backend + Frontend Web en **Render** (URL pública)
1. Entra a [render.com](https://render.com) e inicia sesión con tu cuenta de GitHub.
2. Haz clic en **New + -> Web Service** y selecciona tu repositorio `novashop-ia`.
3. Configura los parámetros:
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: `Free`
4. En **Environment Variables**, agrega:
   - `MYSQL_URL` = *(pega aquí tu Service URI de Aiven o `MYSQL_URL` de Railway)*
   - `MYSQL_SSL` = `true`
   - `MYSQL_SSL_REJECT_UNAUTHORIZED` = `false`
   - `AUTO_INIT_DB` = `true`
5. Haz clic en **Create Web Service**.
6. Espera ~2 minutos a que termine el despliegue. Render te entregará una URL pública como:
   `https://novashop-ia-admin.onrender.com`

> Al abrir esa URL desde cualquier navegador en la universidad o tu teléfono:
> - El servidor creará automáticamente las tablas en MySQL Cloud si aún no existen e insertará los datos iniciales.
> - El indicador inferior izquierdo mostrará **"MySQL Cloud Conectado"** en verde.

---

## Endpoints Principales de la API REST

- `GET /api/health` — Estado del servidor y conexión MySQL.
- `GET /api/dashboard` — KPIs generales, cobrado vs. pendiente, vencimientos y venta destacada de Club Jaguares Huejotzingo.
- `GET /api/clientes` — Listado y filtros (`search`, `estatus`, `estado_proyecto`, `plan_id`).
- `GET /api/clientes/:id` — **Vista completa del cliente** (datos generales, plan, proyectos, historial de ventas con detalle y gastos asociados).
- `POST /api/clientes`, `PUT /api/clientes/:id`, `DELETE /api/clientes/:id`
- `POST /api/clientes/:id/proyectos` — Agregar proyecto/tienda digital al cliente.
- `GET /api/ventas`, `GET /api/ventas/:id`, `POST /api/ventas`, `PUT /api/ventas/:id`, `DELETE /api/ventas/:id`
- `GET /api/proveedores`, `GET /api/proveedores/:id`, `POST /api/proveedores`, `PUT /api/proveedores/:id`, `DELETE /api/proveedores/:id`
- `GET /api/planes`, `POST /api/planes`, `PUT /api/planes/:id`
- `GET /api/compras`, `POST /api/compras`, `DELETE /api/compras/:id`
- `GET /api/servicios`, `POST /api/servicios`, `PUT /api/servicios/:id`, `DELETE /api/servicios/:id` — Catálogo de servicios y productos
- `GET /api/empleados`, `POST /api/empleados`, `PUT /api/empleados/:id`, `DELETE /api/empleados/:id` — Administración de empleados y nómina
- `GET /api/finanzas`, `POST /api/finanzas`, `PUT /api/finanzas/:id`, `DELETE /api/finanzas/:id` — Ingresos, egresos y flujo neto consolidado
- `GET /api/marketing`, `POST /api/marketing`, `PUT /api/marketing/:id`, `DELETE /api/marketing/:id` — Campañas, leads, conversiones y ROAS
