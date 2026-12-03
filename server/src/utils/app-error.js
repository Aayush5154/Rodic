class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function badRequest(message, code = 'BAD_REQUEST', details = null) {
  return new AppError(400, code, message, details);
}

function unauthorized(message = 'Authentication is required.', code = 'UNAUTHENTICATED') {
  return new AppError(401, code, message);
}

function forbidden(message = 'You do not have permission to perform this action.', code = 'FORBIDDEN') {
  return new AppError(403, code, message);
}

function notFound(message = 'The requested resource was not found.', code = 'NOT_FOUND') {
  return new AppError(404, code, message);
}

function conflict(message, code = 'CONFLICT', details = null) {
  return new AppError(409, code, message, details);
}

function unprocessable(message, code = 'UNPROCESSABLE_ENTITY', details = null) {
  return new AppError(422, code, message, details);
}

module.exports = {
  AppError,
  badRequest,
  unauthorized,
  forbidden,
  notFound,
  conflict,
  unprocessable,
};
