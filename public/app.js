const state = {
  currentView: 'dashboard',
  currentClienteId: null,
  planes: [],
  clientes: [],
  proveedores: [],
  ventas: [],
  compras: [],
  servicios: [],
  empleados: [],
  finanzas: [],
  finanzasResumen: null,
  marketing: [],
  marketingResumen: null,
  dashboard: null,
};

const VIEW_META = {
  dashboard: {
    title: 'Dashboard General',
    subtitle: 'Resumen operativo y financiero de NovaShop IA en la nube',
  },
  clientes: {
    title: 'Gestión de Clientes',
    subtitle: 'Negocios locales, planes contratados, activos digitales y estado de proyecto',
  },
  'cliente-detalle': {
    title: 'Ficha Completa del Cliente',
    subtitle: 'Perfil integral, plan, proyectos digitales e historial de ventas',
  },
  ventas: {
    title: 'Registro de Ventas',
    subtitle: 'Paquetes, proyectos iniciales, mensualidades y desglose de componentes',
  },
  servicios: {
    title: 'Servicios y Productos',
    subtitle: 'Catálogo de servicios digitales, productos y planes de suscripción',
  },
  proveedores: {
    title: 'Proveedores y Aliados',
    subtitle: 'Infraestructura cloud, herramientas IA, publicidad y pagos a proveedores',
  },
  empleados: {
    title: 'Administración de Empleados',
    subtitle: 'Equipo operativo, departamentos, nómina mensual y asignación de cuentas',
  },
  finanzas: {
    title: 'Finanzas y Flujo de Caja',
    subtitle: 'Ingresos, egresos, cuentas por cobrar, pagos a proveedores y utilidad neta',
  },
  marketing: {
    title: 'Marketing y Campañas',
    subtitle: 'Gestión de pauta digital, leads, conversiones y retorno por campaña',
  },
};

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
  }).format(num);
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  const clean = String(dateStr).slice(0, 10);
  const [y, m, d] = clean.split('-');
  if (!y || !m || !d) return escapeHtml(dateStr);
  return `${d}/${m}/${y}`;
}

function badgeClassForStatus(status) {
  switch (status) {
    case 'Activo':
    case 'Pagado':
    case 'Publicado':
    case 'Al corriente':
    case 'Confirmado':
    case 'Ingreso':
      return 'badge-success';
    case 'Parcial/Anticipo':
    case 'En desarrollo/IA':
    case 'En evaluación':
    case 'En mantenimiento':
    case 'Planeada':
    case 'Servicio':
      return 'badge-info';
    case 'Pendiente':
    case 'Prospecto':
    case 'En levantamiento':
    case 'Pausado':
    case 'Pausada':
    case 'Vacaciones/Permiso':
    case 'Con saldo pendiente':
    case 'Producto':
      return 'badge-warning';
    case 'Cancelado':
    case 'Inactivo':
    case 'Finalizado':
    case 'Finalizada':
    case 'Egreso':
      return 'badge-danger';
    default:
      return 'badge-neutral';
  }
}

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const payload = await res.json().catch(() => ({ ok: false, error: 'Respuesta inválida del servidor' }));
  if (!res.ok || payload.ok === false) {
    throw new Error(payload.error || `Error HTTP ${res.status}`);
  }
  return payload;
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 3800);
}

function openModal(title, bodyHtml, onMount) {
  document.getElementById('modal-title').textContent = title;
  const body = document.getElementById('modal-body');
  body.innerHTML = bodyHtml;
  const backdrop = document.getElementById('modal-backdrop');
  backdrop.classList.add('open');
  backdrop.setAttribute('aria-hidden', 'false');
  if (typeof onMount === 'function') {
    onMount(body);
  }
}

function closeModal() {
  const backdrop = document.getElementById('modal-backdrop');
  backdrop.classList.remove('open');
  backdrop.setAttribute('aria-hidden', 'true');
  document.getElementById('modal-body').innerHTML = '';
}

function switchView(viewName) {
  state.currentView = viewName;
  document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
  const target = document.getElementById(`view-${viewName}`);
  if (target) target.classList.add('active');

  document.querySelectorAll('.nav-item').forEach((btn) => {
    const activeTarget = viewName === 'cliente-detalle' ? 'clientes' : viewName;
    btn.classList.toggle('active', btn.dataset.view === activeTarget);
  });

  const meta = VIEW_META[viewName] || VIEW_META.dashboard;
  document.getElementById('view-title').textContent = meta.title;
  document.getElementById('view-subtitle').textContent = meta.subtitle;

  document.getElementById('sidebar').classList.remove('open');
}

async function checkHealth() {
  const dot = document.querySelector('#cloud-status .status-dot');
  const text = document.getElementById('cloud-status-text');
  try {
    await apiRequest('/api/health');
    dot.className = 'status-dot online';
    text.textContent = 'MySQL Cloud Conectado';
  } catch (err) {
    dot.className = 'status-dot offline';
    text.textContent = 'BD sin conexión';
  }
}

function renderJaguaresBanner(sale, containerId, compact = false) {
  const container = document.getElementById(containerId);
  if (!sale) {
    container.style.display = 'none';
    return;
  }
  container.style.display = 'block';
  const detalles = sale.detalles || [];

  container.innerHTML = `
    <div class="featured-top">
      <div>
        <span class="featured-tag">Proyecto Estratégico Destacado · Venta #${sale.venta_id}</span>
        <h3>${escapeHtml(sale.concepto_o_paquete)}</h3>
        <p class="cell-sub" style="max-width: 78ch;">
          ${escapeHtml(sale.descripcion_alcance || '')}
        </p>
      </div>
      <div style="text-align: right;">
        <div class="kpi-value" style="margin: 0; font-size: 1.45rem;">${formatMoney(sale.monto_total)}</div>
        <div style="margin: 0.3rem 0;">
          <span class="badge ${badgeClassForStatus(sale.estado_pago)}">${escapeHtml(sale.estado_pago)}</span>
          <span class="badge badge-neutral">${escapeHtml(sale.metodo_pago)}</span>
        </div>
        <div style="display:flex; gap:0.45rem; justify-content:flex-end; margin-top:0.5rem;">
          <button class="btn btn-secondary btn-sm" data-action="view-cliente" data-id="${sale.cliente_id}">
            Ver ficha de Club Jaguares
          </button>
          ${
            compact
              ? `<button class="btn btn-primary btn-sm" data-action="edit-venta" data-id="${sale.venta_id}">Editar venta</button>`
              : ''
          }
        </div>
      </div>
    </div>
    ${
      detalles.length > 0
        ? `<div class="featured-components">
            ${detalles
              .map(
                (d) => `
              <div class="component-pill">
                <strong>
                  <span>${escapeHtml(d.componente)}</span>
                  <span>${formatMoney(d.subtotal)}</span>
                </strong>
                <p>${escapeHtml(d.descripcion_componente || '')}</p>
              </div>
            `
              )
              .join('')}
          </div>`
        : ''
    }
  `;
}

async function loadDashboard() {
  const res = await apiRequest('/api/dashboard');
  state.dashboard = res;
  const r = res.resumen;

  document.getElementById('dashboard-kpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Total de Ventas</div>
      <div class="kpi-value">${formatMoney(r.total_ventas_bruto)}</div>
      <div class="kpi-sub">${r.ventas_activas_count} ventas activas registradas</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Cobrado vs. Pendiente</div>
      <div class="kpi-value" style="color: var(--success);">${formatMoney(r.total_cobrado)}</div>
      <div class="kpi-sub">Pendiente por cobrar: <strong style="color:#fcd34d;">${formatMoney(r.saldo_pendiente)}</strong></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Clientes Activos</div>
      <div class="kpi-value">${r.clientes_activos} <small style="font-size:0.9rem;color:var(--text-muted);">/ ${r.clientes_totales}</small></div>
      <div class="kpi-sub">MRR mensual estimado: ${formatMoney(r.mrr_estimado)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Proveedores &amp; Margen</div>
      <div class="kpi-value">${r.proveedores_activos} <small style="font-size:0.9rem;color:var(--text-muted);">activos</small></div>
      <div class="kpi-sub">Gastos: ${formatMoney(r.total_gastos_proveedores)} · Margen: <strong>${formatMoney(r.margen_operativo)}</strong></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Equipo &amp; Catálogo</div>
      <div class="kpi-value">${r.empleados_activos || 0} <small style="font-size:0.9rem;color:var(--text-muted);">colaboradores</small></div>
      <div class="kpi-sub">Nómina: ${formatMoney(r.nomina_mensual)} · ${r.servicios_activos || 0} servicios/prod.</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Marketing &amp; Finanzas</div>
      <div class="kpi-value">${r.campanas_activas || 0} <small style="font-size:0.9rem;color:var(--text-muted);">campañas activas</small></div>
      <div class="kpi-sub">${r.leads_totales || 0} leads · Flujo neto: <strong>${formatMoney(r.flujo_neto_global)}</strong></div>
    </div>
  `;

  renderJaguaresBanner(res.venta_destacada_jaguares, 'dashboard-jaguares-card', false);

  const totalBruto = Number(r.total_ventas_bruto || 0);
  const totalCobrado = Number(r.total_cobrado || 0);
  const pct = totalBruto > 0 ? Math.round((totalCobrado / totalBruto) * 100) : 0;
  document.getElementById('collection-rate-badge').textContent = `${pct}% cobrado`;
  document.getElementById('collection-bar-fill').style.width = `${pct}%`;
  document.getElementById('collection-legend').innerHTML = `
    <span>Cobrado: <strong>${formatMoney(totalCobrado)}</strong></span>
    <span>Pendiente: <strong>${formatMoney(r.saldo_pendiente)}</strong></span>
  `;

  const recentTbody = document.getElementById('dashboard-recent-sales');
  recentTbody.innerHTML =
    res.ultimas_ventas.length === 0
      ? '<tr><td colspan="4" class="empty-state">Sin ventas registradas.</td></tr>'
      : res.ultimas_ventas
          .map(
            (v) => `
          <tr>
            <td>
              <button class="btn btn-sm btn-secondary" data-action="view-cliente" data-id="${v.cliente_id}">
                ${escapeHtml(v.nombre_negocio)}
              </button>
            </td>
            <td>${escapeHtml(v.concepto_o_paquete)}</td>
            <td><strong>${formatMoney(v.monto_total)}</strong></td>
            <td><span class="badge ${badgeClassForStatus(v.estado_pago)}">${escapeHtml(v.estado_pago)}</span></td>
          </tr>
        `
          )
          .join('');

  const renewalsWrap = document.getElementById('dashboard-renewals');
  renewalsWrap.innerHTML =
    res.proximos_vencimientos.length === 0
      ? '<div class="empty-state">No hay vencimientos programados.</div>'
      : res.proximos_vencimientos
          .map(
            (c) => `
          <div class="renewal-item">
            <div>
              <strong>${escapeHtml(c.nombre_negocio)}</strong>
              <small>${escapeHtml(c.nombre_plan || 'Plan personalizado')} · Vence: ${formatDate(c.proximo_vencimiento_pago)}</small>
            </div>
            <div style="text-align:right;">
              <strong>${formatMoney(c.mensualidad_acordada)}</strong>
              <button class="btn btn-secondary btn-sm" style="margin-top:0.25rem;" data-action="view-cliente" data-id="${c.cliente_id}">Ficha</button>
            </div>
          </div>
        `
          )
          .join('');
}

async function loadPlanes() {
  const res = await apiRequest('/api/planes');
  state.planes = res.data;
  renderPlanes();
}

function renderPlanes() {
  const grid = document.getElementById('planes-grid');
  if (state.planes.length === 0) {
    grid.innerHTML = '<div class="empty-state">No hay planes registrados.</div>';
    return;
  }
  grid.innerHTML = state.planes
    .map(
      (p) => `
      <div class="plan-card">
        <div class="plan-card-top">
          <div>
            <strong>${escapeHtml(p.nombre_plan)}</strong>
            <div class="cell-sub">${escapeHtml(p.tipo_cobro)} · Base: ${formatMoney(p.precio_base)}</div>
          </div>
          <div style="display:flex; gap:0.4rem; align-items:center;">
            <span class="badge ${p.activo ? 'badge-success' : 'badge-neutral'}">${p.activo ? 'Activo' : 'Inactivo'}</span>
            <button class="btn btn-secondary btn-sm" data-action="edit-plan" data-id="${p.plan_id}">Editar</button>
          </div>
        </div>
        <p class="cell-sub" style="margin-top:0.5rem;">${escapeHtml(p.descripcion || '')}</p>
      </div>
    `
    )
    .join('');
}

async function loadCompras() {
  const res = await apiRequest('/api/compras');
  state.compras = res.data;
  const tbody = document.getElementById('compras-tbody');
  tbody.innerHTML =
    state.compras.length === 0
      ? '<tr><td colspan="4" class="empty-state">Sin gastos registrados.</td></tr>'
      : state.compras
          .map(
            (g) => `
          <tr>
            <td>
              <div class="cell-main">${escapeHtml(g.concepto_gasto)}</div>
              <div class="cell-sub">${formatDate(g.fecha_gasto)} · ${escapeHtml(g.categoria_gasto || 'Operativo')}</div>
            </td>
            <td>
              <div>${escapeHtml(g.proveedor_nombre)}</div>
              <div class="cell-sub">${escapeHtml(g.cliente_nombre || 'Gasto general de agencia')}</div>
            </td>
            <td>
              <strong>${formatMoney(g.monto)}</strong>
              <div class="cell-sub">${escapeHtml(g.estatus_pago)}</div>
            </td>
            <td>
              <button class="btn btn-danger btn-sm" data-action="delete-compra" data-id="${g.compra_id}">✕</button>
            </td>
          </tr>
        `
          )
          .join('');
}

async function loadClientes() {
  const search = document.getElementById('filter-clientes-search').value.trim();
  const estatus = document.getElementById('filter-clientes-estatus').value;
  const estadoProyecto = document.getElementById('filter-clientes-proyecto').value;

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (estatus) qs.set('estatus', estatus);
  if (estadoProyecto) qs.set('estado_proyecto', estadoProyecto);

  const res = await apiRequest(`/api/clientes?${qs.toString()}`);
  state.clientes = res.data;
  renderClientes();
  populateClienteFilterSelect();
}

function populateClienteFilterSelect() {
  const select = document.getElementById('filter-ventas-cliente');
  const current = select.value;
  select.innerHTML =
    '<option value="">Todos los clientes</option>' +
    state.clientes
      .map((c) => `<option value="${c.cliente_id}">${escapeHtml(c.nombre_negocio)}</option>`)
      .join('');
  if (current) select.value = current;
}

function renderClientes() {
  const tbody = document.getElementById('clientes-tbody');
  if (state.clientes.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No se encontraron clientes con los filtros actuales.</td></tr>';
    return;
  }

  tbody.innerHTML = state.clientes
    .map(
      (c) => `
      <tr>
        <td>
          <div class="cell-main">${escapeHtml(c.nombre_negocio)}</div>
          <div class="cell-sub">${escapeHtml(c.propietario_contacto)} · ${escapeHtml(c.giro_comercial || 'Comercio')}</div>
          <div class="cell-sub">${escapeHtml(c.ciudad_estado || '')} ${c.telefono ? '· ' + escapeHtml(c.telefono) : ''}</div>
        </td>
        <td>
          <div class="cell-main">${escapeHtml(c.nombre_plan || 'Sin plan asignado')}</div>
          <div class="cell-sub">${escapeHtml(c.modalidad_servicio)} · ${formatMoney(c.mensualidad_acordada)}/mes</div>
          <div class="cell-sub">Próx. pago: ${formatDate(c.proximo_vencimiento_pago)}</div>
        </td>
        <td>
          <span class="badge ${badgeClassForStatus(c.estado_proyecto)}">${escapeHtml(c.estado_proyecto)}</span>
          <div class="cell-sub">Resp: ${escapeHtml(c.responsable_asignado || 'Por asignar')}</div>
          ${
            c.url_sitio_o_tienda
              ? `<div class="cell-sub"><a href="${escapeHtml(c.url_sitio_o_tienda)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.url_sitio_o_tienda)}</a></div>`
              : ''
          }
        </td>
        <td>
          <div class="cell-main">${formatMoney(c.total_facturado)}</div>
          <div class="cell-sub">Pagado: ${formatMoney(c.total_pagado)}</div>
          <div class="cell-sub" style="color:${Number(c.saldo_pendiente) > 0 ? '#fcd34d' : '#6ee7b7'};">
            Saldo: ${formatMoney(c.saldo_pendiente)}
          </div>
        </td>
        <td>
          <span class="badge ${badgeClassForStatus(c.estatus_cliente)}">${escapeHtml(c.estatus_cliente)}</span>
        </td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-primary btn-sm" data-action="view-cliente" data-id="${c.cliente_id}">Vista completa</button>
            <button class="btn btn-secondary btn-sm" data-action="edit-cliente" data-id="${c.cliente_id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-action="delete-cliente" data-id="${c.cliente_id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

async function openClienteDetalle(clienteId) {
  state.currentClienteId = Number(clienteId);
  const res = await apiRequest(`/api/clientes/${clienteId}`);
  const { cliente: c, proyectos, ventas, gastos_asociados: gastos, resumen_financiero: rf } = res.data;

  switchView('cliente-detalle');

  document.getElementById('cliente-detalle-actions').innerHTML = `
    <button class="btn btn-secondary" data-action="edit-cliente" data-id="${c.cliente_id}">✎ Editar Cliente</button>
    <button class="btn btn-secondary" data-action="new-proyecto" data-id="${c.cliente_id}">+ Agregar Proyecto/Tienda</button>
    <button class="btn btn-primary" data-action="new-venta-cliente" data-id="${c.cliente_id}">+ Nueva Venta</button>
  `;

  document.getElementById('cliente-detalle-content').innerHTML = `
    <div class="profile-header-card">
      <div class="featured-top">
        <div>
          <span class="featured-tag">${escapeHtml(c.giro_comercial || 'Cliente NovaShop IA')} · ID #${c.cliente_id}</span>
          <h2 style="margin:0 0 0.35rem;">${escapeHtml(c.nombre_negocio)}</h2>
          <p class="cell-sub">Contacto principal: <strong>${escapeHtml(c.propietario_contacto)}</strong> · ${escapeHtml(c.ciudad_estado || 'Sin ciudad')}</p>
        </div>
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
          <span class="badge ${badgeClassForStatus(c.estatus_cliente)}">Cliente: ${escapeHtml(c.estatus_cliente)}</span>
          <span class="badge ${badgeClassForStatus(c.estado_proyecto)}">Proyecto: ${escapeHtml(c.estado_proyecto)}</span>
          <span class="badge ${badgeClassForStatus(rf.estatus_pago_global)}">${escapeHtml(rf.estatus_pago_global)}</span>
        </div>
      </div>

      <div class="kpi-grid" style="margin-top:1rem; margin-bottom:0;">
        <div class="kpi-card">
          <div class="kpi-label">Total Facturado</div>
          <div class="kpi-value">${formatMoney(rf.total_facturado)}</div>
          <div class="kpi-sub">${rf.total_ventas} ventas asociadas</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Pagado</div>
          <div class="kpi-value" style="color:var(--success);">${formatMoney(rf.total_pagado)}</div>
          <div class="kpi-sub">Mensualidad acordada: ${formatMoney(c.mensualidad_acordada)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Saldo Pendiente</div>
          <div class="kpi-value" style="color:${rf.saldo_pendiente > 0 ? '#fcd34d' : 'var(--success)'};">${formatMoney(rf.saldo_pendiente)}</div>
          <div class="kpi-sub">Próx. vencimiento: ${formatDate(c.proximo_vencimiento_pago)}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Gastos Directos Proveedores</div>
          <div class="kpi-value">${formatMoney(rf.total_gastos_asociados)}</div>
          <div class="kpi-sub">Margen neto cliente: ${formatMoney(rf.total_pagado - rf.total_gastos_asociados)}</div>
        </div>
      </div>
    </div>

    <div class="profile-grid">
      <div class="panel">
        <div class="panel-header"><h3>Datos Generales y Contacto</h3></div>
        <div class="info-list">
          <div class="info-row"><span>Propietario / Contacto</span><strong>${escapeHtml(c.propietario_contacto)}</strong></div>
          <div class="info-row"><span>Giro comercial</span><strong>${escapeHtml(c.giro_comercial || '—')}</strong></div>
          <div class="info-row"><span>Teléfono</span><strong>${escapeHtml(c.telefono || '—')}</strong></div>
          <div class="info-row"><span>Email</span><strong>${escapeHtml(c.email || '—')}</strong></div>
          <div class="info-row"><span>Ciudad / Estado</span><strong>${escapeHtml(c.ciudad_estado || '—')}</strong></div>
          <div class="info-row"><span>Dirección</span><strong>${escapeHtml(c.direccion || '—')}</strong></div>
          <div class="info-row"><span>Observaciones</span><span>${escapeHtml(c.observaciones_generales || 'Sin observaciones')}</span></div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-header"><h3>Plan Comercial y Activos Digitales</h3></div>
        <div class="info-list">
          <div class="info-row"><span>Plan contratado</span><strong>${escapeHtml(c.nombre_plan || 'Personalizado')}</strong></div>
          <div class="info-row"><span>Modalidad</span><strong>${escapeHtml(c.modalidad_servicio)}</strong></div>
          <div class="info-row"><span>Mensualidad acordada</span><strong>${formatMoney(c.mensualidad_acordada)}</strong></div>
          <div class="info-row"><span>Fecha de alta</span><strong>${formatDate(c.fecha_alta)}</strong></div>
          <div class="info-row"><span>Próximo vencimiento</span><strong>${formatDate(c.proximo_vencimiento_pago)}</strong></div>
          <div class="info-row"><span>Responsable asignado</span><strong>${escapeHtml(c.responsable_asignado || '—')}</strong></div>
          <div class="info-row">
            <span>Sitio / Tienda URL</span>
            <strong>${c.url_sitio_o_tienda ? `<a href="${escapeHtml(c.url_sitio_o_tienda)}" target="_blank" rel="noopener noreferrer">${escapeHtml(c.url_sitio_o_tienda)}</a>` : 'Pendiente de publicar'}</strong>
          </div>
        </div>
      </div>
    </div>

    <div class="panel" style="margin-bottom:1.25rem;">
      <div class="panel-header">
        <h3>Tiendas y Proyectos Digitales Vinculados (${proyectos.length})</h3>
      </div>
      ${
        proyectos.length === 0
          ? '<div class="empty-state">No hay proyectos registrados en tiendas_proyectos aún.</div>'
          : `<div class="featured-components" style="margin-top:0;">
              ${proyectos
                .map(
                  (pr) => `
                <div class="component-pill">
                  <strong>
                    <span>${escapeHtml(pr.nombre_proyecto)}</span>
                    <span class="badge ${badgeClassForStatus(pr.estado_proyecto)}">${escapeHtml(pr.estado_proyecto)}</span>
                  </strong>
                  <p>${escapeHtml(pr.tipo_solucion)} · Catálogo IA: ${pr.catalogo_ia_activo ? 'Activo' : 'No'}</p>
                  ${pr.url_produccion ? `<p style="margin-top:0.25rem;"><a href="${escapeHtml(pr.url_produccion)}" target="_blank" rel="noopener noreferrer">${escapeHtml(pr.url_produccion)}</a></p>` : ''}
                  ${pr.notas_tecnicas ? `<p style="margin-top:0.25rem;">${escapeHtml(pr.notas_tecnicas)}</p>` : ''}
                </div>
              `
                )
                .join('')}
            </div>`
      }
    </div>

    <div class="panel" style="margin-bottom:1.25rem;">
      <div class="panel-header">
        <h3>Historial de Ventas y Servicios (${ventas.length})</h3>
      </div>
      ${
        ventas.length === 0
          ? '<div class="empty-state">Este cliente aún no tiene ventas registradas.</div>'
          : `<div class="table-responsive">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Concepto / Componentes</th>
                    <th>Tipo &amp; Método</th>
                    <th>Total / Pagado / Saldo</th>
                    <th>Estado</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  ${ventas
                    .map(
                      (v) => `
                    <tr>
                      <td>${formatDate(v.fecha_venta)}</td>
                      <td>
                        <div class="cell-main">${escapeHtml(v.concepto_o_paquete)}</div>
                        <div class="cell-sub">${escapeHtml(v.descripcion_alcance || '')}</div>
                        ${
                          (v.detalles || []).length > 0
                            ? `<div style="display:flex; gap:0.35rem; flex-wrap:wrap; margin-top:0.4rem;">
                                ${v.detalles
                                  .map(
                                    (d) =>
                                      `<span class="badge badge-info">${escapeHtml(d.componente)}: ${formatMoney(d.subtotal)}</span>`
                                  )
                                  .join('')}
                              </div>`
                            : ''
                        }
                      </td>
                      <td>
                        <div>${escapeHtml(v.tipo_venta)}</div>
                        <div class="cell-sub">${escapeHtml(v.metodo_pago)}</div>
                      </td>
                      <td>
                        <div class="cell-main">${formatMoney(v.monto_total)}</div>
                        <div class="cell-sub">Pagado: ${formatMoney(v.anticipo_pagado)}</div>
                        <div class="cell-sub">Saldo: ${formatMoney(v.saldo_pendiente)}</div>
                      </td>
                      <td><span class="badge ${badgeClassForStatus(v.estado_pago)}">${escapeHtml(v.estado_pago)}</span></td>
                      <td><button class="btn btn-secondary btn-sm" data-action="edit-venta" data-id="${v.venta_id}">Editar</button></td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
      }
    </div>

    <div class="panel">
      <div class="panel-header"><h3>Costos / Compras a Proveedores Asignadas (${gastos.length})</h3></div>
      ${
        gastos.length === 0
          ? '<div class="empty-state">Sin gastos directos registrados para este cliente.</div>'
          : `<div class="table-responsive">
              <table class="data-table compact">
                <thead><tr><th>Fecha</th><th>Proveedor</th><th>Concepto</th><th>Monto</th></tr></thead>
                <tbody>
                  ${gastos
                    .map(
                      (g) => `
                    <tr>
                      <td>${formatDate(g.fecha_gasto)}</td>
                      <td>${escapeHtml(g.proveedor_nombre)}</td>
                      <td>${escapeHtml(g.concepto_gasto)}</td>
                      <td><strong>${formatMoney(g.monto)}</strong></td>
                    </tr>
                  `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>`
      }
    </div>
  `;
}

async function loadVentas() {
  const search = document.getElementById('filter-ventas-search').value.trim();
  const estado = document.getElementById('filter-ventas-estado').value;
  const clienteId = document.getElementById('filter-ventas-cliente').value;
  const tipo = document.getElementById('filter-ventas-tipo').value;

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (estado) qs.set('estado_pago', estado);
  if (clienteId) qs.set('cliente_id', clienteId);
  if (tipo) qs.set('tipo_venta', tipo);

  const res = await apiRequest(`/api/ventas?${qs.toString()}`);
  state.ventas = res.data;
  renderVentas();
}

function renderVentas() {
  const jaguaresSale = state.ventas.find(
    (v) =>
      String(v.nombre_negocio || '').toLowerCase().includes('jaguares') ||
      String(v.concepto_o_paquete || '').toLowerCase().includes('jaguares')
  );
  renderJaguaresBanner(jaguaresSale || state.dashboard?.venta_destacada_jaguares, 'ventas-jaguares-banner', true);

  const tbody = document.getElementById('ventas-tbody');
  if (state.ventas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No hay ventas que coincidan con los filtros.</td></tr>';
    return;
  }

  tbody.innerHTML = state.ventas
    .map(
      (v) => `
      <tr>
        <td>
          <div class="cell-main">#${v.venta_id}</div>
          <div class="cell-sub">${formatDate(v.fecha_venta)}</div>
        </td>
        <td>
          <button class="btn btn-secondary btn-sm" data-action="view-cliente" data-id="${v.cliente_id}">
            ${escapeHtml(v.nombre_negocio)}
          </button>
          <div class="cell-sub">${escapeHtml(v.propietario_contacto || '')}</div>
        </td>
        <td>
          <div class="cell-main">${escapeHtml(v.concepto_o_paquete)}</div>
          <div class="cell-sub">${escapeHtml(v.descripcion_alcance || '')}</div>
          ${
            (v.detalles || []).length > 0
              ? `<div style="display:flex; gap:0.35rem; flex-wrap:wrap; margin-top:0.4rem;">
                  ${v.detalles
                    .map(
                      (d) =>
                        `<span class="badge badge-info">${escapeHtml(d.componente)} (${formatMoney(d.subtotal)})</span>`
                    )
                    .join('')}
                </div>`
              : ''
          }
        </td>
        <td>
          <div>${escapeHtml(v.tipo_venta)}</div>
          <div class="cell-sub">${escapeHtml(v.metodo_pago)}</div>
        </td>
        <td>
          <div class="cell-main">${formatMoney(v.monto_total)}</div>
          <div class="cell-sub">Cobrado: ${formatMoney(v.anticipo_pagado)}</div>
          <div class="cell-sub" style="color:${Number(v.saldo_pendiente) > 0 ? '#fcd34d' : '#6ee7b7'};">
            Saldo: ${formatMoney(v.saldo_pendiente)}
          </div>
        </td>
        <td><span class="badge ${badgeClassForStatus(v.estado_pago)}">${escapeHtml(v.estado_pago)}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm" data-action="edit-venta" data-id="${v.venta_id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-action="delete-venta" data-id="${v.venta_id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

async function loadProveedores() {
  const search = document.getElementById('filter-proveedores-search').value.trim();
  const categoria = document.getElementById('filter-proveedores-categoria').value;
  const estatus = document.getElementById('filter-proveedores-estatus').value;

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (categoria) qs.set('categoria', categoria);
  if (estatus) qs.set('estatus', estatus);

  const res = await apiRequest(`/api/proveedores?${qs.toString()}`);
  state.proveedores = res.data;
  renderProveedores();
}

function renderProveedores() {
  const tbody = document.getElementById('proveedores-tbody');
  if (state.proveedores.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No se encontraron proveedores.</td></tr>';
    return;
  }

  tbody.innerHTML = state.proveedores
    .map(
      (p) => `
      <tr>
        <td>
          <div class="cell-main">${escapeHtml(p.nombre_empresa)}</div>
          <div class="cell-sub">${escapeHtml(p.contacto_nombre || 'Sin contacto')} ${p.telefono ? '· ' + escapeHtml(p.telefono) : ''}</div>
          <div class="cell-sub">${escapeHtml(p.email || '')}</div>
        </td>
        <td><span class="badge badge-info">${escapeHtml(p.categoria_servicio)}</span></td>
        <td>
          <div class="cell-main">${escapeHtml(p.condiciones_pago)}</div>
          <div class="cell-sub">Ref: ${formatMoney(p.costo_referencia)}</div>
          <div class="cell-sub">${escapeHtml(p.notas || '')}</div>
        </td>
        <td><strong>${formatMoney(p.total_gastado)}</strong></td>
        <td><span class="badge ${badgeClassForStatus(p.estatus)}">${escapeHtml(p.estatus)}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm" data-action="view-proveedor" data-id="${p.proveedor_id}">Historial</button>
            <button class="btn btn-secondary btn-sm" data-action="edit-proveedor" data-id="${p.proveedor_id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-action="delete-proveedor" data-id="${p.proveedor_id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

/* ==================== MODALES CRUD ==================== */

function openProveedorModal(existing = null) {
  const isEdit = Boolean(existing);
  const p = existing || {
    nombre_empresa: '',
    contacto_nombre: '',
    telefono: '',
    email: '',
    categoria_servicio: 'Hosting/Dominios',
    condiciones_pago: 'Mensual',
    costo_referencia: 0,
    estatus: 'Activo',
    notas: '',
  };

  const categorias = [
    'Hosting/Dominios',
    'Herramientas IA',
    'Publicidad/Marketing',
    'Pasarelas de Pago',
    'Diseño/Desarrollo',
    'Insumos',
  ];
  const condiciones = ['Mensual', 'Por proyecto', 'Contado', 'Crédito 15 días'];
  const estatusOpts = ['Activo', 'En evaluación', 'Inactivo'];

  openModal(
    isEdit ? `Editar Proveedor: ${p.nombre_empresa}` : 'Nuevo Proveedor',
    `
    <form id="form-proveedor" class="form-grid">
      <div class="form-field full">
        <label>Nombre de la empresa *</label>
        <input class="input" name="nombre_empresa" required value="${escapeHtml(p.nombre_empresa)}" />
      </div>
      <div class="form-field">
        <label>Contacto</label>
        <input class="input" name="contacto_nombre" value="${escapeHtml(p.contacto_nombre || '')}" />
      </div>
      <div class="form-field">
        <label>Teléfono</label>
        <input class="input" name="telefono" value="${escapeHtml(p.telefono || '')}" />
      </div>
      <div class="form-field">
        <label>Email</label>
        <input class="input" type="email" name="email" value="${escapeHtml(p.email || '')}" />
      </div>
      <div class="form-field">
        <label>Categoría de servicio</label>
        <select class="select" name="categoria_servicio">
          ${categorias.map((c) => `<option value="${c}" ${p.categoria_servicio === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Condiciones de pago</label>
        <select class="select" name="condiciones_pago">
          ${condiciones.map((c) => `<option value="${c}" ${p.condiciones_pago === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Costo de referencia (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="costo_referencia" value="${Number(p.costo_referencia || 0)}" />
      </div>
      <div class="form-field">
        <label>Estatus</label>
        <select class="select" name="estatus">
          ${estatusOpts.map((e) => `<option value="${e}" ${p.estatus === e ? 'selected' : ''}>${e}</option>`).join('')}
        </select>
      </div>
      <div class="form-field full">
        <label>Notas</label>
        <textarea name="notas" rows="3">${escapeHtml(p.notas || '')}</textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Crear proveedor'}</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-proveedor').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          if (isEdit) {
            await apiRequest(`/api/proveedores/${p.proveedor_id}`, {
              method: 'PUT',
              body: JSON.stringify(data),
            });
            showToast('Proveedor actualizado correctamente');
          } else {
            await apiRequest('/api/proveedores', {
              method: 'POST',
              body: JSON.stringify(data),
            });
            showToast('Proveedor registrado correctamente');
          }
          closeModal();
          await Promise.all([loadProveedores(), loadDashboard()]);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function openClienteModal(existing = null) {
  const isEdit = Boolean(existing);
  const today = new Date().toISOString().slice(0, 10);
  const c = existing || {
    nombre_negocio: '',
    propietario_contacto: '',
    giro_comercial: '',
    telefono: '',
    email: '',
    ciudad_estado: '',
    direccion: '',
    plan_id: state.planes[0]?.plan_id || '',
    modalidad_servicio: 'Suscripción mensual',
    mensualidad_acordada: 0,
    estatus_cliente: 'Activo',
    fecha_alta: today,
    proximo_vencimiento_pago: '',
    url_sitio_o_tienda: '',
    estado_proyecto: 'En levantamiento',
    responsable_asignado: '',
    observaciones_generales: '',
  };

  openModal(
    isEdit ? `Editar Cliente: ${c.nombre_negocio}` : 'Nuevo Cliente',
    `
    <form id="form-cliente" class="form-grid">
      <div class="form-field">
        <label>Nombre del negocio / club *</label>
        <input class="input" name="nombre_negocio" required value="${escapeHtml(c.nombre_negocio)}" />
      </div>
      <div class="form-field">
        <label>Propietario / Contacto *</label>
        <input class="input" name="propietario_contacto" required value="${escapeHtml(c.propietario_contacto)}" />
      </div>
      <div class="form-field">
        <label>Giro comercial</label>
        <input class="input" name="giro_comercial" placeholder="Ej. Boutique, Club deportivo, Ferretería" value="${escapeHtml(c.giro_comercial || '')}" />
      </div>
      <div class="form-field">
        <label>Teléfono</label>
        <input class="input" name="telefono" value="${escapeHtml(c.telefono || '')}" />
      </div>
      <div class="form-field">
        <label>Email</label>
        <input class="input" type="email" name="email" value="${escapeHtml(c.email || '')}" />
      </div>
      <div class="form-field">
        <label>Ciudad / Estado</label>
        <input class="input" name="ciudad_estado" value="${escapeHtml(c.ciudad_estado || '')}" />
      </div>
      <div class="form-field full">
        <label>Dirección</label>
        <input class="input" name="direccion" value="${escapeHtml(c.direccion || '')}" />
      </div>
      <div class="form-field">
        <label>Plan o paquete</label>
        <select class="select" name="plan_id">
          <option value="">Sin plan fijo / Personalizado</option>
          ${state.planes
            .map((p) => `<option value="${p.plan_id}" ${Number(c.plan_id) === p.plan_id ? 'selected' : ''}>${escapeHtml(p.nombre_plan)} (${formatMoney(p.precio_base)})</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Modalidad de servicio</label>
        <select class="select" name="modalidad_servicio">
          ${['Pago único', 'Suscripción mensual', 'Híbrido']
            .map((m) => `<option value="${m}" ${c.modalidad_servicio === m ? 'selected' : ''}>${m}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Mensualidad acordada (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="mensualidad_acordada" value="${Number(c.mensualidad_acordada || 0)}" />
      </div>
      <div class="form-field">
        <label>Estatus del cliente</label>
        <select class="select" name="estatus_cliente">
          ${['Prospecto', 'Activo', 'Pausado', 'Finalizado']
            .map((e) => `<option value="${e}" ${c.estatus_cliente === e ? 'selected' : ''}>${e}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Fecha de alta</label>
        <input class="input" type="date" name="fecha_alta" value="${escapeHtml((c.fecha_alta || today).slice(0, 10))}" />
      </div>
      <div class="form-field">
        <label>Próximo vencimiento de pago</label>
        <input class="input" type="date" name="proximo_vencimiento_pago" value="${escapeHtml((c.proximo_vencimiento_pago || '').slice(0, 10))}" />
      </div>
      <div class="form-field">
        <label>Estado del proyecto</label>
        <select class="select" name="estado_proyecto">
          ${['En levantamiento', 'En desarrollo/IA', 'Publicado', 'En mantenimiento']
            .map((ep) => `<option value="${ep}" ${c.estado_proyecto === ep ? 'selected' : ''}>${ep}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Responsable asignado</label>
        <input class="input" name="responsable_asignado" value="${escapeHtml(c.responsable_asignado || '')}" />
      </div>
      <div class="form-field full">
        <label>URL sitio web o tienda</label>
        <input class="input" name="url_sitio_o_tienda" placeholder="https://..." value="${escapeHtml(c.url_sitio_o_tienda || '')}" />
      </div>
      <div class="form-field full">
        <label>Observaciones generales</label>
        <textarea name="observaciones_generales" rows="3">${escapeHtml(c.observaciones_generales || '')}</textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Crear cliente'}</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-cliente').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          if (isEdit) {
            await apiRequest(`/api/clientes/${c.cliente_id}`, {
              method: 'PUT',
              body: JSON.stringify(data),
            });
            showToast('Cliente actualizado correctamente');
          } else {
            await apiRequest('/api/clientes', {
              method: 'POST',
              body: JSON.stringify(data),
            });
            showToast('Cliente creado correctamente');
          }
          closeModal();
          await Promise.all([loadClientes(), loadDashboard()]);
          if (state.currentView === 'cliente-detalle' && state.currentClienteId) {
            await openClienteDetalle(state.currentClienteId);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function openProyectoModal(clienteId) {
  openModal(
    'Agregar Proyecto / Tienda Digital',
    `
    <form id="form-proyecto" class="form-grid">
      <div class="form-field full">
        <label>Nombre del proyecto *</label>
        <input class="input" name="nombre_proyecto" required placeholder="Ej. Catálogo IA + Tienda Web" />
      </div>
      <div class="form-field">
        <label>Tipo de solución</label>
        <select class="select" name="tipo_solucion">
          <option value="Tienda E-commerce">Tienda E-commerce</option>
          <option value="Página Web">Página Web</option>
          <option value="Catálogo IA">Catálogo IA</option>
          <option value="Base de Datos / Sistema">Base de Datos / Sistema</option>
          <option value="Campaña Digital">Campaña Digital</option>
        </select>
      </div>
      <div class="form-field">
        <label>Estado del proyecto</label>
        <select class="select" name="estado_proyecto">
          <option value="En levantamiento">En levantamiento</option>
          <option value="En desarrollo/IA">En desarrollo/IA</option>
          <option value="Publicado">Publicado</option>
          <option value="En mantenimiento">En mantenimiento</option>
        </select>
      </div>
      <div class="form-field">
        <label>URL de producción</label>
        <input class="input" name="url_produccion" placeholder="https://..." />
      </div>
      <div class="form-field">
        <label>Responsable asignado</label>
        <input class="input" name="responsable_asignado" />
      </div>
      <div class="form-field full">
        <label style="display:flex; gap:0.5rem; align-items:center;">
          <input type="checkbox" name="catalogo_ia_activo" value="1" />
          <span>Incluye gestión de catálogo con IA</span>
        </label>
      </div>
      <div class="form-field full">
        <label>Notas técnicas</label>
        <textarea name="notas_tecnicas" rows="3"></textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">Guardar proyecto</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-proyecto').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(ev.target);
        const data = Object.fromEntries(fd.entries());
        data.catalogo_ia_activo = fd.get('catalogo_ia_activo') === '1';
        try {
          await apiRequest(`/api/clientes/${clienteId}/proyectos`, {
            method: 'POST',
            body: JSON.stringify(data),
          });
          showToast('Proyecto digital agregado');
          closeModal();
          await openClienteDetalle(clienteId);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function openVentaModal(existing = null, preselectedClienteId = null) {
  const isEdit = Boolean(existing);
  const today = new Date().toISOString().slice(0, 10);
  const v = existing || {
    cliente_id: preselectedClienteId || state.clientes[0]?.cliente_id || '',
    plan_id: '',
    concepto_o_paquete: '',
    descripcion_alcance: '',
    tipo_venta: 'Proyecto inicial',
    monto_total: 0,
    anticipo_pagado: 0,
    metodo_pago: 'Transferencia',
    estado_pago: 'Pendiente',
    fecha_venta: today,
    fecha_entrega_estimada: '',
    detalles: [{ componente: '', descripcion_componente: '', cantidad: 1, precio_unitario: 0 }],
  };

  const detallesIniciales =
    v.detalles && v.detalles.length > 0
      ? v.detalles
      : [{ componente: '', descripcion_componente: '', cantidad: 1, precio_unitario: 0 }];

  openModal(
    isEdit ? `Editar Venta #${v.venta_id}` : 'Registrar Nueva Venta',
    `
    <form id="form-venta" class="form-grid">
      <div class="form-field">
        <label>Cliente *</label>
        <select class="select" name="cliente_id" required>
          <option value="">Seleccionar cliente...</option>
          ${state.clientes
            .map(
              (c) =>
                `<option value="${c.cliente_id}" ${Number(v.cliente_id) === c.cliente_id ? 'selected' : ''}>${escapeHtml(c.nombre_negocio)}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Plan asociado (opcional)</label>
        <select class="select" name="plan_id">
          <option value="">Paquete personalizado</option>
          ${state.planes
            .map(
              (p) =>
                `<option value="${p.plan_id}" ${Number(v.plan_id) === p.plan_id ? 'selected' : ''}>${escapeHtml(p.nombre_plan)}</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="form-field full">
        <label>Concepto o paquete *</label>
        <input class="input" name="concepto_o_paquete" required placeholder="Ej. Publicidad, Base de Datos y Página web..." value="${escapeHtml(v.concepto_o_paquete)}" />
      </div>
      <div class="form-field full">
        <label>Descripción / Alcance</label>
        <textarea name="descripcion_alcance" rows="2">${escapeHtml(v.descripcion_alcance || '')}</textarea>
      </div>
      <div class="form-field">
        <label>Tipo de venta</label>
        <select class="select" name="tipo_venta">
          ${['Proyecto inicial', 'Mensualidad/Mantenimiento', 'Servicio adicional']
            .map((t) => `<option value="${t}" ${v.tipo_venta === t ? 'selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Método de pago</label>
        <select class="select" name="metodo_pago">
          ${['Transferencia', 'Efectivo', 'Tarjeta', 'Mercado Pago/Stripe']
            .map((m) => `<option value="${m}" ${v.metodo_pago === m ? 'selected' : ''}>${m}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Monto total (MXN) *</label>
        <input class="input" type="number" step="0.01" min="0" name="monto_total" id="venta-monto-total" required value="${Number(v.monto_total || 0)}" />
      </div>
      <div class="form-field">
        <label>Anticipo / Monto pagado (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="anticipo_pagado" id="venta-anticipo" value="${Number(v.anticipo_pagado || 0)}" />
      </div>
      <div class="form-field">
        <label>Estado de pago</label>
        <select class="select" name="estado_pago">
          ${['Pagado', 'Parcial/Anticipo', 'Pendiente', 'Cancelado']
            .map((e) => `<option value="${e}" ${v.estado_pago === e ? 'selected' : ''}>${e}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Saldo pendiente calculado</label>
        <input class="input" id="venta-saldo-preview" readonly value="${formatMoney(Math.max((v.monto_total || 0) - (v.anticipo_pagado || 0), 0))}" />
      </div>
      <div class="form-field">
        <label>Fecha de venta</label>
        <input class="input" type="date" name="fecha_venta" value="${escapeHtml(String(v.fecha_venta || today).slice(0, 10))}" />
      </div>
      <div class="form-field">
        <label>Fecha entrega estimada</label>
        <input class="input" type="date" name="fecha_entrega_estimada" value="${escapeHtml(String(v.fecha_entrega_estimada || '').slice(0, 10))}" />
      </div>

      <div class="form-field full detail-items-box">
        <div class="panel-header" style="margin-bottom:0.6rem;">
          <label>Desglose de componentes (detalle_ventas)</label>
          <button type="button" class="btn btn-secondary btn-sm" id="btn-add-detalle">+ Agregar componente</button>
        </div>
        <div id="venta-detalles-rows"></div>
      </div>

      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Registrar venta'}</button>
      </div>
    </form>
  `,
    (body) => {
      const rowsContainer = body.querySelector('#venta-detalles-rows');
      const totalInput = body.querySelector('#venta-monto-total');
      const anticipoInput = body.querySelector('#venta-anticipo');
      const saldoPreview = body.querySelector('#venta-saldo-preview');

      function updateSaldoPreview() {
        const t = Number(totalInput.value || 0);
        const a = Number(anticipoInput.value || 0);
        saldoPreview.value = formatMoney(Math.max(t - a, 0));
      }

      function syncTotalFromItems() {
        const rows = [...rowsContainer.querySelectorAll('.detail-item-row')];
        let sum = 0;
        let hasPrice = false;
        rows.forEach((row) => {
          const qty = Number(row.querySelector('[data-field="cantidad"]').value || 1);
          const price = Number(row.querySelector('[data-field="precio_unitario"]').value || 0);
          if (price > 0) hasPrice = true;
          sum += qty * price;
        });
        if (hasPrice) {
          totalInput.value = sum.toFixed(2);
          updateSaldoPreview();
        }
      }

      function addDetailRow(item = { componente: '', descripcion_componente: '', cantidad: 1, precio_unitario: 0 }) {
        const div = document.createElement('div');
        div.className = 'detail-item-row';
        div.innerHTML = `
          <input class="input" data-field="componente" placeholder="Componente (ej. Publicidad)" value="${escapeHtml(item.componente || '')}" />
          <input class="input" data-field="descripcion_componente" placeholder="Descripción breve" value="${escapeHtml(item.descripcion_componente || '')}" />
          <input class="input" type="number" min="1" data-field="cantidad" value="${Number(item.cantidad || 1)}" />
          <input class="input" type="number" step="0.01" min="0" data-field="precio_unitario" value="${Number(item.precio_unitario || 0)}" />
          <button type="button" class="btn btn-danger btn-sm" data-remove-row>✕</button>
        `;
        div.querySelector('[data-remove-row]').addEventListener('click', () => {
          div.remove();
          syncTotalFromItems();
        });
        div.querySelectorAll('[data-field="cantidad"], [data-field="precio_unitario"]').forEach((el) => {
          el.addEventListener('input', syncTotalFromItems);
        });
        rowsContainer.appendChild(div);
      }

      detallesIniciales.forEach(addDetailRow);
      body.querySelector('#btn-add-detalle').addEventListener('click', () => addDetailRow());
      totalInput.addEventListener('input', updateSaldoPreview);
      anticipoInput.addEventListener('input', updateSaldoPreview);

      body.querySelector('#form-venta').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const formData = Object.fromEntries(new FormData(ev.target).entries());
        const detalles = [...rowsContainer.querySelectorAll('.detail-item-row')]
          .map((row) => ({
            componente: row.querySelector('[data-field="componente"]').value.trim(),
            descripcion_componente: row.querySelector('[data-field="descripcion_componente"]').value.trim(),
            cantidad: Number(row.querySelector('[data-field="cantidad"]').value || 1),
            precio_unitario: Number(row.querySelector('[data-field="precio_unitario"]').value || 0),
          }))
          .filter((d) => d.componente !== '');

        const payload = { ...formData, detalles };
        try {
          if (isEdit) {
            await apiRequest(`/api/ventas/${v.venta_id}`, {
              method: 'PUT',
              body: JSON.stringify(payload),
            });
            showToast('Venta actualizada correctamente');
          } else {
            await apiRequest('/api/ventas', {
              method: 'POST',
              body: JSON.stringify(payload),
            });
            showToast('Venta registrada correctamente');
          }
          closeModal();
          await Promise.all([loadVentas(), loadClientes(), loadDashboard()]);
          if (state.currentView === 'cliente-detalle' && state.currentClienteId) {
            await openClienteDetalle(state.currentClienteId);
          }
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function openPlanModal(existing = null) {
  const isEdit = Boolean(existing);
  const p = existing || { nombre_plan: '', tipo_cobro: 'Suscripción mensual', precio_base: 0, descripcion: '', activo: 1 };

  openModal(
    isEdit ? `Editar Plan: ${p.nombre_plan}` : 'Nuevo Plan / Servicio',
    `
    <form id="form-plan" class="form-grid">
      <div class="form-field full">
        <label>Nombre del plan *</label>
        <input class="input" name="nombre_plan" required value="${escapeHtml(p.nombre_plan)}" />
      </div>
      <div class="form-field">
        <label>Tipo de cobro</label>
        <select class="select" name="tipo_cobro">
          ${['Pago único', 'Suscripción mensual', 'Híbrido']
            .map((t) => `<option value="${t}" ${p.tipo_cobro === t ? 'selected' : ''}>${t}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Precio base (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="precio_base" value="${Number(p.precio_base || 0)}" />
      </div>
      <div class="form-field full">
        <label>Descripción</label>
        <textarea name="descripcion" rows="3">${escapeHtml(p.descripcion || '')}</textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar plan' : 'Crear plan'}</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-plan').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          if (isEdit) {
            await apiRequest(`/api/planes/${p.plan_id}`, { method: 'PUT', body: JSON.stringify(data) });
            showToast('Plan actualizado');
          } else {
            await apiRequest('/api/planes', { method: 'POST', body: JSON.stringify(data) });
            showToast('Plan creado');
          }
          closeModal();
          await loadPlanes();
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

function openCompraModal() {
  const today = new Date().toISOString().slice(0, 10);
  openModal(
    'Registrar Gasto / Pago a Proveedor',
    `
    <form id="form-compra" class="form-grid">
      <div class="form-field">
        <label>Proveedor *</label>
        <select class="select" name="proveedor_id" required>
          <option value="">Seleccionar proveedor...</option>
          ${state.proveedores
            .map((pr) => `<option value="${pr.proveedor_id}">${escapeHtml(pr.nombre_empresa)}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Cliente asociado (opcional)</label>
        <select class="select" name="cliente_id">
          <option value="">Gasto general de agencia</option>
          ${state.clientes
            .map((c) => `<option value="${c.cliente_id}">${escapeHtml(c.nombre_negocio)}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field full">
        <label>Concepto del gasto *</label>
        <input class="input" name="concepto_gasto" required placeholder="Ej. Pauta Meta Ads, Renovación VPS..." />
      </div>
      <div class="form-field">
        <label>Categoría</label>
        <input class="input" name="categoria_gasto" value="Operativo" />
      </div>
      <div class="form-field">
        <label>Monto (MXN) *</label>
        <input class="input" type="number" step="0.01" min="0" name="monto" required />
      </div>
      <div class="form-field">
        <label>Fecha del gasto</label>
        <input class="input" type="date" name="fecha_gasto" value="${today}" />
      </div>
      <div class="form-field">
        <label>Estatus de pago</label>
        <select class="select" name="estatus_pago">
          <option value="Pagado">Pagado</option>
          <option value="Pendiente">Pendiente</option>
        </select>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">Guardar gasto</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-compra').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          await apiRequest('/api/compras', { method: 'POST', body: JSON.stringify(data) });
          showToast('Gasto registrado');
          closeModal();
          await Promise.all([loadCompras(), loadProveedores(), loadFinanzas(), loadDashboard()]);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

/* ==================== HISTORIAL PROVEEDOR ==================== */

async function openProveedorHistorial(proveedorId) {
  const res = await apiRequest(`/api/proveedores/${proveedorId}`);
  const p = res.data;
  const compras = p.compras || [];

  openModal(
    `Proveedor: ${p.nombre_empresa}`,
    `
    <div class="info-list" style="margin-bottom:1rem;">
      <div class="info-row"><span>Contacto</span><strong>${escapeHtml(p.contacto_nombre || '—')}</strong></div>
      <div class="info-row"><span>Categoría</span><strong>${escapeHtml(p.categoria_servicio)}</strong></div>
      <div class="info-row"><span>Condiciones / Ref.</span><strong>${escapeHtml(p.condiciones_pago)} · ${formatMoney(p.costo_referencia)}</strong></div>
      <div class="info-row"><span>Notas</span><span>${escapeHtml(p.notas || '—')}</span></div>
    </div>
    <h4 style="margin:0 0 0.6rem;">Historial de Pagos / Compras (${compras.length})</h4>
    ${
      compras.length === 0
        ? '<div class="empty-state">No hay pagos registrados para este proveedor.</div>'
        : `<div class="table-responsive">
            <table class="data-table compact">
              <thead><tr><th>Fecha</th><th>Concepto</th><th>Cliente</th><th>Monto</th><th>Estatus</th></tr></thead>
              <tbody>
                ${compras
                  .map(
                    (c) => `
                  <tr>
                    <td>${formatDate(c.fecha_gasto)}</td>
                    <td>${escapeHtml(c.concepto_gasto)}</td>
                    <td>${escapeHtml(c.nombre_negocio || 'Agencia')}</td>
                    <td><strong>${formatMoney(c.monto)}</strong></td>
                    <td><span class="badge ${badgeClassForStatus(c.estatus_pago)}">${escapeHtml(c.estatus_pago)}</span></td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>`
    }
    <div class="modal-footer">
      <button type="button" class="btn btn-secondary" data-action="close-modal">Cerrar</button>
    </div>
  `
  );
}

/* ==================== SERVICIOS Y PRODUCTOS ==================== */

async function loadServicios() {
  const search = document.getElementById('filter-servicios-search').value.trim();
  const tipo = document.getElementById('filter-servicios-tipo').value;
  const activo = document.getElementById('filter-servicios-activo').value;

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (tipo) qs.set('tipo', tipo);
  if (activo !== '') qs.set('activo', activo);

  const res = await apiRequest(`/api/servicios?${qs.toString()}`);
  state.servicios = res.data;
  renderServicios();
}

function renderServicios() {
  const tbody = document.getElementById('servicios-tbody');
  if (state.servicios.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No se encontraron servicios o productos.</td></tr>';
    return;
  }

  tbody.innerHTML = state.servicios
    .map(
      (s) => `
      <tr>
        <td>
          <div class="cell-main">${escapeHtml(s.nombre)}</div>
          <div class="cell-sub">${s.codigo_sku ? escapeHtml(s.codigo_sku) + ' · ' : ''}${escapeHtml(s.descripcion || '')}</div>
        </td>
        <td>
          <span class="badge ${badgeClassForStatus(s.tipo)}">${escapeHtml(s.tipo)}</span>
          <div class="cell-sub">${escapeHtml(s.categoria)}</div>
        </td>
        <td>${escapeHtml(s.modalidad_cobro)}</td>
        <td>
          <div class="cell-main">${formatMoney(s.precio_venta)}</div>
          <div class="cell-sub">Costo: ${formatMoney(s.costo_interno)}</div>
          <div class="cell-sub" style="color:#6ee7b7;">Margen: ${formatMoney(s.margen_estimado ?? Number(s.precio_venta) - Number(s.costo_interno))}</div>
        </td>
        <td>
          <div>${Number(s.tiempo_entrega_dias || 0)} días</div>
          <div class="cell-sub">${s.stock_disponible === null || s.stock_disponible === undefined ? 'Digital / Ilimitado' : `Stock: ${s.stock_disponible}`}</div>
        </td>
        <td><span class="badge ${s.activo ? 'badge-success' : 'badge-neutral'}">${s.activo ? 'Activo' : 'Inactivo'}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm" data-action="edit-servicio" data-id="${s.item_id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-action="delete-servicio" data-id="${s.item_id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

function openServicioModal(existing = null) {
  const isEdit = Boolean(existing);
  const s = existing || {
    codigo_sku: '',
    nombre: '',
    tipo: 'Servicio',
    categoria: 'Desarrollo Web',
    modalidad_cobro: 'Pago único',
    precio_venta: 0,
    costo_interno: 0,
    tiempo_entrega_dias: 7,
    stock_disponible: '',
    activo: 1,
    descripcion: '',
  };

  const categorias = [
    'Desarrollo Web',
    'E-Commerce',
    'Inteligencia Artificial',
    'Bases de Datos',
    'Marketing Digital',
    'Infraestructura',
    'Soporte',
  ];

  openModal(
    isEdit ? `Editar: ${s.nombre}` : 'Nuevo Servicio o Producto',
    `
    <form id="form-servicio" class="form-grid">
      <div class="form-field">
        <label>SKU / Código</label>
        <input class="input" name="codigo_sku" placeholder="Ej. SRV-WEB-02" value="${escapeHtml(s.codigo_sku || '')}" />
      </div>
      <div class="form-field">
        <label>Tipo</label>
        <select class="select" name="tipo">
          ${['Servicio', 'Producto', 'Paquete'].map((t) => `<option value="${t}" ${s.tipo === t ? 'selected' : ''}>${t}</option>`).join('')}
        </select>
      </div>
      <div class="form-field full">
        <label>Nombre del servicio o producto *</label>
        <input class="input" name="nombre" required value="${escapeHtml(s.nombre)}" />
      </div>
      <div class="form-field">
        <label>Categoría</label>
        <select class="select" name="categoria">
          ${categorias.map((c) => `<option value="${c}" ${s.categoria === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Modalidad de cobro</label>
        <select class="select" name="modalidad_cobro">
          ${['Pago único', 'Mensual', 'Anual', 'Por unidad'].map((m) => `<option value="${m}" ${s.modalidad_cobro === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Precio de venta (MXN) *</label>
        <input class="input" type="number" step="0.01" min="0" name="precio_venta" required value="${Number(s.precio_venta || 0)}" />
      </div>
      <div class="form-field">
        <label>Costo interno estimado (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="costo_interno" value="${Number(s.costo_interno || 0)}" />
      </div>
      <div class="form-field">
        <label>Tiempo de entrega (días)</label>
        <input class="input" type="number" min="0" name="tiempo_entrega_dias" value="${Number(s.tiempo_entrega_dias ?? 7)}" />
      </div>
      <div class="form-field">
        <label>Stock (vacío = servicio digital ilimitado)</label>
        <input class="input" type="number" min="0" name="stock_disponible" value="${s.stock_disponible ?? ''}" />
      </div>
      <div class="form-field">
        <label>Estado</label>
        <select class="select" name="activo">
          <option value="1" ${s.activo ? 'selected' : ''}>Activo</option>
          <option value="0" ${!s.activo ? 'selected' : ''}>Inactivo</option>
        </select>
      </div>
      <div class="form-field full">
        <label>Descripción / Alcance</label>
        <textarea name="descripcion" rows="3">${escapeHtml(s.descripcion || '')}</textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Crear registro'}</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-servicio').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          if (isEdit) {
            await apiRequest(`/api/servicios/${s.item_id}`, { method: 'PUT', body: JSON.stringify(data) });
            showToast('Servicio/producto actualizado');
          } else {
            await apiRequest('/api/servicios', { method: 'POST', body: JSON.stringify(data) });
            showToast('Servicio/producto agregado');
          }
          closeModal();
          await Promise.all([loadServicios(), loadDashboard()]);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

/* ==================== EMPLEADOS ==================== */

async function loadEmpleados() {
  const search = document.getElementById('filter-empleados-search').value.trim();
  const departamento = document.getElementById('filter-empleados-depto').value;
  const estatus = document.getElementById('filter-empleados-estatus').value;

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (departamento) qs.set('departamento', departamento);
  if (estatus) qs.set('estatus', estatus);

  const res = await apiRequest(`/api/empleados?${qs.toString()}`);
  state.empleados = res.data;
  renderEmpleados(res.resumen);
}

function renderEmpleados(resumen = {}) {
  document.getElementById('empleados-kpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Equipo Activo</div>
      <div class="kpi-value">${resumen.empleados_activos ?? 0} <small style="font-size:0.9rem;color:var(--text-muted);">/ ${resumen.total_empleados ?? 0}</small></div>
      <div class="kpi-sub">Colaboradores registrados</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Nómina Mensual Activa</div>
      <div class="kpi-value">${formatMoney(resumen.nomina_mensual_activa || 0)}</div>
      <div class="kpi-sub">Sueldos base mensuales</div>
    </div>
  `;

  const tbody = document.getElementById('empleados-tbody');
  if (state.empleados.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No se encontraron empleados.</td></tr>';
    return;
  }

  tbody.innerHTML = state.empleados
    .map(
      (e) => `
      <tr>
        <td>
          <div class="cell-main">${escapeHtml(e.nombre_completo)}</div>
          <div class="cell-sub">${escapeHtml(e.email || 'Sin correo')} ${e.telefono ? '· ' + escapeHtml(e.telefono) : ''}</div>
          <div class="cell-sub">Ingreso: ${formatDate(e.fecha_ingreso)}</div>
        </td>
        <td>
          <div class="cell-main">${escapeHtml(e.puesto)}</div>
          <span class="badge badge-info">${escapeHtml(e.departamento)}</span>
          <div class="cell-sub">${escapeHtml(e.habilidades || '')}</div>
        </td>
        <td>
          <div class="cell-main">${formatMoney(e.salario_mensual)}/mes</div>
          <div class="cell-sub">${escapeHtml(e.tipo_contrato)} · Comisión: ${Number(e.comision_porcentaje || 0)}%</div>
        </td>
        <td>
          <div class="cell-sub">${e.clientes_asignados || 0} clientes</div>
          <div class="cell-sub">${e.campanas_asignadas || 0} campañas mkt</div>
        </td>
        <td><span class="badge ${badgeClassForStatus(e.estatus)}">${escapeHtml(e.estatus)}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm" data-action="edit-empleado" data-id="${e.empleado_id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-action="delete-empleado" data-id="${e.empleado_id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

function openEmpleadoModal(existing = null) {
  const isEdit = Boolean(existing);
  const today = new Date().toISOString().slice(0, 10);
  const e = existing || {
    nombre_completo: '',
    puesto: '',
    departamento: 'Desarrollo/Web',
    email: '',
    telefono: '',
    tipo_contrato: 'Tiempo completo',
    salario_mensual: 0,
    comision_porcentaje: 0,
    fecha_ingreso: today,
    estatus: 'Activo',
    habilidades: '',
    notas: '',
  };

  const deptos = ['Desarrollo/Web', 'IA & Datos', 'Marketing', 'Diseño', 'Ventas/Soporte', 'Administración'];
  const contratos = ['Tiempo completo', 'Medio tiempo', 'Por proyecto / Freelance'];

  openModal(
    isEdit ? `Editar Empleado: ${e.nombre_completo}` : 'Nuevo Empleado',
    `
    <form id="form-empleado" class="form-grid">
      <div class="form-field">
        <label>Nombre completo *</label>
        <input class="input" name="nombre_completo" required value="${escapeHtml(e.nombre_completo)}" />
      </div>
      <div class="form-field">
        <label>Puesto *</label>
        <input class="input" name="puesto" required value="${escapeHtml(e.puesto)}" />
      </div>
      <div class="form-field">
        <label>Departamento</label>
        <select class="select" name="departamento">
          ${deptos.map((d) => `<option value="${d}" ${e.departamento === d ? 'selected' : ''}>${d}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Tipo de contrato</label>
        <select class="select" name="tipo_contrato">
          ${contratos.map((c) => `<option value="${c}" ${e.tipo_contrato === c ? 'selected' : ''}>${c}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Email</label>
        <input class="input" type="email" name="email" value="${escapeHtml(e.email || '')}" />
      </div>
      <div class="form-field">
        <label>Teléfono</label>
        <input class="input" name="telefono" value="${escapeHtml(e.telefono || '')}" />
      </div>
      <div class="form-field">
        <label>Salario mensual (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="salario_mensual" value="${Number(e.salario_mensual || 0)}" />
      </div>
      <div class="form-field">
        <label>Comisión (%)</label>
        <input class="input" type="number" step="0.1" min="0" name="comision_porcentaje" value="${Number(e.comision_porcentaje || 0)}" />
      </div>
      <div class="form-field">
        <label>Fecha de ingreso</label>
        <input class="input" type="date" name="fecha_ingreso" value="${escapeHtml(String(e.fecha_ingreso || today).slice(0, 10))}" />
      </div>
      <div class="form-field">
        <label>Estatus</label>
        <select class="select" name="estatus">
          ${['Activo', 'Vacaciones/Permiso', 'Inactivo'].map((s) => `<option value="${s}" ${e.estatus === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
      </div>
      <div class="form-field full">
        <label>Habilidades / Stack</label>
        <input class="input" name="habilidades" placeholder="Ej. Node.js, Meta Ads, Figma..." value="${escapeHtml(e.habilidades || '')}" />
      </div>
      <div class="form-field full">
        <label>Notas</label>
        <textarea name="notas" rows="2">${escapeHtml(e.notas || '')}</textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar cambios' : 'Registrar empleado'}</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-empleado').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          if (isEdit) {
            await apiRequest(`/api/empleados/${e.empleado_id}`, { method: 'PUT', body: JSON.stringify(data) });
            showToast('Empleado actualizado');
          } else {
            await apiRequest('/api/empleados', { method: 'POST', body: JSON.stringify(data) });
            showToast('Empleado registrado');
          }
          closeModal();
          await Promise.all([loadEmpleados(), loadFinanzas(), loadDashboard()]);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

/* ==================== FINANZAS ==================== */

async function loadFinanzas() {
  const search = document.getElementById('filter-finanzas-search').value.trim();
  const tipo = document.getElementById('filter-finanzas-tipo').value;
  const estatus = document.getElementById('filter-finanzas-estatus').value;

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (tipo) qs.set('tipo', tipo);
  if (estatus) qs.set('estatus', estatus);

  const res = await apiRequest(`/api/finanzas?${qs.toString()}`);
  state.finanzas = res.data;
  state.finanzasResumen = res.resumen;
  renderFinanzas();
}

function renderFinanzas() {
  const r = state.finanzasResumen || {};
  document.getElementById('finanzas-kpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Ingresos Totales</div>
      <div class="kpi-value" style="color:var(--success);">${formatMoney(r.ingresos_totales)}</div>
      <div class="kpi-sub">Ventas: ${formatMoney(r.ingresos_ventas)} · Extra: ${formatMoney(r.otros_ingresos)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Egresos Totales</div>
      <div class="kpi-value" style="color:#fca5a5;">${formatMoney(r.egresos_totales)}</div>
      <div class="kpi-sub">Proveedores: ${formatMoney(r.egresos_proveedores)} · Operación: ${formatMoney(r.otros_egresos)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Flujo Neto / Utilidad</div>
      <div class="kpi-value">${formatMoney(r.flujo_neto)}</div>
      <div class="kpi-sub">Nómina mensual ref.: ${formatMoney(r.nomina_mensual_referencia)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Cuentas por Cobrar</div>
      <div class="kpi-value" style="color:#fcd34d;">${formatMoney(r.cuentas_por_cobrar)}</div>
      <div class="kpi-sub">Egresos pendientes: ${formatMoney(r.egresos_pendientes)}</div>
    </div>
  `;

  const tbody = document.getElementById('finanzas-tbody');
  if (state.finanzas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No hay movimientos financieros con estos filtros.</td></tr>';
    return;
  }

  tbody.innerHTML = state.finanzas
    .map(
      (m) => `
      <tr>
        <td>
          <div class="cell-main">${escapeHtml(m.concepto)}</div>
          <div class="cell-sub">${formatDate(m.fecha_movimiento)} ${m.referencia ? '· Ref: ' + escapeHtml(m.referencia) : ''}</div>
        </td>
        <td>
          <span class="badge ${badgeClassForStatus(m.tipo)}">${escapeHtml(m.tipo)}</span>
          <div class="cell-sub">${escapeHtml(m.categoria)} · ${escapeHtml(m.metodo_pago)}</div>
        </td>
        <td>
          <div class="cell-sub">${escapeHtml(m.cliente_nombre || m.proveedor_nombre || m.empleado_nombre || 'General Agencia')}</div>
        </td>
        <td><strong style="color:${m.tipo === 'Ingreso' ? 'var(--success)' : '#fca5a5'};">${m.tipo === 'Ingreso' ? '+' : '-'}${formatMoney(m.monto)}</strong></td>
        <td><span class="badge ${badgeClassForStatus(m.estatus)}">${escapeHtml(m.estatus)}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm" data-action="edit-movimiento" data-id="${m.movimiento_id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-action="delete-movimiento" data-id="${m.movimiento_id}">✕</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

function openMovimientoModal(existing = null) {
  const isEdit = Boolean(existing);
  const today = new Date().toISOString().slice(0, 10);
  const m = existing || {
    tipo: 'Egreso',
    categoria: 'Operación/Oficina',
    concepto: '',
    monto: 0,
    fecha_movimiento: today,
    metodo_pago: 'Transferencia',
    estatus: 'Confirmado',
    cliente_id: '',
    proveedor_id: '',
    empleado_id: '',
    referencia: '',
    notas: '',
  };

  openModal(
    isEdit ? `Editar Movimiento #${m.movimiento_id}` : 'Registrar Movimiento Financiero',
    `
    <form id="form-movimiento" class="form-grid">
      <div class="form-field">
        <label>Tipo *</label>
        <select class="select" name="tipo">
          <option value="Ingreso" ${m.tipo === 'Ingreso' ? 'selected' : ''}>Ingreso</option>
          <option value="Egreso" ${m.tipo === 'Egreso' ? 'selected' : ''}>Egreso</option>
        </select>
      </div>
      <div class="form-field">
        <label>Categoría *</label>
        <input class="input" name="categoria" required placeholder="Ej. Nómina, Capital, Asesoría, Impuestos..." value="${escapeHtml(m.categoria)}" />
      </div>
      <div class="form-field full">
        <label>Concepto *</label>
        <input class="input" name="concepto" required value="${escapeHtml(m.concepto)}" />
      </div>
      <div class="form-field">
        <label>Monto (MXN) *</label>
        <input class="input" type="number" step="0.01" min="0" name="monto" required value="${Number(m.monto || 0)}" />
      </div>
      <div class="form-field">
        <label>Fecha</label>
        <input class="input" type="date" name="fecha_movimiento" value="${escapeHtml(String(m.fecha_movimiento || today).slice(0, 10))}" />
      </div>
      <div class="form-field">
        <label>Método de pago</label>
        <select class="select" name="metodo_pago">
          ${['Transferencia', 'Efectivo', 'Tarjeta', 'Mercado Pago/Stripe']
            .map((mp) => `<option value="${mp}" ${m.metodo_pago === mp ? 'selected' : ''}>${mp}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Estatus</label>
        <select class="select" name="estatus">
          ${['Confirmado', 'Pendiente', 'Cancelado']
            .map((st) => `<option value="${st}" ${m.estatus === st ? 'selected' : ''}>${st}</option>`)
            .join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Cliente (opcional)</label>
        <select class="select" name="cliente_id">
          <option value="">Ninguno</option>
          ${state.clientes.map((c) => `<option value="${c.cliente_id}" ${Number(m.cliente_id) === c.cliente_id ? 'selected' : ''}>${escapeHtml(c.nombre_negocio)}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Empleado (opcional)</label>
        <select class="select" name="empleado_id">
          <option value="">Ninguno</option>
          ${state.empleados.map((e) => `<option value="${e.empleado_id}" ${Number(m.empleado_id) === e.empleado_id ? 'selected' : ''}>${escapeHtml(e.nombre_completo)}</option>`).join('')}
        </select>
      </div>
      <div class="form-field full">
        <label>Referencia / Folio</label>
        <input class="input" name="referencia" value="${escapeHtml(m.referencia || '')}" />
      </div>
      <div class="form-field full">
        <label>Notas</label>
        <textarea name="notas" rows="2">${escapeHtml(m.notas || '')}</textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar movimiento' : 'Registrar movimiento'}</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-movimiento').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          if (isEdit) {
            await apiRequest(`/api/finanzas/${m.movimiento_id}`, { method: 'PUT', body: JSON.stringify(data) });
            showToast('Movimiento actualizado');
          } else {
            await apiRequest('/api/finanzas', { method: 'POST', body: JSON.stringify(data) });
            showToast('Movimiento registrado');
          }
          closeModal();
          await Promise.all([loadFinanzas(), loadDashboard()]);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

/* ==================== MARKETING ==================== */

async function loadMarketing() {
  const search = document.getElementById('filter-marketing-search').value.trim();
  const canal = document.getElementById('filter-marketing-canal').value;
  const estatus = document.getElementById('filter-marketing-estatus').value;

  const qs = new URLSearchParams();
  if (search) qs.set('search', search);
  if (canal) qs.set('canal', canal);
  if (estatus) qs.set('estatus', estatus);

  const res = await apiRequest(`/api/marketing?${qs.toString()}`);
  state.marketing = res.data;
  state.marketingResumen = res.resumen;
  renderMarketing();
}

function renderMarketing() {
  const r = state.marketingResumen || {};
  document.getElementById('marketing-kpis').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Campañas Activas</div>
      <div class="kpi-value">${r.campanas_activas || 0}</div>
      <div class="kpi-sub">Presupuesto total: ${formatMoney(r.presupuesto_total)}</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Inversión Ejecutada</div>
      <div class="kpi-value">${formatMoney(r.gasto_total)}</div>
      <div class="kpi-sub">CPL promedio: ${formatMoney(r.cpl_promedio)} / lead</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Leads y Conversiones</div>
      <div class="kpi-value">${r.leads_total || 0} <small style="font-size:0.9rem;color:var(--text-muted);">leads</small></div>
      <div class="kpi-sub">${r.conversiones_total || 0} conversiones registradas</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Ingresos Atribuidos</div>
      <div class="kpi-value" style="color:var(--success);">${formatMoney(r.ingresos_atribuidos)}</div>
      <div class="kpi-sub">ROAS estimado: <strong>${r.roas_estimado || 0}x</strong></div>
    </div>
  `;

  const tbody = document.getElementById('marketing-tbody');
  if (state.marketing.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No hay campañas que coincidan con los filtros.</td></tr>';
    return;
  }

  tbody.innerHTML = state.marketing
    .map(
      (c) => `
      <tr>
        <td>
          <div class="cell-main">${escapeHtml(c.nombre_campana)}</div>
          <div class="cell-sub">${escapeHtml(c.cliente_nombre || 'Campaña propia NovaShop IA')} · ${formatDate(c.fecha_inicio)}</div>
          <div class="cell-sub">${escapeHtml(c.objetivo || '')}</div>
        </td>
        <td>
          <span class="badge badge-info">${escapeHtml(c.canal)}</span>
          <div class="cell-sub">Resp: ${escapeHtml(c.responsable_nombre || 'Por asignar')}</div>
        </td>
        <td>
          <div class="cell-main">${formatMoney(c.gasto_ejecutado)}</div>
          <div class="cell-sub">de ${formatMoney(c.presupuesto_asignado)}</div>
        </td>
        <td>
          <div class="cell-main">${c.leads_generados} leads</div>
          <div class="cell-sub">${c.conversiones} conversiones</div>
        </td>
        <td><strong>${formatMoney(c.ingresos_atribuidos)}</strong></td>
        <td><span class="badge ${badgeClassForStatus(c.estatus)}">${escapeHtml(c.estatus)}</span></td>
        <td>
          <div class="actions-cell">
            <button class="btn btn-secondary btn-sm" data-action="edit-campana" data-id="${c.campana_id}">Editar</button>
            <button class="btn btn-danger btn-sm" data-action="delete-campana" data-id="${c.campana_id}">Eliminar</button>
          </div>
        </td>
      </tr>
    `
    )
    .join('');
}

function openCampanaModal(existing = null) {
  const isEdit = Boolean(existing);
  const today = new Date().toISOString().slice(0, 10);
  const c = existing || {
    nombre_campana: '',
    cliente_id: '',
    proveedor_id: '',
    responsable_id: '',
    canal: 'Meta Ads (FB/IG)',
    objetivo: '',
    presupuesto_asignado: 0,
    gasto_ejecutado: 0,
    leads_generados: 0,
    conversiones: 0,
    ingresos_atribuidos: 0,
    fecha_inicio: today,
    fecha_fin: '',
    estatus: 'Activa',
    notas: '',
  };

  const canales = ['Meta Ads (FB/IG)', 'Google Ads', 'TikTok Ads', 'Email / WhatsApp', 'SEO / Contenido', 'Otro'];

  openModal(
    isEdit ? `Editar Campaña: ${c.nombre_campana}` : 'Nueva Campaña de Marketing',
    `
    <form id="form-campana" class="form-grid">
      <div class="form-field full">
        <label>Nombre de la campaña *</label>
        <input class="input" name="nombre_campana" required value="${escapeHtml(c.nombre_campana)}" />
      </div>
      <div class="form-field">
        <label>Cliente (vacío = campaña de agencia)</label>
        <select class="select" name="cliente_id">
          <option value="">NovaShop IA (Agencia)</option>
          ${state.clientes.map((cl) => `<option value="${cl.cliente_id}" ${Number(c.cliente_id) === cl.cliente_id ? 'selected' : ''}>${escapeHtml(cl.nombre_negocio)}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Canal</label>
        <select class="select" name="canal">
          ${canales.map((ch) => `<option value="${ch}" ${c.canal === ch ? 'selected' : ''}>${ch}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Responsable</label>
        <select class="select" name="responsable_id">
          <option value="">Por asignar</option>
          ${state.empleados.map((e) => `<option value="${e.empleado_id}" ${Number(c.responsable_id) === e.empleado_id ? 'selected' : ''}>${escapeHtml(e.nombre_completo)}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Proveedor de pauta</label>
        <select class="select" name="proveedor_id">
          <option value="">Ninguno / Directo</option>
          ${state.proveedores.map((pr) => `<option value="${pr.proveedor_id}" ${Number(c.proveedor_id) === pr.proveedor_id ? 'selected' : ''}>${escapeHtml(pr.nombre_empresa)}</option>`).join('')}
        </select>
      </div>
      <div class="form-field full">
        <label>Objetivo</label>
        <input class="input" name="objetivo" placeholder="Ej. Captación de leads locales, ventas tienda web..." value="${escapeHtml(c.objetivo || '')}" />
      </div>
      <div class="form-field">
        <label>Presupuesto asignado (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="presupuesto_asignado" value="${Number(c.presupuesto_asignado || 0)}" />
      </div>
      <div class="form-field">
        <label>Gasto ejecutado (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="gasto_ejecutado" value="${Number(c.gasto_ejecutado || 0)}" />
      </div>
      <div class="form-field">
        <label>Leads generados</label>
        <input class="input" type="number" min="0" name="leads_generados" value="${Number(c.leads_generados || 0)}" />
      </div>
      <div class="form-field">
        <label>Conversiones</label>
        <input class="input" type="number" min="0" name="conversiones" value="${Number(c.conversiones || 0)}" />
      </div>
      <div class="form-field">
        <label>Ingresos atribuidos (MXN)</label>
        <input class="input" type="number" step="0.01" min="0" name="ingresos_atribuidos" value="${Number(c.ingresos_atribuidos || 0)}" />
      </div>
      <div class="form-field">
        <label>Estatus</label>
        <select class="select" name="estatus">
          ${['Planeada', 'Activa', 'Pausada', 'Finalizada'].map((st) => `<option value="${st}" ${c.estatus === st ? 'selected' : ''}>${st}</option>`).join('')}
        </select>
      </div>
      <div class="form-field">
        <label>Fecha inicio</label>
        <input class="input" type="date" name="fecha_inicio" value="${escapeHtml(String(c.fecha_inicio || today).slice(0, 10))}" />
      </div>
      <div class="form-field">
        <label>Fecha fin</label>
        <input class="input" type="date" name="fecha_fin" value="${escapeHtml(String(c.fecha_fin || '').slice(0, 10))}" />
      </div>
      <div class="form-field full">
        <label>Notas</label>
        <textarea name="notas" rows="2">${escapeHtml(c.notas || '')}</textarea>
      </div>
      <div class="form-field full modal-footer">
        <button type="button" class="btn btn-secondary" data-action="close-modal">Cancelar</button>
        <button type="submit" class="btn btn-primary">${isEdit ? 'Guardar campaña' : 'Crear campaña'}</button>
      </div>
    </form>
  `,
    (body) => {
      body.querySelector('#form-campana').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const data = Object.fromEntries(new FormData(ev.target).entries());
        try {
          if (isEdit) {
            await apiRequest(`/api/marketing/${c.campana_id}`, { method: 'PUT', body: JSON.stringify(data) });
            showToast('Campaña actualizada');
          } else {
            await apiRequest('/api/marketing', { method: 'POST', body: JSON.stringify(data) });
            showToast('Campaña creada');
          }
          closeModal();
          await Promise.all([loadMarketing(), loadDashboard()]);
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    }
  );
}

/* ==================== EVENTOS GLOBALES ==================== */

async function loadAllData() {
  await checkHealth();
  await Promise.all([
    loadPlanes(),
    loadClientes(),
    loadProveedores(),
    loadVentas(),
    loadCompras(),
    loadServicios(),
    loadEmpleados(),
    loadFinanzas(),
    loadMarketing(),
    loadDashboard(),
  ]);
}

function bindEvents() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchView(btn.dataset.view);
    });
  });

  document.getElementById('mobile-menu-btn').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  document.getElementById('btn-refresh').addEventListener('click', async () => {
    try {
      await loadAllData();
      showToast('Datos actualizados desde MySQL Cloud');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('btn-quick-sale').addEventListener('click', () => openVentaModal());
  document.getElementById('btn-new-venta').addEventListener('click', () => openVentaModal());
  document.getElementById('btn-new-cliente').addEventListener('click', () => openClienteModal());
  document.getElementById('btn-new-proveedor').addEventListener('click', () => openProveedorModal());
  document.getElementById('btn-new-plan').addEventListener('click', () => openPlanModal());
  document.getElementById('btn-new-compra').addEventListener('click', () => openCompraModal());
  document.getElementById('btn-new-compra-prov').addEventListener('click', () => openCompraModal());
  document.getElementById('btn-new-servicio').addEventListener('click', () => openServicioModal());
  document.getElementById('btn-new-empleado').addEventListener('click', () => openEmpleadoModal());
  document.getElementById('btn-new-movimiento').addEventListener('click', () => openMovimientoModal());
  document.getElementById('btn-new-campana').addEventListener('click', () => openCampanaModal());
  document.getElementById('btn-back-clientes').addEventListener('click', () => switchView('clientes'));

  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', (ev) => {
    if (ev.target.id === 'modal-backdrop') closeModal();
  });

  const bindFilterGroup = (ids, loader) => {
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('input', () => loader().catch((e) => showToast(e.message, 'error')));
    });
  };

  bindFilterGroup(['filter-clientes-search', 'filter-clientes-estatus', 'filter-clientes-proyecto'], loadClientes);
  bindFilterGroup(['filter-ventas-search', 'filter-ventas-estado', 'filter-ventas-cliente', 'filter-ventas-tipo'], loadVentas);
  bindFilterGroup(['filter-proveedores-search', 'filter-proveedores-categoria', 'filter-proveedores-estatus'], loadProveedores);
  bindFilterGroup(['filter-servicios-search', 'filter-servicios-tipo', 'filter-servicios-activo'], loadServicios);
  bindFilterGroup(['filter-empleados-search', 'filter-empleados-depto', 'filter-empleados-estatus'], loadEmpleados);
  bindFilterGroup(['filter-finanzas-search', 'filter-finanzas-tipo', 'filter-finanzas-estatus'], loadFinanzas);
  bindFilterGroup(['filter-marketing-search', 'filter-marketing-canal', 'filter-marketing-estatus'], loadMarketing);

  // Delegación global de acciones en tablas, cards y modales
  document.addEventListener('click', async (ev) => {
    const btn = ev.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    const id = Number(btn.dataset.id);

    try {
      if (action === 'close-modal') {
        closeModal();
      } else if (action === 'view-cliente') {
        await openClienteDetalle(id);
      } else if (action === 'edit-cliente') {
        const c = state.clientes.find((item) => item.cliente_id === id);
        if (c) openClienteModal(c);
      } else if (action === 'delete-cliente') {
        if (!confirm('¿Eliminar este cliente? (Solo si no tiene ventas asociadas)')) return;
        await apiRequest(`/api/clientes/${id}`, { method: 'DELETE' });
        showToast('Cliente eliminado');
        await Promise.all([loadClientes(), loadDashboard()]);
      } else if (action === 'new-proyecto') {
        openProyectoModal(id);
      } else if (action === 'new-venta-cliente') {
        openVentaModal(null, id);
      } else if (action === 'edit-venta') {
        const v = state.ventas.find((item) => item.venta_id === id) || (await apiRequest(`/api/ventas/${id}`)).data;
        openVentaModal(v);
      } else if (action === 'delete-venta') {
        if (!confirm('¿Eliminar esta venta y su desglose?')) return;
        await apiRequest(`/api/ventas/${id}`, { method: 'DELETE' });
        showToast('Venta eliminada');
        await Promise.all([loadVentas(), loadClientes(), loadFinanzas(), loadDashboard()]);
      } else if (action === 'view-proveedor') {
        await openProveedorHistorial(id);
      } else if (action === 'edit-proveedor') {
        const p = state.proveedores.find((item) => item.proveedor_id === id);
        if (p) openProveedorModal(p);
      } else if (action === 'delete-proveedor') {
        if (!confirm('¿Eliminar este proveedor?')) return;
        await apiRequest(`/api/proveedores/${id}`, { method: 'DELETE' });
        showToast('Proveedor eliminado');
        await Promise.all([loadProveedores(), loadDashboard()]);
      } else if (action === 'edit-plan') {
        const p = state.planes.find((item) => item.plan_id === id);
        if (p) openPlanModal(p);
      } else if (action === 'delete-compra') {
        if (!confirm('¿Eliminar este gasto?')) return;
        await apiRequest(`/api/compras/${id}`, { method: 'DELETE' });
        showToast('Gasto eliminado');
        await Promise.all([loadCompras(), loadProveedores(), loadFinanzas(), loadDashboard()]);
      } else if (action === 'edit-servicio') {
        const s = state.servicios.find((item) => item.item_id === id);
        if (s) openServicioModal(s);
      } else if (action === 'delete-servicio') {
        if (!confirm('¿Eliminar este servicio o producto del catálogo?')) return;
        await apiRequest(`/api/servicios/${id}`, { method: 'DELETE' });
        showToast('Elemento eliminado');
        await Promise.all([loadServicios(), loadDashboard()]);
      } else if (action === 'edit-empleado') {
        const e = state.empleados.find((item) => item.empleado_id === id);
        if (e) openEmpleadoModal(e);
      } else if (action === 'delete-empleado') {
        if (!confirm('¿Eliminar este empleado?')) return;
        await apiRequest(`/api/empleados/${id}`, { method: 'DELETE' });
        showToast('Empleado eliminado');
        await Promise.all([loadEmpleados(), loadFinanzas(), loadDashboard()]);
      } else if (action === 'edit-movimiento') {
        const m = state.finanzas.find((item) => item.movimiento_id === id);
        if (m) openMovimientoModal(m);
      } else if (action === 'delete-movimiento') {
        if (!confirm('¿Eliminar este movimiento financiero?')) return;
        await apiRequest(`/api/finanzas/${id}`, { method: 'DELETE' });
        showToast('Movimiento eliminado');
        await Promise.all([loadFinanzas(), loadDashboard()]);
      } else if (action === 'edit-campana') {
        const c = state.marketing.find((item) => item.campana_id === id);
        if (c) openCampanaModal(c);
      } else if (action === 'delete-campana') {
        if (!confirm('¿Eliminar esta campaña de marketing?')) return;
        await apiRequest(`/api/marketing/${id}`, { method: 'DELETE' });
        showToast('Campaña eliminada');
        await Promise.all([loadMarketing(), loadDashboard()]);
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  bindEvents();
  try {
    await loadAllData();
  } catch (err) {
    showToast(`Error cargando datos iniciales: ${err.message}`, 'error');
  }
});
