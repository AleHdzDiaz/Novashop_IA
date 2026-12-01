const state = {
  currentView: 'dashboard',
  currentClienteId: null,
  planes: [],
  clientes: [],
  proveedores: [],
  ventas: [],
  compras: [],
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
  proveedores: {
    title: 'Proveedores y Aliados',
    subtitle: 'Infraestructura cloud, herramientas IA, publicidad y desarrollo',
  },
  planes: {
    title: 'Planes y Gastos Operativos',
    subtitle: 'Catálogo de paquetes NovaShop IA y control de pagos a proveedores',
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
      return 'badge-success';
    case 'Parcial/Anticipo':
    case 'En desarrollo/IA':
    case 'En evaluación':
    case 'En mantenimiento':
      return 'badge-info';
    case 'Pendiente':
    case 'Prospecto':
    case 'En levantamiento':
    case 'Pausado':
    case 'Con saldo pendiente':
      return 'badge-warning';
    case 'Cancelado':
    case 'Inactivo':
    case 'Finalizado':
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
          await Promise.all([loadCompras(), loadProveedores(), loadDashboard()]);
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
  await Promise.all([loadPlanes(), loadClientes(), loadProveedores(), loadVentas(), loadCompras(), loadDashboard()]);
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
  document.getElementById('btn-back-clientes').addEventListener('click', () => switchView('clientes'));

  document.getElementById('modal-close').addEventListener('click', closeModal);
  document.getElementById('modal-backdrop').addEventListener('click', (ev) => {
    if (ev.target.id === 'modal-backdrop') closeModal();
  });

  // Filtros en tiempo real
  const filterClientesIds = ['filter-clientes-search', 'filter-clientes-estatus', 'filter-clientes-proyecto'];
  filterClientesIds.forEach((id) => {
    document.getElementById(id).addEventListener('input', () => loadClientes().catch((e) => showToast(e.message, 'error')));
  });

  const filterVentasIds = [
    'filter-ventas-search',
    'filter-ventas-estado',
    'filter-ventas-cliente',
    'filter-ventas-tipo',
  ];
  filterVentasIds.forEach((id) => {
    document.getElementById(id).addEventListener('input', () => loadVentas().catch((e) => showToast(e.message, 'error')));
  });

  const filterProveedoresIds = [
    'filter-proveedores-search',
    'filter-proveedores-categoria',
    'filter-proveedores-estatus',
  ];
  filterProveedoresIds.forEach((id) => {
    document.getElementById(id).addEventListener('input', () => loadProveedores().catch((e) => showToast(e.message, 'error')));
  });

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
        await Promise.all([loadVentas(), loadClientes(), loadDashboard()]);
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
        await Promise.all([loadCompras(), loadProveedores(), loadDashboard()]);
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
