const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Tiệm Bánh Ngọt Viên API',
      version: '1.0.0',
      description: `
## Hệ thống quản lý Tiệm Bánh Ngọt Viên

API RESTful cho hệ thống quản lý tiệm bánh bao gồm:
- 🔐 Xác thực & phân quyền (JWT, 2FA, RBAC)
- 🎂 Quản lý sản phẩm & danh mục
- 🛒 Quản lý đơn hàng
- 👥 Quản lý khách hàng & nhân viên
- 📊 Báo cáo & thống kê
- 📁 Xuất Excel/CSV/PDF
- 🔔 Thông báo email & in-app
      `,
      contact: {
        name: 'BTL Team',
        email: 'support@tiembanhngot.vn',
      },
    },
    servers: [
      { url: 'http://localhost:5000/api/v1', description: 'Development server' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
      responses: {
        UnauthorizedError: {
          description: 'Không có quyền truy cập - Token không hợp lệ hoặc hết hạn',
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  success: { type: 'boolean', example: false },
                  message: { type: 'string', example: 'Unauthorized' },
                },
              },
            },
          },
        },
      },
    },
    security: [{ bearerAuth: [] }],
    tags: [
      { name: 'Auth', description: 'Xác thực và phân quyền' },
      { name: 'Users', description: 'Quản lý người dùng' },
      { name: 'Categories', description: 'Quản lý danh mục' },
      { name: 'Products', description: 'Quản lý sản phẩm' },
      { name: 'Orders', description: 'Quản lý đơn hàng' },
      { name: 'Customers', description: 'Quản lý khách hàng' },
      { name: 'Inventory', description: 'Quản lý kho/nguyên liệu' },
      { name: 'Reports', description: 'Báo cáo & thống kê' },
      { name: 'Notifications', description: 'Thông báo' },
      { name: 'Cart', description: 'Giỏ hàng người dùng' },
      { name: 'Audit', description: 'Nhật ký hoạt động' },
      { name: 'Health', description: 'Health check' },
    ],
  },
  apis: ['./src/routes/*.js', './src/models/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);
module.exports = swaggerSpec;
