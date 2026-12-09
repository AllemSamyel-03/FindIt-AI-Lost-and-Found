const { AppError } = require('../utils/errors');

function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const formatted = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new AppError(formatted[0]?.message || 'Validation failed', 400, formatted));
    }
    req[source] = result.data;
    return next();
  };
}

module.exports = { validate };
