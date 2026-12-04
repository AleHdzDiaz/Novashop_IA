const storeState = {
  productosServicios: [],
  planes: [],
  tarifario: [],
  esquemas: [],
  contacto: null,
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
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function renderCatalog() {
  const grid = document.getElementById('public-catalog-grid');
  const search = document.getElementById('public-search').value.trim().toLowerCase();
  const tipo = document.getElementById('public-filter-tipo').value;

  const filtered = storeState.productosServicios.filter((item) => {
    const matchesTipo = !tipo || item.tipo === tipo;
    const text = `${item.nombre} ${item.categoria} ${item.descripcion || ''}`.toLowerCase();
    const matchesSearch = !search || text.includes(search);
    return matchesTipo && matchesSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '<div class="loading-box">No encontramos servicios o productos con esa búsqueda.</div>';
    return;
  }

  grid.innerHTML = filtered
    .map(
      (item) => `
      <article class="catalog-card">
        <div>
          <div class="card-badges">
            <span class="tag-type">${escapeHtml(item.tipo)}</span>
            <span class="tag-cat">${escapeHtml(item.categoria)}</span>
          </div>
          <h3>${escapeHtml(item.nombre)}</h3>
          <p>${escapeHtml(item.descripcion || 'Implementación profesional a la medida de tu negocio.')}</p>
        </div>

        <div>
          <div class="card-price-row">
            <div>
              <div class="price-amount">${formatMoney(item.precio_venta)}</div>
              <div class="price-meta">${escapeHtml(item.modalidad_cobro)}</div>
            </div>
            <div class="price-meta" style="text-align:right;">
              <div>Entrega aprox: ${Number(item.tiempo_entrega_dias || 7)} días</div>
              <div>${item.stock_disponible === null || item.stock_disponible === undefined ? 'Servicio digital' : `Disponibles: ${item.stock_disponible}`}</div>
            </div>
          </div>
          <button class="btn btn-outline" style="width:100%;" data-quote-item="${escapeHtml(item.nombre)}">
            Me interesa cotizar
          </button>
        </div>
      </article>
    `
    )
    .join('');
}

function renderTarifario() {
  const tbody = document.getElementById('tarifario-tbody');
  tbody.innerHTML = storeState.tarifario
    .map(
      (row) => `
      <tr>
        <td><strong>${escapeHtml(row.servicio)}</strong></td>
        <td>${escapeHtml(row.formato_cobro)}</td>
        <td>
          <span class="range-main">${escapeHtml(row.rango_basico_mxn)}</span>
          <span class="range-usd">(${escapeHtml(row.rango_basico_usd)})</span>
        </td>
        <td>
          <span class="range-main">${escapeHtml(row.rango_profesional_mxn)}</span>
          <span class="range-usd">(${escapeHtml(row.rango_profesional_usd)})</span>
        </td>
        <td>${escapeHtml(row.incluye)}</td>
      </tr>
    `
    )
    .join('');
}

function renderEsquemasYPlanes() {
  document.getElementById('esquemas-grid').innerHTML = storeState.esquemas
    .map(
      (esq) => `
      <article class="package-card">
        <div>
          <span class="pill">${escapeHtml(esq.modalidad)}</span>
          <h3>${escapeHtml(esq.titulo)}</h3>
          <div class="package-price">${escapeHtml(esq.rango_precio)}</div>
          <p style="margin:0;color:var(--text-muted);">${escapeHtml(esq.descripcion)}</p>
          <ul class="package-list">
            ${(esq.destacados || []).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}
          </ul>
        </div>
        <button class="btn btn-primary" data-quote-item="${escapeHtml(esq.titulo)}">
          Solicitar este esquema
        </button>
      </article>
    `
    )
    .join('');

  document.getElementById('public-planes-grid').innerHTML = storeState.planes
    .map(
      (p) => `
      <div class="mini-plan-card">
        <strong>${escapeHtml(p.nombre_plan)}</strong>
        <div class="mini-plan-price">${formatMoney(p.precio_base)} <small style="font-size:0.78rem;color:var(--text-muted);font-weight:600;">· ${escapeHtml(p.tipo_cobro)}</small></div>
        <p style="margin:0;font-size:0.86rem;color:var(--text-muted);">${escapeHtml(p.descripcion || '')}</p>
      </div>
    `
    )
    .join('');
}

function renderContacto() {
  const c = storeState.contacto;
  if (!c) return;
  document.getElementById('public-contact-info').innerHTML = `
    <div class="contact-item">
      <span>WhatsApp / Teléfono</span>
      <strong>${escapeHtml(c.telefono_whatsapp)}</strong>
    </div>
    <div class="contact-item">
      <span>Correo de atención</span>
      <strong>${escapeHtml(c.email)}</strong>
    </div>
    <div class="contact-item">
      <span>Cobertura</span>
      <strong>${escapeHtml(c.ubicacion)}</strong>
    </div>
    <div class="contact-item">
      <span>Horario</span>
      <strong>${escapeHtml(c.horario)}</strong>
    </div>
  `;
}

function preselectServiceForQuote(serviceName) {
  const select = document.getElementById('q-servicio');
  const existingOpt = [...select.options].find((o) => o.value === serviceName);
  if (!existingOpt) {
    const opt = document.createElement('option');
    opt.value = serviceName;
    opt.textContent = serviceName;
    select.appendChild(opt);
  }
  select.value = serviceName;
  document.getElementById('contacto').scrollIntoView({ behavior: 'smooth' });
  document.getElementById('q-negocio').focus();
}

async function loadPublicCatalog() {
  const res = await fetch('/api/public/catalogo');
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'No se pudo cargar el catálogo');
  }

  storeState.productosServicios = data.productos_servicios || [];
  storeState.planes = data.planes || [];
  storeState.tarifario = data.tarifario_pymes || [];
  storeState.esquemas = data.esquemas_recomendados || [];
  storeState.contacto = data.contacto || null;

  renderCatalog();
  renderTarifario();
  renderEsquemasYPlanes();
  renderContacto();
}

document.addEventListener('DOMContentLoaded', () => {
  loadPublicCatalog().catch((err) => {
    document.getElementById('public-catalog-grid').innerHTML =
      `<div class="loading-box">${escapeHtml(err.message)}</div>`;
  });

  document.getElementById('public-search').addEventListener('input', renderCatalog);
  document.getElementById('public-filter-tipo').addEventListener('change', renderCatalog);

  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-quote-item]');
    if (btn) {
      preselectServiceForQuote(btn.dataset.quoteItem);
    }
  });

  document.getElementById('public-quote-form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const feedback = document.getElementById('quote-feedback');
    const submitBtn = document.getElementById('btn-send-quote');
    feedback.className = 'quote-feedback';
    feedback.textContent = '';
    submitBtn.disabled = true;

    try {
      const payload = Object.fromEntries(new FormData(ev.target).entries());
      const res = await fetch('/api/public/solicitudes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo enviar la solicitud');
      }
      feedback.className = 'quote-feedback ok';
      feedback.textContent = `${data.message} (Folio #${data.folio})`;
      ev.target.reset();
    } catch (err) {
      feedback.className = 'quote-feedback err';
      feedback.textContent = err.message;
    } finally {
      submitBtn.disabled = false;
    }
  });
});
