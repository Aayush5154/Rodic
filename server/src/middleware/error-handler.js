const mongoose = require('mongoose');
const { ZodError } = require('zod');
const { AppError } = require('../utils/app-error');

function zodIssues(error) {
  return error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

function errorHandler(error, req, res, next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
  }

  if (error instanceof ZodError) {
    return res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'The request contains invalid data.',
        details: { issues: zodIssues(error) },
      },
    });
  }

  if (error instanceof mongoose.Error.ValidationError) {
    return res.status(422).json({
      error: {
        code: 'DOCUMENT_VALIDATION_ERROR',
        message: 'The request contains invalid data.',
        details: {
          fields: Object.fromEntries(
            Object.entries(error.errors).map(([path, item]) => [path, item.message]),
          ),
        },
      },
    });
  }

  if (error instanceof mongoose.Error.CastError) {
    return res.status(400).json({
      error: {
        code: 'INVALID_IDENTIFIER',
        message: `The value provided for ${error.path} is not a valid identifier.`,
      },
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE_RESOURCE',
        message: 'A record with the same unique value already exists.',
        details: { keys: error.keyValue || {} },
      },
    });
  }

  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'The request body is not valid JSON.',
      },
    });
  }

  console.error(error);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected server error occurred.',
    },
  });
}

module.exports = errorHandler;
