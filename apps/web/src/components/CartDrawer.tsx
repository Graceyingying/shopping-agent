import React from 'react';
import { Link, useNavigate } from 'react-router-dom';

interface CartItem {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  image?: string;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onRemove: (id: string) => void;
  isLoggedIn: boolean;
  onOpenAuth: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({ isOpen, onClose, items, onRemove, isLoggedIn, onOpenAuth }) => {
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const navigate = useNavigate();

  const handleCheckoutClick = () => {
    if (!isLoggedIn) {
      alert('請先登入會員後再結帳 / PLEASE LOGIN TO CHECKOUT');
      onOpenAuth();
      onClose();
    } else {
      navigate('/checkout');
      onClose();
    }
  };

  return (
    <>
      {/* 遮罩 */}
      <div 
        onClick={onClose}
        style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.3)', zIndex: 1500,
          opacity: isOpen ? 1 : 0, pointerEvents: isOpen ? 'auto' : 'none',
          transition: 'opacity 0.3s ease'
        }} 
      />
      
      {/* 側欄 */}
      <div style={{
        position: 'fixed', top: 0, right: isOpen ? 0 : '-450px', bottom: 0,
        width: '100%', maxWidth: '450px', background: 'white', zIndex: 1600,
        boxShadow: '-10px 0 30px rgba(0,0,0,0.1)', transition: 'right 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
        display: 'flex', flexDirection: 'column', padding: '40px'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <h2 style={{ textTransform: 'uppercase', letterSpacing: '0.2em', fontSize: '1.2rem' }}>Shopping Cart</h2>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '20px', cursor: 'pointer' }}>✕</button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', marginBottom: '40px' }}>
          {items.length === 0 ? (
            <p style={{ textAlign: 'center', color: '#999', marginTop: '100px' }}>您的購物車目前是空的。</p>
          ) : (
            items.map(item => (
              <div key={item.productId} style={{ display: 'flex', gap: '20px', marginBottom: '30px', borderBottom: '1px solid #f0f0f0', paddingBottom: '20px' }}>
                <div style={{ width: '80px', height: '80px', background: '#f8f8f8' }}>
                  <img src={item.image} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                </div>
                <div style={{ flex: 1 }}>
                  <h4 style={{ fontSize: '0.85rem', textTransform: 'uppercase', marginBottom: '8px' }}>{item.productName}</h4>
                  <p style={{ fontSize: '0.8rem', color: '#666' }}>數量: {item.quantity}</p>
                  <p style={{ fontWeight: 700, marginTop: '8px' }}>NT$ {item.price.toLocaleString()}</p>
                </div>
                <button onClick={() => onRemove(item.productId)} style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer', alignSelf: 'flex-start' }}>移除</button>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div style={{ borderTop: '2px solid #000', paddingTop: '30px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
              <span style={{ fontWeight: 600 }}>總計 TOTAL</span>
              <span style={{ fontWeight: 800, fontSize: '1.2rem' }}>NT$ {total.toLocaleString()}</span>
            </div>
            <button 
              onClick={handleCheckoutClick}
              className="btn-primary" 
              style={{ width: '100%', borderRadius: '0', padding: '18px', fontWeight: 700, cursor: 'pointer' }}
            >
              CHECKOUT 結帳
            </button>
          </div>
        )}
      </div>
    </>
  );
};
