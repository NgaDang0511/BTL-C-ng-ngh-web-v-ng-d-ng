import React, { useEffect, useState } from 'react';
import { reviewService, Review, ReviewStats } from '../services/reviewService';

interface ReviewListProps {
  productId: number;
}

export const ReviewList: React.FC<ReviewListProps> = ({ productId }) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [stats, setStats] = useState<ReviewStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadReviews();
    loadStats();
  }, [productId]);

  const loadReviews = async () => {
    try {
      const response = await reviewService.getByProduct(productId);
      setReviews(response.data || []);
    } catch (error) {
      console.error('Error loading reviews:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadStats = async () => {
    try {
      const response = await reviewService.getStats(productId);
      setStats(response.data);
    } catch (error) {
      console.error('Error loading stats:', error);
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="review-stars">
        {[1, 2, 3, 4, 5].map((star) => (
          <span key={star} className={star <= rating ? 'star-filled' : 'star-empty'}>
            ★
          </span>
        ))}
      </div>
    );
  };

  if (loading) {
    return <div className="reviews-loading">Đang tải đánh giá...</div>;
  }

  return (
    <div className="reviews-section">
      <h3 className="reviews-title">Đánh giá sản phẩm</h3>

      {stats && (
        <div className="reviews-stats">
          <div className="stats-summary">
            <div className="average-rating">
              <span className="rating-number">{stats.average_rating.toFixed(1)}</span>
              {renderStars(Math.round(stats.average_rating))}
              <span className="total-reviews">({stats.total_reviews} đánh giá)</span>
            </div>
          </div>
          <div className="stats-breakdown">
            {[5, 4, 3, 2, 1].map((star) => {
              const count = (stats as any)[`${['', 'one', 'two', 'three', 'four', 'five'][star]}_star`] || 0;
              const percentage = stats.total_reviews > 0 ? (count / stats.total_reviews) * 100 : 0;
              return (
                <div key={star} className="stat-row">
                  <span className="stat-label">{star} ★</span>
                  <div className="stat-bar">
                    <div className="stat-fill" style={{ width: `${percentage}%` }}></div>
                  </div>
                  <span className="stat-count">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="reviews-list">
        {reviews.length === 0 ? (
          <div className="no-reviews">
            <p>Chưa có đánh giá nào cho sản phẩm này</p>
          </div>
        ) : (
          reviews.map((review) => (
            <div key={review.id} className="review-item">
              <div className="review-header">
                <div className="reviewer-info">
                  <span className="reviewer-name">{review.customer_name || 'Khách hàng'}</span>
                  {renderStars(review.rating)}
                </div>
                <span className="review-date">
                  {new Date(review.created_at).toLocaleDateString('vi-VN')}
                </span>
              </div>
              <div className="review-content">
                <p>{review.comment}</p>
              </div>
              {review.images && review.images.length > 0 && (
                <div className="review-images">
                  {review.images.map((img, idx) => (
                    <img key={idx} src={img} alt={`Review ${idx + 1}`} className="review-image" />
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      <style>{`
        .reviews-section {
          margin-top: 3rem;
          padding: 2rem;
          background: white;
          border-radius: 8px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        
        .reviews-title {
          font-size: 1.5rem;
          font-weight: bold;
          margin-bottom: 1.5rem;
          color: #111827;
        }
        
        .reviews-stats {
          display: grid;
          grid-template-columns: 1fr 2fr;
          gap: 2rem;
          margin-bottom: 2rem;
          padding-bottom: 2rem;
          border-bottom: 1px solid #e5e7eb;
        }
        
        .stats-summary {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
        }
        
        .average-rating {
          text-align: center;
        }
        
        .rating-number {
          display: block;
          font-size: 3rem;
          font-weight: bold;
          color: #f59e0b;
          margin-bottom: 0.5rem;
        }
        
        .total-reviews {
          display: block;
          margin-top: 0.5rem;
          color: #6b7280;
          font-size: 0.875rem;
        }
        
        .stats-breakdown {
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
        }
        
        .stat-row {
          display: grid;
          grid-template-columns: 50px 1fr 50px;
          align-items: center;
          gap: 1rem;
        }
        
        .stat-label {
          font-size: 0.875rem;
          color: #6b7280;
        }
        
        .stat-bar {
          height: 8px;
          background: #e5e7eb;
          border-radius: 4px;
          overflow: hidden;
        }
        
        .stat-fill {
          height: 100%;
          background: #f59e0b;
          transition: width 0.3s ease;
        }
        
        .stat-count {
          font-size: 0.875rem;
          color: #6b7280;
          text-align: right;
        }
        
        .reviews-list {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        
        .review-item {
          padding: 1.5rem;
          border: 1px solid #e5e7eb;
          border-radius: 8px;
        }
        
        .review-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 1rem;
        }
        
        .reviewer-info {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        
        .reviewer-name {
          font-weight: 600;
          color: #111827;
        }
        
        .review-stars {
          display: flex;
          gap: 2px;
        }
        
        .star-filled {
          color: #f59e0b;
          font-size: 1.25rem;
        }
        
        .star-empty {
          color: #d1d5db;
          font-size: 1.25rem;
        }
        
        .review-date {
          color: #6b7280;
          font-size: 0.875rem;
        }
        
        .review-content p {
          color: #374151;
          line-height: 1.6;
          margin: 0;
        }
        
        .review-images {
          display: flex;
          gap: 0.5rem;
          margin-top: 1rem;
        }
        
        .review-image {
          width: 80px;
          height: 80px;
          object-fit: cover;
          border-radius: 4px;
          cursor: pointer;
          transition: transform 0.2s;
        }
        
        .review-image:hover {
          transform: scale(1.05);
        }
        
        .no-reviews {
          text-align: center;
          padding: 3rem;
          color: #6b7280;
        }
        
        .reviews-loading {
          text-align: center;
          padding: 2rem;
          color: #6b7280;
        }
        
        @media (max-width: 768px) {
          .reviews-stats {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
    </div>
  );
};
