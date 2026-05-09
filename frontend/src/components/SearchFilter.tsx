import React, { useState, useEffect } from 'react';

interface SearchFilterProps {
  onSearch: (filters: FilterValues) => void;
  categories?: Array<{ id: number; name: string }>;
}

export interface FilterValues {
  search?: string;
  category_id?: number;
  min_price?: number;
  max_price?: number;
  sort?: string;
}

export const SearchFilter: React.FC<SearchFilterProps> = ({ onSearch, categories = [] }) => {
  const [filters, setFilters] = useState<FilterValues>({});
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    const debounce = setTimeout(() => {
      onSearch(filters);
    }, 500);

    return () => clearTimeout(debounce);
  }, [filters, onSearch]);

  const handleChange = (key: keyof FilterValues, value: any) => {
    setFilters(prev => ({
      ...prev,
      [key]: value || undefined
    }));
  };

  const handleReset = () => {
    setFilters({});
  };

  return (
    <div className="search-filter">
      <div className="search-bar">
        <input
          type="text"
          placeholder="🔍 Tìm kiếm sản phẩm..."
          value={filters.search || ''}
          onChange={(e) => handleChange('search', e.target.value)}
          className="search-input"
        />
        <button 
          onClick={() => setShowAdvanced(!showAdvanced)}
          className="filter-toggle"
        >
          {showAdvanced ? '▲ Ẩn bộ lọc' : '▼ Hiện bộ lọc'}
        </button>
      </div>

      {showAdvanced && (
        <div className="advanced-filters">
          <div className="filter-group">
            <label>Danh mục</label>
            <select
              value={filters.category_id || ''}
              onChange={(e) => handleChange('category_id', e.target.value ? parseInt(e.target.value) : undefined)}
            >
              <option value="">Tất cả danh mục</option>
              {categories.map(cat => (
                <option key={cat.id} value={cat.id}>{cat.name}</option>
              ))}
            </select>
          </div>

          <div className="filter-group">
            <label>Giá từ</label>
            <input
              type="number"
              placeholder="0"
              value={filters.min_price || ''}
              onChange={(e) => handleChange('min_price', e.target.value ? parseFloat(e.target.value) : undefined)}
            />
          </div>

          <div className="filter-group">
            <label>Giá đến</label>
            <input
              type="number"
              placeholder="1000000"
              value={filters.max_price || ''}
              onChange={(e) => handleChange('max_price', e.target.value ? parseFloat(e.target.value) : undefined)}
            />
          </div>

          <div className="filter-group">
            <label>Sắp xếp</label>
            <select
              value={filters.sort || ''}
              onChange={(e) => handleChange('sort', e.target.value)}
            >
              <option value="">Mặc định</option>
              <option value="name:asc">Tên A-Z</option>
              <option value="name:desc">Tên Z-A</option>
              <option value="price:asc">Giá thấp đến cao</option>
              <option value="price:desc">Giá cao đến thấp</option>
              <option value="created_at:desc">Mới nhất</option>
            </select>
          </div>

          <button onClick={handleReset} className="reset-btn">
            🔄 Đặt lại
          </button>
        </div>
      )}

      <style>{`
        .search-filter {
          background: white;
          padding: 1rem;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
          margin-bottom: 1.5rem;
        }

        .search-bar {
          display: flex;
          gap: 0.5rem;
        }

        .search-input {
          flex: 1;
          padding: 0.75rem 1rem;
          border: 2px solid #e0e0e0;
          border-radius: 8px;
          font-size: 1rem;
          transition: border-color 0.3s;
        }

        .search-input:focus {
          outline: none;
          border-color: #f5576c;
        }

        .filter-toggle {
          padding: 0.75rem 1.5rem;
          background: #f5576c;
          color: white;
          border: none;
          border-radius: 8px;
          cursor: pointer;
          font-weight: 500;
          transition: background 0.3s;
        }

        .filter-toggle:hover {
          background: #e04555;
        }

        .advanced-filters {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 1rem;
          margin-top: 1rem;
          padding-top: 1rem;
          border-top: 1px solid #e0e0e0;
        }

        .filter-group {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }

        .filter-group label {
          font-weight: 500;
          color: #333;
          font-size: 0.9rem;
        }

        .filter-group input,
        .filter-group select {
          padding: 0.5rem;
          border: 1px solid #e0e0e0;
          border-radius: 4px;
          font-size: 0.9rem;
        }

        .filter-group input:focus,
        .filter-group select:focus {
          outline: none;
          border-color: #f5576c;
        }

        .reset-btn {
          padding: 0.5rem 1rem;
          background: #6c757d;
          color: white;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          font-weight: 500;
          align-self: end;
        }

        .reset-btn:hover {
          background: #5a6268;
        }

        @media (max-width: 768px) {
          .advanced-filters {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};
