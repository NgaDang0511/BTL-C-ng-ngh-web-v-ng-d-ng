const { getPool } = require('../config/database');
const { successResponse, errorResponse } = require('../utils/response');

/**
 * Lấy danh sách đánh giá
 */
const getReviews = async (req, res) => {
  try {
    const pool = getPool();
    const { product_id, customer_id, is_approved, page = 1, limit = 20 } = req.query;
    const offset = (page - 1) * limit;

    let query = `
      SELECT 
        r.id, r.product_id, r.customer_id, r.order_id,
        r.rating, r.comment, r.is_approved,
        r.created_at, r.updated_at,
        p.name as product_name,
        c.full_name as customer_name,
        c.email as customer_email
      FROM reviews r
      LEFT JOIN products p ON r.product_id = p.id
      LEFT JOIN customers c ON r.customer_id = c.id
      WHERE r.deleted_at IS NULL
    `;

    const params = [];
    if (product_id) {
      query += ` AND r.product_id = @product_id`;
      params.push({ name: 'product_id', type: 'Int', value: product_id });
    }
    if (customer_id) {
      query += ` AND r.customer_id = @customer_id`;
      params.push({ name: 'customer_id', type: 'Int', value: customer_id });
    }
    if (is_approved !== undefined) {
      query += ` AND r.is_approved = @is_approved`;
      params.push({ name: 'is_approved', type: 'Bit', value: is_approved === 'true' ? 1 : 0 });
    }

    query += ` ORDER BY r.created_at DESC OFFSET @offset ROWS FETCH NEXT @limit ROWS ONLY`;
    params.push({ name: 'offset', type: 'Int', value: offset });
    params.push({ name: 'limit', type: 'Int', value: parseInt(limit) });

    let request = pool.request();
    params.forEach(p => request.input(p.name, p.value));

    const result = await request.query(query);

    // Count total
    let countQuery = `SELECT COUNT(*) as total FROM reviews r WHERE r.deleted_at IS NULL`;
    if (product_id) countQuery += ` AND r.product_id = ${product_id}`;
    if (customer_id) countQuery += ` AND r.customer_id = ${customer_id}`;
    if (is_approved !== undefined) countQuery += ` AND r.is_approved = ${is_approved === 'true' ? 1 : 0}`;

    const countResult = await pool.request().query(countQuery);
    const total = countResult.recordset[0].total;

    return successResponse(res, result.recordset, 'Lấy danh sách đánh giá thành công', {
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get reviews error:', error);
    return errorResponse(res, 'Không thể lấy danh sách đánh giá', 500);
  }
};

/**
 * Lấy thống kê đánh giá của sản phẩm
 */
const getProductReviewStats = async (req, res) => {
  try {
    const pool = getPool();
    const { id } = req.params;

    const result = await pool.request()
      .input('product_id', id)
      .query(`
        SELECT 
          COUNT(*) as total_reviews,
          AVG(CAST(rating AS FLOAT)) as average_rating,
          SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) as five_star,
          SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) as four_star,
          SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) as three_star,
          SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) as two_star,
          SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) as one_star
        FROM reviews
        WHERE product_id = @product_id 
          AND is_approved = 1 
          AND deleted_at IS NULL
      `);

    return successResponse(res, result.recordset[0], 'Lấy thống kê đánh giá thành công');
  } catch (error) {
    console.error('Get review stats error:', error);
    return errorResponse(res, 'Không thể lấy thống kê đánh giá', 500);
  }
};

/**
 * Tạo đánh giá mới
 */
const createReview = async (req, res) => {
  try {
    const pool = getPool();
    const { product_id, order_id, rating, comment } = req.body;
    const userId = req.user.id;

    // Kiểm tra sản phẩm tồn tại
    const productCheck = await pool.request()
      .input('product_id', product_id)
      .query('SELECT id FROM products WHERE id = @product_id AND deleted_at IS NULL');

    if (productCheck.recordset.length === 0) {
      return errorResponse(res, 'Sản phẩm không tồn tại', 404);
    }

    // Lấy customer_id từ user_id
    const customerResult = await pool.request()
      .input('user_id', userId)
      .query('SELECT id FROM customers WHERE user_id = @user_id');

    let customer_id = null;
    if (customerResult.recordset.length > 0) {
      customer_id = customerResult.recordset[0].id;
    } else {
      // Tạo customer mới nếu chưa có
      const userResult = await pool.request()
        .input('user_id', userId)
        .query('SELECT full_name, email, phone FROM users WHERE id = @user_id');

      if (userResult.recordset.length > 0) {
        const user = userResult.recordset[0];
        const newCustomer = await pool.request()
          .input('user_id', userId)
          .input('full_name', user.full_name)
          .input('email', user.email)
          .input('phone', user.phone || '')
          .query(`
            INSERT INTO customers (user_id, full_name, email, phone)
            OUTPUT INSERTED.id
            VALUES (@user_id, @full_name, @email, @phone)
          `);
        customer_id = newCustomer.recordset[0].id;
      }
    }

    // Kiểm tra đã đánh giá chưa
    const existingReview = await pool.request()
      .input('product_id', product_id)
      .input('customer_id', customer_id)
      .query(`
        SELECT id FROM reviews 
        WHERE product_id = @product_id 
          AND customer_id = @customer_id 
          AND deleted_at IS NULL
      `);

    if (existingReview.recordset.length > 0) {
      return errorResponse(res, 'Bạn đã đánh giá sản phẩm này rồi', 400);
    }

    // Tạo đánh giá
    const result = await pool.request()
      .input('product_id', product_id)
      .input('customer_id', customer_id)
      .input('order_id', order_id || null)
      .input('rating', rating)
      .input('comment', comment || null)
      .query(`
        INSERT INTO reviews (product_id, customer_id, order_id, rating, comment, is_approved)
        OUTPUT INSERTED.*
        VALUES (@product_id, @customer_id, @order_id, @rating, @comment, 0)
      `);

    return successResponse(res, result.recordset[0], 'Tạo đánh giá thành công. Đánh giá sẽ được hiển thị sau khi được duyệt.', 201);
  } catch (error) {
    console.error('Create review error:', error);
    return errorResponse(res, 'Không thể tạo đánh giá', 500);
  }
};

/**
 * Cập nhật đánh giá
 */
const updateReview = async (req, res) => {
  try {
    const pool = getPool();
    const { id } = req.params;
    const { rating, comment } = req.body;
    const userId = req.user.id;

    // Kiểm tra quyền sở hữu
    const review = await pool.request()
      .input('id', id)
      .query(`
        SELECT r.*, c.user_id 
        FROM reviews r
        LEFT JOIN customers c ON r.customer_id = c.id
        WHERE r.id = @id AND r.deleted_at IS NULL
      `);

    if (review.recordset.length === 0) {
      return errorResponse(res, 'Đánh giá không tồn tại', 404);
    }

    if (review.recordset[0].user_id !== userId && req.user.role !== 'admin') {
      return errorResponse(res, 'Bạn không có quyền cập nhật đánh giá này', 403);
    }

    // Cập nhật
    const result = await pool.request()
      .input('id', id)
      .input('rating', rating)
      .input('comment', comment)
      .query(`
        UPDATE reviews 
        SET rating = @rating, 
            comment = @comment,
            is_approved = 0,
            updated_at = GETDATE()
        OUTPUT INSERTED.*
        WHERE id = @id
      `);

    return successResponse(res, result.recordset[0], 'Cập nhật đánh giá thành công');
  } catch (error) {
    console.error('Update review error:', error);
    return errorResponse(res, 'Không thể cập nhật đánh giá', 500);
  }
};

/**
 * Duyệt/Từ chối đánh giá (Admin)
 */
const approveReview = async (req, res) => {
  try {
    const pool = getPool();
    const { id } = req.params;
    const { is_approved } = req.body;

    const result = await pool.request()
      .input('id', id)
      .input('is_approved', is_approved ? 1 : 0)
      .query(`
        UPDATE reviews 
        SET is_approved = @is_approved, updated_at = GETDATE()
        OUTPUT INSERTED.*
        WHERE id = @id AND deleted_at IS NULL
      `);

    if (result.recordset.length === 0) {
      return errorResponse(res, 'Đánh giá không tồn tại', 404);
    }

    return successResponse(res, result.recordset[0], is_approved ? 'Đã duyệt đánh giá' : 'Đã từ chối đánh giá');
  } catch (error) {
    console.error('Approve review error:', error);
    return errorResponse(res, 'Không thể cập nhật trạng thái đánh giá', 500);
  }
};

/**
 * Xóa đánh giá
 */
const deleteReview = async (req, res) => {
  try {
    const pool = getPool();
    const { id } = req.params;
    const userId = req.user.id;

    // Kiểm tra quyền
    const review = await pool.request()
      .input('id', id)
      .query(`
        SELECT r.*, c.user_id 
        FROM reviews r
        LEFT JOIN customers c ON r.customer_id = c.id
        WHERE r.id = @id AND r.deleted_at IS NULL
      `);

    if (review.recordset.length === 0) {
      return errorResponse(res, 'Đánh giá không tồn tại', 404);
    }

    if (review.recordset[0].user_id !== userId && req.user.role !== 'admin') {
      return errorResponse(res, 'Bạn không có quyền xóa đánh giá này', 403);
    }

    // Soft delete
    await pool.request()
      .input('id', id)
      .query('UPDATE reviews SET deleted_at = GETDATE() WHERE id = @id');

    return successResponse(res, null, 'Xóa đánh giá thành công');
  } catch (error) {
    console.error('Delete review error:', error);
    return errorResponse(res, 'Không thể xóa đánh giá', 500);
  }
};

module.exports = {
  getReviews,
  getProductReviewStats,
  createReview,
  updateReview,
  approveReview,
  deleteReview
};
