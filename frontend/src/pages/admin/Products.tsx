import { useEffect, useMemo, useState } from 'react';
import { productService, Product } from '../../services/productService';
import api from '../../services/api';

const emptyForm = {
  id: 0,
  sku: '',
  name: '',
  slug: '',
  description: '',
  category_id: '',
  price: '',
  stock_qty: '',
  image_url: '',
  images: '',
  is_active: true,
};


const AdminProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [imageFiles, setImageFiles] = useState<File[]>([]);
  const [extraImageFiles, setExtraImageFiles] = useState<File[]>([]);

  const load = async () => {
    try {
      setLoading(true);
      const response = await productService.getAll({ limit: 50, sort_by: 'created_at', order: 'desc' });
      setProducts(response.products || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không tải được sản phẩm');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const resetForm = () => { setForm(emptyForm); setEditMode(false); setImageFiles([]); setExtraImageFiles([]); };
  const fillEdit = (p: Product) => {
    setEditMode(true);
    setImageFiles([]);
    setExtraImageFiles([]);
    setForm({
      id: p.id,
      sku: (p as any).sku || '',
      name: p.name || '',
      slug: (p as any).slug || '',
      description: p.description || '',
      category_id: String(p.category_id || ''),
      price: String(p.price || ''),
      stock_qty: String(p.stock_quantity || 0),
      image_url: p.image_url || '',
      images: Array.isArray(p.images) ? p.images.join('\n') : '',
      is_active: Boolean((p as any).is_active ?? p.is_available ?? true),
    });
  };

  const handleChange = (e: any) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const uploadImageFile = async (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    const response = await api.post('/products/upload-image', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data?.data?.url || response.data?.url || '';
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>, multiple = false) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    if (multiple) {
      setExtraImageFiles(files);
      const urls = await Promise.all(files.map(uploadImageFile));
      setForm((prev) => ({
        ...prev,
        images: [prev.image_url, ...urls].filter(Boolean).join('\n'),
      }));
    } else {
      const file = files[0];
      setImageFiles([file]);
      const url = await uploadImageFile(file);
      setForm((prev) => ({ ...prev, image_url: url }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const mainImageUrl = form.image_url.trim();
      const imageList = form.images
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload: any = {
        sku: form.sku || `SKU-${Date.now()}`,
        name: form.name,
        slug: form.slug || form.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
        description: form.description,
        category_id: form.category_id ? Number(form.category_id) : null,
        price: Number(form.price),
        stock_qty: Number(form.stock_qty || 0),
        image_url: mainImageUrl,
        images: JSON.stringify(imageList),
        is_active: form.is_active,
      };
      if (editMode && form.id) {
        await productService.update(form.id, payload as any);
        window.alert('Cập nhật sản phẩm thành công!');
      } else {
        await productService.create(payload as any);
        window.alert('Thêm sản phẩm thành công!');
      }
      resetForm();
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không lưu được sản phẩm');
    } finally { setSaving(false); }
  };

  const previewImages = useMemo(() => ({
    main: form.image_url,
    extras: form.images.split('\n').map((s) => s.trim()).filter(Boolean),
  }), [form.image_url, form.images]);

  const handleDelete = async (id: number) => {
    if (!confirm('Bạn có chắc muốn xóa sản phẩm này?')) return;
    try {
      await productService.delete(id);
      window.alert('Xóa sản phẩm thành công!');
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không xóa được sản phẩm');
    }
  };

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản lý sản phẩm</h1>
          <p className="page-subtitle">Thêm, sửa, xóa và quản lý ảnh sản phẩm</p>
        </div>
        <div className="status-pill">{products.length} sản phẩm</div>
      </div>

      <div className="admin-product-grid">
        <form className="card elevated-card admin-form-card" onSubmit={handleSubmit}>
          <div className="section-header">
            <h3 className="card-title">{editMode ? 'Cập nhật sản phẩm' : 'Thêm sản phẩm mới'}</h3>
            {editMode && <button type="button" className="btn-secondary btn-sm" onClick={resetForm}>Bỏ chỉnh sửa</button>}
          </div>
          <div className="profile-form-grid">
            <div className="form-field"><label>SKU</label><input name="sku" value={form.sku} onChange={handleChange} placeholder="BANH001" /></div>
            <div className="form-field"><label>Tên sản phẩm *</label><input name="name" value={form.name} onChange={handleChange} required placeholder="Bánh kem socola" /></div>
            <div className="form-field"><label>Slug</label><input name="slug" value={form.slug} onChange={handleChange} placeholder="banh-kem-socola" /></div>
            <div className="form-field"><label>Danh mục ID</label><input name="category_id" value={form.category_id} onChange={handleChange} placeholder="1" /></div>
            <div className="form-field"><label>Giá *</label><input name="price" type="number" value={form.price} onChange={handleChange} required /></div>
            <div className="form-field"><label>Tồn kho</label><input name="stock_qty" type="number" value={form.stock_qty} onChange={handleChange} /></div>
            <div className="form-field profile-form-full">
              <label>Ảnh chính từ máy</label>
              <input type="file" accept="image/*" onChange={(e) => handleFileChange(e, false)} />
              <input name="image_url" value={form.image_url} onChange={handleChange} placeholder="Hoặc dán URL ảnh" />
            </div>
            <div className="form-field profile-form-full">
              <label>Ảnh phụ từ máy</label>
              <input type="file" accept="image/*" multiple onChange={(e) => handleFileChange(e, true)} />
              <textarea name="images" value={form.images} onChange={handleChange} rows={3} placeholder="Link ảnh hoặc ảnh đã chuyển đổi" />
            </div>
            <div className="form-field profile-form-full"><label>Mô tả</label><textarea name="description" value={form.description} onChange={handleChange} rows={4} placeholder="Mô tả sản phẩm" /></div>
            <label className="form-field profile-form-full checkbox-row"><input type="checkbox" name="is_active" checked={form.is_active} onChange={handleChange} /> Đang bán</label>
          </div>
          <div className="product-preview-grid">
            {previewImages.main && <img src={previewImages.main} alt="Ảnh chính" className="product-preview-image" />}
            {previewImages.extras.slice(0, 3).map((src, idx) => (
              <img key={`${src}-${idx}`} src={src} alt={`Ảnh phụ ${idx + 1}`} className="product-preview-thumb" />
            ))}
          </div>
          <div className="profile-form-actions">
            <button type="submit" className="auth-primary-button" disabled={saving}>{saving ? 'Đang lưu...' : editMode ? 'Lưu thay đổi' : 'Thêm sản phẩm'}</button>
            <button type="button" className="btn-secondary" onClick={resetForm}>Làm mới</button>
          </div>
          {error && <div className="alert-error">⚠️ {error}</div>}
        </form>

        <div className="card elevated-card">
          {loading ? <div className="empty-state">Đang tải dữ liệu sản phẩm...</div> : products.length === 0 ? <div className="empty-state"><div style={{ fontSize: '52px' }}>🎂</div><h3>Chưa có sản phẩm</h3><p>Hệ thống chưa trả về dữ liệu sản phẩm.</p></div> : <div className="table-wrap"><table className="table admin-table"><thead><tr><th>Tên</th><th>Giá</th><th>Tồn kho</th><th>Ảnh</th><th>Hành động</th></tr></thead><tbody>{products.map((p) => (<tr key={p.id}><td>{p.name}</td><td>{p.price.toLocaleString('vi-VN')} đ</td><td>{p.stock_quantity}</td><td>{(p.images?.length || (p.image_url ? 1 : 0))} ảnh</td><td><div className="row-actions"><button className="btn-secondary btn-sm" onClick={() => fillEdit(p)}>Sửa</button><button className="danger-button btn-sm" onClick={() => handleDelete(p.id)}>Xóa</button></div></td></tr>))}</tbody></table></div>}
        </div>
      </div>
    </div>
  );
};

export default AdminProducts;
