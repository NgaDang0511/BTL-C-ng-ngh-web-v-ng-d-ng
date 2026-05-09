const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Tạo thư mục uploads nếu chưa có
const uploadDir = path.join(__dirname, '../../uploads');
const productDir = path.join(uploadDir, 'products');
const avatarDir = path.join(uploadDir, 'avatars');
const categoryDir = path.join(uploadDir, 'categories');

[uploadDir, productDir, avatarDir, categoryDir].forEach(dir => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Cấu hình storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    let folder = 'uploads';
    
    // Xác định thư mục dựa trên route
    if (req.baseUrl.includes('/products')) {
      folder = productDir;
    } else if (req.baseUrl.includes('/users') || req.baseUrl.includes('/auth')) {
      folder = avatarDir;
    } else if (req.baseUrl.includes('/categories')) {
      folder = categoryDir;
    }
    
    cb(null, folder);
  },
  filename: (req, file, cb) => {
    // Tạo tên file unique: timestamp-random-originalname
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const nameWithoutExt = path.basename(file.originalname, ext);
    const sanitizedName = nameWithoutExt.replace(/[^a-zA-Z0-9]/g, '_');
    cb(null, `${sanitizedName}-${uniqueSuffix}${ext}`);
  }
});

// File filter - chỉ cho phép ảnh
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|gif|webp/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
  const mimetype = allowedTypes.test(file.mimetype);

  if (mimetype && extname) {
    return cb(null, true);
  } else {
    cb(new Error('Chỉ chấp nhận file ảnh (jpeg, jpg, png, gif, webp)'));
  }
};

// Cấu hình multer
const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 5 * 1024 * 1024, // 5MB default
  },
  fileFilter: fileFilter
});

// Middleware xử lý lỗi upload
const handleUploadError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: 'File quá lớn. Kích thước tối đa là 5MB'
      });
    }
    return res.status(400).json({
      success: false,
      message: `Lỗi upload: ${err.message}`
    });
  } else if (err) {
    return res.status(400).json({
      success: false,
      message: err.message
    });
  }
  next();
};

// Helper function để xóa file cũ
const deleteFile = (filePath) => {
  try {
    if (filePath && fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      return true;
    }
  } catch (error) {
    console.error('Error deleting file:', error);
  }
  return false;
};

// Helper function để lấy đường dẫn tương đối
const getRelativePath = (absolutePath) => {
  if (!absolutePath) return null;
  const uploadsIndex = absolutePath.indexOf('uploads');
  if (uploadsIndex !== -1) {
    return absolutePath.substring(uploadsIndex);
  }
  return absolutePath;
};

module.exports = {
  upload,
  handleUploadError,
  deleteFile,
  getRelativePath,
  // Các middleware sẵn sàng sử dụng
  uploadSingle: (fieldName) => [
    upload.single(fieldName),
    handleUploadError
  ],
  uploadMultiple: (fieldName, maxCount = 5) => [
    upload.array(fieldName, maxCount),
    handleUploadError
  ],
  uploadFields: (fields) => [
    upload.fields(fields),
    handleUploadError
  ]
};
