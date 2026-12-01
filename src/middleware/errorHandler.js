class HttpError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    error: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

function errorHandler(err, req, res, _next) {
  const status = err.status || 500;
  if (status >= 500) {
    console.error('[API Error]', err);
  }

  let message = err.message || 'Error interno del servidor';
  if (err.code === 'ER_ROW_IS_REFERENCED_2') {
    message = 'No se puede eliminar el registro porque tiene ventas o gastos asociados.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    message = 'La referencia seleccionada (cliente, plan o proveedor) no existe.';
  }

  res.status(err.code === 'ER_ROW_IS_REFERENCED_2' ? 409 : status).json({
    ok: false,
    error: message,
    details: err.details || undefined,
  });
}

module.exports = {
  HttpError,
  asyncHandler,
  notFoundHandler,
  errorHandler,
};
