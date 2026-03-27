const successResponse = (res, data, message = 'Success', statusCode = 200) => {
  return res.status(statusCode).json({ success: true, message, data });
};

const paginatedResponse = (res, data, total, page, limit, message = 'Success') => {
  return res.status(200).json({
    success: true,
    message,
    data,
    pagination: {
      total,
      page: parseInt(page),
      limit: parseInt(limit),
      totalPages: Math.ceil(total / limit),
      hasNext: parseInt(page) < Math.ceil(total / limit),
      hasPrev: parseInt(page) > 1,
    },
  });
};

const errorResponse = (res, message = 'Error', statusCode = 400, errors = null) => {
  return res.status(statusCode).json({
    success: false,
    message,
    ...(errors && { errors }),
  });
};

const getPaginationParams = (query) => {
  const page = Math.max(1, parseInt(query.page) || 1);
  const limit = Math.min(
    parseInt(process.env.MAX_PAGE_SIZE) || 100,
    Math.max(1, parseInt(query.limit) || parseInt(process.env.DEFAULT_PAGE_SIZE) || 10)
  );
  const offset = (page - 1) * limit;
  return { page, limit, offset };
};

const getSortParams = (query, allowedFields, defaultField = 'created_at', defaultDir = 'DESC') => {
  const sortField = allowedFields.includes(query.sort_by) ? query.sort_by : defaultField;
  const sortDir = ['ASC', 'DESC'].includes((query.sort_dir || '').toUpperCase())
    ? query.sort_dir.toUpperCase()
    : defaultDir;
  return { sortField, sortDir };
};

module.exports = { successResponse, paginatedResponse, errorResponse, getPaginationParams, getSortParams };
