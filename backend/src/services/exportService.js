const ExcelJS = require('exceljs');
const PDFDocument = require('pdfkit');
const { createObjectCsvWriter } = require('csv-writer');
const path = require('path');
const fs = require('fs');
const logger = require('../utils/logger');

const EXPORT_DIR = path.join(__dirname, '../../exports');
if (!fs.existsSync(EXPORT_DIR)) fs.mkdirSync(EXPORT_DIR, { recursive: true });

// ── EXCEL ──────────────────────────────────────────────
const exportToExcel = async (data, columns, sheetName = 'Sheet1', filename = 'export.xlsx') => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Tiệm Bánh Ngọt Viên';
  wb.created = new Date();
  const ws = wb.addWorksheet(sheetName);

  // Header style
  ws.columns = columns.map(c => ({ header: c.header, key: c.key, width: c.width || 20 }));
  ws.getRow(1).font = { bold: true, size: 12 };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF5576C' } };
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).alignment = { vertical: 'middle', horizontal: 'center' };

  // Add data
  data.forEach((row, i) => {
    const wsRow = ws.addRow(columns.map(c => row[c.key]));
    if (i % 2 === 0) wsRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF9FF' } };
  });

  // Auto-filter
  ws.autoFilter = { from: 'A1', to: { row: 1, column: columns.length } };

  const filePath = path.join(EXPORT_DIR, filename);
  await wb.xlsx.writeFile(filePath);
  return filePath;
};

// Export products to Excel
const exportProductsExcel = async (products) => {
  const columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'SKU', key: 'sku', width: 15 },
    { header: 'Tên sản phẩm', key: 'name', width: 30 },
    { header: 'Danh mục', key: 'category_name', width: 20 },
    { header: 'Giá bán (₫)', key: 'price', width: 15 },
    { header: 'Giá sale (₫)', key: 'sale_price', width: 15 },
    { header: 'Tồn kho', key: 'stock_qty', width: 12 },
    { header: 'Đơn vị', key: 'unit', width: 10 },
    { header: 'Trạng thái', key: 'status', width: 15 },
    { header: 'Ngày tạo', key: 'created_at', width: 20 },
  ];
  const data = products.map(p => ({
    ...p,
    status: p.is_active ? 'Hoạt động' : 'Ẩn',
    created_at: p.created_at ? new Date(p.created_at).toLocaleDateString('vi-VN') : '',
  }));
  const filename = `products_${Date.now()}.xlsx`;
  return await exportToExcel(data, columns, 'Sản phẩm', filename);
};

// Export orders to Excel
const exportOrdersExcel = async (orders) => {
  const statusMap = { pending: 'Chờ xử lý', confirmed: 'Đã xác nhận', processing: 'Đang làm', ready: 'Sẵn sàng', delivering: 'Đang giao', completed: 'Hoàn thành', cancelled: 'Đã hủy', refunded: 'Hoàn tiền' };
  const columns = [
    { header: 'Mã đơn hàng', key: 'order_code', width: 20 },
    { header: 'Khách hàng', key: 'customer_name', width: 25 },
    { header: 'Điện thoại', key: 'customer_phone', width: 15 },
    { header: 'Trạng thái', key: 'status_label', width: 18 },
    { header: 'Thanh toán', key: 'payment_method', width: 18 },
    { header: 'Tiền hàng (₫)', key: 'subtotal', width: 18 },
    { header: 'Giảm giá (₫)', key: 'discount_amount', width: 15 },
    { header: 'Tổng tiền (₫)', key: 'total_amount', width: 18 },
    { header: 'Ngày tạo', key: 'created_at', width: 20 },
  ];
  const data = orders.map(o => ({
    ...o,
    status_label: statusMap[o.status] || o.status,
    created_at: o.created_at ? new Date(o.created_at).toLocaleDateString('vi-VN') : '',
  }));
  return await exportToExcel(data, columns, 'Đơn hàng', `orders_${Date.now()}.xlsx`);
};

// Export customers to Excel
const exportCustomersExcel = async (customers) => {
  const columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'Họ tên', key: 'full_name', width: 25 },
    { header: 'Điện thoại', key: 'phone', width: 15 },
    { header: 'Email', key: 'email', width: 25 },
    { header: 'Thành phố', key: 'city', width: 15 },
    { header: 'Điểm tích lũy', key: 'loyalty_points', width: 15 },
    { header: 'Tổng chi tiêu (₫)', key: 'total_spent', width: 18 },
    { header: 'Số đơn hàng', key: 'order_count', width: 15 },
    { header: 'Ngày tạo', key: 'created_at', width: 20 },
  ];
  const data = customers.map(c => ({
    ...c,
    created_at: c.created_at ? new Date(c.created_at).toLocaleDateString('vi-VN') : '',
  }));
  return await exportToExcel(data, columns, 'Khách hàng', `customers_${Date.now()}.xlsx`);
};

// ── CSV ──────────────────────────────────────────────
const exportToCSV = async (data, columns, filename = 'export.csv') => {
  const filePath = path.join(EXPORT_DIR, filename);
  const csvWriter = createObjectCsvWriter({
    path: filePath,
    header: columns.map(c => ({ id: c.key, title: c.header })),
    encoding: 'utf8',
  });
  await csvWriter.writeRecords(data);
  return filePath;
};

// ── PDF ──────────────────────────────────────────────
const exportOrderPDF = async (order, items) => {
  return new Promise((resolve, reject) => {
    const filename = `invoice_${order.order_code}_${Date.now()}.pdf`;
    const filePath = path.join(EXPORT_DIR, filename);
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    // Header
    doc.fontSize(22).fillColor('#f5576c').text('TIỆM BÁNH NGỌT VIÊN', { align: 'center' });
    doc.fontSize(10).fillColor('#666').text('Địa chỉ: 123 Đường Bánh Ngọt, TP. HCM', { align: 'center' });
    doc.text('Tel: 0901 234 567 | Email: contact@tiembanhngot.vn', { align: 'center' });
    doc.moveDown();

    // Divider
    doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#f5576c').stroke();
    doc.moveDown(0.5);

    // Invoice title
    doc.fontSize(18).fillColor('#333').text('HÓA ĐƠN BÁN HÀNG', { align: 'center' });
    doc.moveDown(0.5);

    // Order info
    doc.fontSize(10).fillColor('#333');
    const infoY = doc.y;
    doc.text(`Mã đơn hàng: ${order.order_code}`, 50, infoY);
    doc.text(`Ngày: ${new Date(order.created_at).toLocaleDateString('vi-VN')}`, 300, infoY);
    doc.moveDown();
    doc.text(`Khách hàng: ${order.customer_name || 'Khách lẻ'}`);
    doc.text(`Điện thoại: ${order.customer_phone || '-'}`);
    doc.text(`Địa chỉ: ${order.customer_address || '-'}`);
    doc.moveDown();

    // Table header
    const tableTop = doc.y + 10;
    doc.rect(50, tableTop, 495, 22).fill('#f5576c');
    doc.fontSize(10).fillColor('white');
    doc.text('STT', 55, tableTop + 6, { width: 35 });
    doc.text('Sản phẩm', 90, tableTop + 6, { width: 220 });
    doc.text('SL', 310, tableTop + 6, { width: 40 });
    doc.text('Đơn giá', 350, tableTop + 6, { width: 85 });
    doc.text('Thành tiền', 435, tableTop + 6, { width: 110 });

    let tableY = tableTop + 22;
    doc.fillColor('#333');

    items.forEach((item, i) => {
      const rowBg = i % 2 === 0 ? '#fef9ff' : 'white';
      doc.rect(50, tableY, 495, 20).fill(rowBg);
      doc.fontSize(9).fillColor('#333');
      doc.text(String(i + 1), 55, tableY + 5, { width: 35 });
      doc.text(item.product_name, 90, tableY + 5, { width: 220 });
      doc.text(String(item.quantity), 310, tableY + 5, { width: 40 });
      doc.text(Number(item.unit_price).toLocaleString('vi-VN') + '₫', 350, tableY + 5, { width: 85 });
      doc.text(Number(item.subtotal).toLocaleString('vi-VN') + '₫', 435, tableY + 5, { width: 110 });
      tableY += 20;
    });

    // Summary
    doc.moveTo(50, tableY + 5).lineTo(545, tableY + 5).strokeColor('#ddd').stroke();
    tableY += 15;
    doc.fontSize(10);
    doc.text(`Tiền hàng:`, 350, tableY);
    doc.text(`${Number(order.subtotal).toLocaleString('vi-VN')} ₫`, 450, tableY, { align: 'right', width: 95 });
    tableY += 18;
    if (order.discount_amount > 0) {
      doc.text(`Giảm giá:`, 350, tableY);
      doc.text(`-${Number(order.discount_amount).toLocaleString('vi-VN')} ₫`, 450, tableY, { align: 'right', width: 95 });
      tableY += 18;
    }
    if (order.shipping_fee > 0) {
      doc.text(`Phí giao hàng:`, 350, tableY);
      doc.text(`${Number(order.shipping_fee).toLocaleString('vi-VN')} ₫`, 450, tableY, { align: 'right', width: 95 });
      tableY += 18;
    }
    doc.rect(340, tableY, 205, 24).fill('#f5576c');
    doc.fontSize(12).fillColor('white');
    doc.text(`TỔNG CỘNG:`, 350, tableY + 5);
    doc.text(`${Number(order.total_amount).toLocaleString('vi-VN')} ₫`, 450, tableY + 5, { align: 'right', width: 95 });

    doc.moveDown(3);
    doc.fontSize(9).fillColor('#999').text('Cảm ơn quý khách đã tin tưởng Tiệm Bánh Ngọt Viên!', { align: 'center' });

    doc.end();
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
};

const exportRevenuePDF = async (data, period) => {
  return new Promise((resolve, reject) => {
    const filename = `revenue_report_${Date.now()}.pdf`;
    const filePath = path.join(EXPORT_DIR, filename);
    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.fontSize(20).fillColor('#f5576c').text('BÁO CÁO DOANH THU', { align: 'center' });
    doc.fontSize(12).fillColor('#333').text(`Tiệm Bánh Ngọt Viên`, { align: 'center' });
    doc.moveDown();
    doc.text(`Kỳ báo cáo: ${period}`, { align: 'center' });
    doc.text(`Ngày xuất: ${new Date().toLocaleDateString('vi-VN')}`, { align: 'center' });
    doc.moveDown();

    const tableTop = doc.y;
    doc.rect(50, tableTop, 495, 22).fill('#f5576c');
    doc.fontSize(10).fillColor('white');
    doc.text('Kỳ', 55, tableTop + 6, { width: 100 });
    doc.text('Số đơn', 155, tableTop + 6, { width: 80 });
    doc.text('Doanh thu (₫)', 235, tableTop + 6, { width: 150 });
    doc.text('Giá trị TB (₫)', 385, tableTop + 6, { width: 155 });

    let tableY = tableTop + 22;
    data.forEach((row, i) => {
      const rowBg = i % 2 === 0 ? '#fef9ff' : 'white';
      doc.rect(50, tableY, 495, 20).fill(rowBg);
      doc.fontSize(9).fillColor('#333');
      doc.text(row.period || '', 55, tableY + 5, { width: 100 });
      doc.text(String(row.order_count || 0), 155, tableY + 5, { width: 80 });
      doc.text(Number(row.revenue || 0).toLocaleString('vi-VN'), 235, tableY + 5, { width: 150 });
      doc.text(Number(row.avg_order_value || 0).toLocaleString('vi-VN'), 385, tableY + 5, { width: 155 });
      tableY += 20;
    });

    doc.end();
    stream.on('finish', () => resolve(filePath));
    stream.on('error', reject);
  });
};

const cleanupExports = () => {
  const files = fs.readdirSync(EXPORT_DIR);
  const now = Date.now();
  files.forEach(f => {
    const filePath = path.join(EXPORT_DIR, f);
    const stat = fs.statSync(filePath);
    if (now - stat.mtimeMs > 3600 * 1000) {
      fs.unlinkSync(filePath);
    }
  });
};

module.exports = { exportToExcel, exportToCSV, exportOrderPDF, exportRevenuePDF, exportProductsExcel, exportOrdersExcel, exportCustomersExcel, cleanupExports, EXPORT_DIR };
