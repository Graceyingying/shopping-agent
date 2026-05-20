import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../api/client';
import { supabase } from '../lib/supabase';

const pageVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 }
};

const ProductsPage = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredProducts = products.filter((p: any) => {
    const q = searchQuery.toLowerCase();
    const nameMatch = p.name?.toLowerCase().includes(q);
    const tagMatch = Array.isArray(p.tags) && p.tags.some((t: string) => t.toLowerCase().includes(q));
    return nameMatch || tagMatch;
  });

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        const { data: dbProducts, error } = await supabase.from('products').select('*').order('created_at', { ascending: false });
        if (dbProducts && !error) {
          const formatted = dbProducts.map((p: any) => ({
            ...p,
            price: Number(p.price) || 0,
            image: p.images?.[0] || p.image || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
          }));
          setProducts(formatted);
          setLoading(false);
          return;
        }

        const savedProducts = localStorage.getItem('mockProducts');
        if (savedProducts) {
          const parsed = JSON.parse(savedProducts);
          const formatted = parsed.map((p: any) => ({
            ...p,
            price: typeof p.price === 'string' ? Number(p.price.replace(/[^0-9]/g, '')) : p.price,
            image: p.images?.[0] || p.image || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
          }));
          setProducts(formatted);
          setLoading(false);
          return;
        }

        const res = await api.product.listProducts();
        setProducts(res.data.data);
      } catch (err) {
        console.error('獲取商品失敗，使用備用數據');
        setProducts([
          { id: 'p1', name: 'Logo Print Sweatshirt', price: 2280, isSale: true, image: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop' },
          { id: 'p2', name: 'Canvas Tote Bag Large', price: 1580, isSale: false, image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=800&auto=format&fit=crop' },
        ]);
      } finally {
        setLoading(false);
      }
    };
    fetchProducts();
  }, []);

  return (
    <motion.main 
      initial="initial" animate="animate" exit="exit" variants={pageVariants}
      style={{ paddingTop: '120px', minHeight: '80vh' }}
    >
      <div className="container">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '30px' }}>
          <div>
            <p style={{ letterSpacing: '0.3em', fontSize: '0.75rem', color: '#999', marginBottom: '10px' }}>EXPLORE OUR COLLECTION</p>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              All Products <span style={{ fontWeight: 300, fontSize: '1.5rem', marginLeft: '10px' }}>所有商品</span>
            </h1>
          </div>
          <p style={{ color: '#666', fontSize: '0.9rem' }}>{filteredProducts.length} ITEMS</p>
        </div>

        {/* 搜尋列 */}
        <div style={{ 
          position: 'relative', 
          marginBottom: '50px',
          maxWidth: '500px'
        }}>
          <input
            id="product-search"
            type="text"
            placeholder="搜尋商品名稱 / Search products..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              width: '100%',
              padding: '14px 20px 14px 48px',
              border: '1px solid #ddd',
              borderRadius: '0',
              fontSize: '0.9rem',
              outline: 'none',
              transition: 'border-color 0.3s',
              background: '#fafafa',
              letterSpacing: '0.05em',
            }}
            onFocus={(e) => e.currentTarget.style.borderColor = '#111'}
            onBlur={(e) => e.currentTarget.style.borderColor = '#ddd'}
          />
          <svg 
            style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)', opacity: 0.4 }}
            width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.3-4.3" />
          </svg>
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              style={{
                position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.2rem',
                color: '#999', padding: '4px', lineHeight: 1
              }}
            >
              ✕
            </button>
          )}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '100px 0' }}>LOADING...</div>
        ) : filteredProducts.length > 0 ? (
          <div className="card-grid">
            {filteredProducts.map((p: any, i: number) => (
              <motion.div 
                key={p.id} className="product-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Link to={`/products/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="image-box" style={{ position: 'relative' }}>
                    <img src={p.image || p.images?.[0] || 'https://via.placeholder.com/400x500?text=No+Image'} alt={p.name} className="product-image" />
                    {p.isSale && <div style={{ position: 'absolute', bottom: '15px', left: '15px' }} className="sale-badge">SALE</div>}
                  </div>
                  <div className="product-info">
                    <p style={{ color: '#999', fontSize: '0.7rem', fontWeight: 700, marginBottom: '5px' }}>NEW ARRIVAL</p>
                    <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>{p.name}</h3>
                    <p className="product-price" style={{ marginTop: '10px', fontSize: '1rem' }}>NT$ {p.price?.toLocaleString() || p.price}</p>
                  </div>
                </Link>
                <button 
                  className="btn-primary" 
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(`/products/${p.id}`);
                  }}
                  style={{ marginTop: '20px', width: '100%', padding: '12px', fontSize: '0.75rem' }}
                >
                  VIEW DETAILS / 查看詳情
                </button>
              </motion.div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '100px 0', color: '#999' }}>
            {searchQuery ? `找不到包含「${searchQuery}」的商品` : '目前還沒有商品。'}
          </div>
        )}
      </div>
    </motion.main>
  );
};

export default ProductsPage;
