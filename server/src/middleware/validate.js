const validate = (schemas) => (req, res, next) => {
  try {
    const validated = {};

    for (const part of ['body', 'query', 'params']) {
      if (schemas[part]) {
        validated[part] = schemas[part].parse(req[part]);
      }
    }

    req.validated = validated;
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = validate;
