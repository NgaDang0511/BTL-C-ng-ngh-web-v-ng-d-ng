import { useEffect, useState } from 'react';
import { categoryService, Category } from '../../services/categoryService';

const emptyForm = {
  id: 0,
  name: '',
  slug: '',
  description: '',
  image_url: '',
};

const AdminCategories = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editMode, setEditMode] = useState(false);

  const load = async () => {
    try {
      setLoading(true);
      const response = await categoryService.getAll();
      setCategories(response.data || []);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không tải được danh mục');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const resetForm = () => { setForm(emptyForm); setEditMode(false); };
  
  const fillEdit = (c: Category) => {
    setEditMode(true);
    setForm({
      id: c.id,
      name: c.name || '',
      slug: (c as any).slug || '',
      description: c.description || '',
      image_url: (c as any).image_url || '',
    });
  };

  const handleChange = (e: any) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload: any = {
        name: form.name,
        slug: form.slug || form.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
        description: form.description,
        image_url: form.image_url,
      };
      
      if (editMode && form.id) {
        await categoryService.update(form.id, payload);
      } else {
        await categoryService.create(payload);
      }
      
      resetForm();
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không lưu được danh mục');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Bạn có chắc muốn xóa danh mục này?')) return;
    try {
      await categoryService.delete(id);
      await load();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Không xóa được danh mục');
    }
  };

  return (
    <div className="admin-page">
      <div className="page-header">
        <div>
          <h1 className="page-title">Quản lý danh mục</h1>
          <p className="page-subtitle">Thêm, sửa, xóa danh mục sản phẩm</p>
        </div>
        <div className="status-pill">{categories.length} danh mục</div>
      </div>

      <div className="admin-product-grid">
        <form className="card elevated-card admin-form-card" onSubmit={handleSubmit}>
          <div className="section-header">
            <h3 className="card-title">{editMode ? 'Cập nhật danh mục' : 'Thêm danh mục mới'}</h3>
            {editMode && <button type="button" className="btn-secondary btn-sm" onClick={resetForm}>Bỏ chỉnh sửa</button>}
          </div>
          
          <div className="profile-form-grid">
            <div className="form-field profile-form-full">
              <label>Tên danh mục *</label>
              <input name="name" value={form.name} onChange={handleChange} required placeholder="Bánh sinh nhật" />
            </div>
            
            <div className="form-field profile-form-full">
              <label>Slug</label>
              <input name="slug" value={form.slug} onChange={handleChange} placeholder="banh-sinh-nhat" />
            </div>
            
            <div className="form-field profile-form-full">
              <label>Ảnh (URL)</label>
              <input name="image_url" value={form.image_url} onChange={handleChange} placeholder="https://..." />
            </div>
            
            <div className="form-field profile-form-full">
              <label>Mô tả</label>
              <textarea name="description" value={form.description} onChange={handleChange} rows={3} placeholder="Mô tả danh mục" />
            </div>
          </div>
          
          <div className="profile-form-actions">
            <button type="submit" className="auth-primary-button" disabled={saving}>
              {saving ? 'Đang lưu...' : editMode ? 'Lưu thay đổi' : 'Thêm danh mục'}
            </button>
            <button type="button" className="btn-secondary" onClick={resetForm}>Làm mới</button>
          </div>
          
          {error && <div className="alert-error">⚠️ {error}</div>}
        </form>

        <div className="card elevated-card">
          {loading ? (
            <div className="empty-state">Đang tải dữ liệu danh mục...</div>
          ) : categories.length === 0 ? (
            <div className="empty-state">
              <div style={{ fontSize: '52px' }}>📁</div>
              <h3>Chưa có danh mục</h3>
              <p>Hệ thống chưa trả về dữ liệu danh mục.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table admin-table">
                <thead>
                  <tr>
                    <th>Tên danh mục</th>
                    <th>Mô tả</th>
                    <th>Ngày tạo</th>
                    <th>Hành động</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td>{c.description || '-'}</td>
                      <td>{new Date(c.created_at).toLocaleDateString('vi-VN')}</td>
                      <td>
                        <div className="row-actions">
                          <button className="btn-secondary btn-sm" onClick={() => fillEdit(c)}>Sửa</button>
                          <button className="danger-button btn-sm" onClick={() => handleDelete(c.id)}>Xóa</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminCategories;
