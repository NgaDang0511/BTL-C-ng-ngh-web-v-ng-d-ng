require('dotenv').config();
const bcrypt = require('bcryptjs');
const { connectDB, getPool } = require('../config/database');
const logger = require('../utils/logger');

const checkAndFixLogin = async () => {
  try {
    await connectDB();
    const pool = getPool();
    
    console.log('\n🔍 Kiểm tra tài khoản admin...\n');
    
    // Lấy thông tin tài khoản admin
    const result = await pool.request()
      .input('email', 'admin@tiembanhngot.vn')
      .query(`
        SELECT 
          id, full_name, email, role, 
          is_active, is_verified, 
          login_attempts, locked_until,
          two_factor_enabled,
          password_hash
        FROM users 
        WHERE email = @email AND deleted_at IS NULL
      `);
    
    if (!result.recordset.length) {
      console.log('❌ Không tìm thấy tài khoản admin@tiembanhngot.vn');
      console.log('💡 Hãy chạy: npm run seed');
      process.exit(1);
    }
    
    const user = result.recordset[0];
    console.log('📋 Thông tin tài khoản:');
    console.log(`   Email: ${user.email}`);
    console.log(`   Họ tên: ${user.full_name}`);
    console.log(`   Vai trò: ${user.role}`);
    console.log(`   Trạng thái: ${user.is_active ? '✅ Hoạt động' : '❌ Bị vô hiệu hóa'}`);
    console.log(`   Đã xác thực email: ${user.is_verified ? '✅ Có' : '❌ Chưa'}`);
    console.log(`   Số lần đăng nhập sai: ${user.login_attempts || 0}`);
    console.log(`   Bị khóa đến: ${user.locked_until || 'Không'}`);
    console.log(`   2FA: ${user.two_factor_enabled ? '✅ Đã bật' : '❌ Chưa bật'}`);
    
    // Kiểm tra mật khẩu
    console.log('\n🔐 Kiểm tra mật khẩu...');
    const testPassword = 'Admin@123456';
    const isMatch = await bcrypt.compare(testPassword, user.password_hash);
    console.log(`   Mật khẩu "${testPassword}": ${isMatch ? '✅ Đúng' : '❌ Sai'}`);
    
    // Phát hiện vấn đề
    const issues = [];
    if (!user.is_active) issues.push('Tài khoản bị vô hiệu hóa');
    if (user.locked_until && new Date(user.locked_until) > new Date()) {
      issues.push(`Tài khoản bị khóa đến ${new Date(user.locked_until).toLocaleString('vi-VN')}`);
    }
    if (user.two_factor_enabled) issues.push('Tài khoản bật 2FA (cần nhập mã 2FA khi đăng nhập)');
    if (!isMatch) issues.push('Mật khẩu trong database không khớp');
    
    if (issues.length > 0) {
      console.log('\n⚠️  Phát hiện vấn đề:');
      issues.forEach((issue, i) => console.log(`   ${i + 1}. ${issue}`));
      
      console.log('\n🔧 Đang sửa lỗi...');
      
      // Reset mật khẩu và mở khóa tài khoản
      const newPasswordHash = await bcrypt.hash('Admin@123456', 12);
      await pool.request()
        .input('id', user.id)
        .input('password_hash', newPasswordHash)
        .query(`
          UPDATE users 
          SET 
            password_hash = @password_hash,
            is_active = 1,
            login_attempts = 0,
            locked_until = NULL,
            two_factor_enabled = 0,
            two_factor_secret = NULL
          WHERE id = @id
        `);
      
      console.log('✅ Đã sửa xong!');
      console.log('\n📋 Thông tin đăng nhập mới:');
      console.log('   Email: admin@tiembanhngot.vn');
      console.log('   Mật khẩu: Admin@123456');
      console.log('   Trạng thái: Đã mở khóa và kích hoạt');
      console.log('   2FA: Đã tắt');
    } else {
      console.log('\n✅ Tài khoản hoạt động bình thường!');
      console.log('\n📋 Thông tin đăng nhập:');
      console.log('   Email: admin@tiembanhngot.vn');
      console.log('   Mật khẩu: Admin@123456');
    }
    
    // Kiểm tra các tài khoản khác
    console.log('\n📋 Các tài khoản khác:');
    const allUsers = await pool.request().query(`
      SELECT email, role, is_active, login_attempts, 
             CASE WHEN locked_until > GETDATE() THEN 1 ELSE 0 END as is_locked
      FROM users 
      WHERE deleted_at IS NULL
      ORDER BY role, email
    `);
    
    allUsers.recordset.forEach(u => {
      const status = [];
      if (!u.is_active) status.push('❌ Vô hiệu');
      if (u.is_locked) status.push('🔒 Bị khóa');
      if (u.login_attempts > 0) status.push(`⚠️  ${u.login_attempts} lần sai`);
      
      console.log(`   ${u.email} (${u.role}) ${status.length > 0 ? status.join(', ') : '✅'}`);
    });
    
    console.log('\n💡 Mẹo:');
    console.log('   - Nếu vẫn không đăng nhập được, kiểm tra console browser (F12)');
    console.log('   - Kiểm tra backend có đang chạy không (npm run dev)');
    console.log('   - Kiểm tra URL API trong frontend/.env');
    console.log('   - Xóa localStorage trong browser và thử lại');
    
    process.exit(0);
  } catch (err) {
    logger.error('Lỗi:', err);
    console.error('\n❌ Lỗi:', err.message);
    process.exit(1);
  }
};

checkAndFixLogin();
