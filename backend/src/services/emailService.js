const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

let transporter = null;

const getTransporter = () => {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
};

const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM || 'Tiệm Bánh Ngọt Viên <noreply@tiembanhngot.vn>',
      to,
      subject,
      html,
      text,
    });
    logger.info(`Email sent to ${to}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    logger.error(`Failed to send email to ${to}:`, err.message);
    return { success: false, error: err.message };
  }
};

const sendWelcomeEmail = (user) => sendEmail({
  to: user.email,
  subject: '🎂 Chào mừng đến với Tiệm Bánh Ngọt Viên!',
  html: `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <div style="background:linear-gradient(135deg,#f093fb,#f5576c);padding:30px;border-radius:12px;text-align:center;">
        <h1 style="color:white;margin:0;">🎂 Tiệm Bánh Ngọt Viên</h1>
      </div>
      <div style="padding:30px;background:#fff;border-radius:12px;margin-top:10px;box-shadow:0 2px 10px rgba(0,0,0,0.1);">
        <h2>Chào ${user.full_name}! 👋</h2>
        <p>Cảm ơn bạn đã đăng ký tài khoản tại <strong>Tiệm Bánh Ngọt Viên</strong>.</p>
        <p>Hãy khám phá những chiếc bánh ngọt thơm ngon của chúng tôi nhé!</p>
        <div style="text-align:center;margin-top:20px;">
          <a href="${process.env.FRONTEND_URL}" style="background:#f5576c;color:white;padding:12px 30px;border-radius:25px;text-decoration:none;font-weight:bold;">
            Khám phá ngay
          </a>
        </div>
      </div>
    </div>
  `,
});

const sendPasswordResetEmail = (user, token) => sendEmail({
  to: user.email,
  subject: '🔐 Đặt lại mật khẩu - Tiệm Bánh Ngọt Viên',
  html: `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <div style="background:linear-gradient(135deg,#f093fb,#f5576c);padding:30px;border-radius:12px;text-align:center;">
        <h1 style="color:white;">🔐 Đặt lại mật khẩu</h1>
      </div>
      <div style="padding:30px;background:#fff;border-radius:12px;margin-top:10px;">
        <h2>Xin chào ${user.full_name},</h2>
        <p>Chúng tôi nhận được yêu cầu đặt lại mật khẩu của bạn.</p>
        <p>Nhấn nút bên dưới để đặt lại mật khẩu (có hiệu lực trong 30 phút):</p>
        <div style="text-align:center;margin:25px 0;">
          <a href="${process.env.FRONTEND_URL}/reset-password?token=${token}" 
             style="background:#f5576c;color:white;padding:12px 30px;border-radius:25px;text-decoration:none;font-weight:bold;">
            Đặt lại mật khẩu
          </a>
        </div>
        <p style="color:#999;font-size:12px;">Nếu bạn không yêu cầu điều này, vui lòng bỏ qua email này.</p>
      </div>
    </div>
  `,
});

const sendVerifyEmail = (user, token) => sendEmail({
  to: user.email,
  subject: '✅ Xác thực email - Tiệm Bánh Ngọt Viên',
  html: `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <div style="background:linear-gradient(135deg,#43e97b,#38f9d7);padding:30px;border-radius:12px;text-align:center;">
        <h1 style="color:white;">✅ Xác thực Email</h1>
      </div>
      <div style="padding:30px;background:#fff;border-radius:12px;margin-top:10px;">
        <h2>Xin chào ${user.full_name},</h2>
        <p>Vui lòng xác thực địa chỉ email của bạn bằng cách nhấn nút bên dưới:</p>
        <div style="text-align:center;margin:25px 0;">
          <a href="${process.env.FRONTEND_URL}/verify-email?token=${token}" 
             style="background:#38f9d7;color:#333;padding:12px 30px;border-radius:25px;text-decoration:none;font-weight:bold;">
            Xác thực Email
          </a>
        </div>
      </div>
    </div>
  `,
});

const sendOrderConfirmEmail = (user, order) => sendEmail({
  to: user.email,
  subject: `🛒 Xác nhận đơn hàng #${order.order_code} - Tiệm Bánh Ngọt Viên`,
  html: `
    <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;">
      <div style="background:linear-gradient(135deg,#f093fb,#f5576c);padding:30px;border-radius:12px;text-align:center;">
        <h1 style="color:white;">🛒 Xác nhận đơn hàng</h1>
      </div>
      <div style="padding:30px;background:#fff;border-radius:12px;margin-top:10px;">
        <h2>Đơn hàng #${order.order_code}</h2>
        <p>Cảm ơn bạn đã đặt hàng! Chúng tôi đã nhận được đơn hàng của bạn.</p>
        <p><strong>Tổng tiền:</strong> ${order.total_amount?.toLocaleString('vi-VN')} ₫</p>
        <p><strong>Trạng thái:</strong> Đang xử lý</p>
        <div style="text-align:center;margin-top:20px;">
          <a href="${process.env.FRONTEND_URL}/orders/${order.id}" 
             style="background:#f5576c;color:white;padding:12px 30px;border-radius:25px;text-decoration:none;">
            Theo dõi đơn hàng
          </a>
        </div>
      </div>
    </div>
  `,
});

module.exports = { sendEmail, sendWelcomeEmail, sendPasswordResetEmail, sendVerifyEmail, sendOrderConfirmEmail };
