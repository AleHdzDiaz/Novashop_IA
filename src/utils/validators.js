const { HttpError } = require('../middleware/errorHandler');

function requireText(value, fieldLabel) {
  const cleaned = typeof value === 'string' ? value.trim() : '';
  if (!cleaned) {
    throw new HttpError(400, `El campo '${fieldLabel}' es obligatorio.`);
  }
  return cleaned;
}

function optionalText(value, defaultValue = null) {
  if (value === undefined || value === null) return defaultValue;
  const cleaned = String(value).trim();
  return cleaned === '' ? defaultValue : cleaned;
}

function parseMoney(value, fieldLabel, { required = false, defaultValue = 0 } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) {
      throw new HttpError(400, `El campo '${fieldLabel}' es obligatorio.`);
    }
    return defaultValue;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) {
    throw new HttpError(400, `El campo '${fieldLabel}' debe ser un monto válido mayor o igual a 0.`);
  }
  return Math.round(num * 100) / 100;
}

function parseOptionalInt(value) {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new HttpError(400, 'El identificador numérico proporcionado no es válido.');
  }
  return parsed;
}

function computeSaleFinancials(montoTotal, anticipoPagado, requestedEstado) {
  const total = parseMoney(montoTotal, 'monto_total', { required: true });
  const anticipo = Math.min(parseMoney(anticipoPagado, 'anticipo_pagado', { defaultValue: 0 }), total);
  const saldo = Math.round(Math.max(total - anticipo, 0) * 100) / 100;

  let estadoPago = requestedEstado;
  if (estadoPago !== 'Cancelado') {
    if (saldo === 0 && total > 0) {
      estadoPago = 'Pagado';
    } else if (anticipo > 0 && saldo > 0) {
      estadoPago = 'Parcial/Anticipo';
    } else if (!estadoPago) {
      estadoPago = 'Pendiente';
    }
  }

  return {
    monto_total: total,
    anticipo_pagado: anticipo,
    saldo_pendiente: saldo,
    estado_pago: estadoPago,
  };
}

module.exports = {
  requireText,
  optionalText,
  parseMoney,
  parseOptionalInt,
  computeSaleFinancials,
};
