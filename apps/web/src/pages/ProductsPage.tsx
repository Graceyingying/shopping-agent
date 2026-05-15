import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { api } from '../api/client';

const pageVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 }
};

const ProductsPage = ({ onAddToCart }: any) => {
  const navigate = useNavigate();
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchProducts = async () => {
      try {
        // 優先從 localStorage 獲取賣家新增的模擬數據
        const savedProducts = localStorage.getItem('mockProducts');
        if (savedProducts) {
          const parsed = JSON.parse(savedProducts);
          // 轉換格式以符合展示需求 (處理價格字串)
          const formatted = parsed.map((p: any) => ({
            ...p,
            price: typeof p.price === 'string' ? Number(p.price.replace(/[^0-9]/g, '')) : p.price,
            image: p.images?.[0] || p.image || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
          }));
          setProducts(formatted);
          setLoading(false);
          return;
        }

        // 如果沒有模擬數據，才嘗試呼叫 API
        const res = await api.product.listProducts();
        setProducts(res.data.data);
      } catch (err) {
        console.error('獲取商品失敗，使用備用數據');
        // 備用預設數據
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
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: '60px' }}>
          <div>
            <p style={{ letterSpacing: '0.3em', fontSize: '0.75rem', color: '#999', marginBottom: '10px' }}>EXPLORE OUR COLLECTION</p>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              All Products <span style={{ fontWeight: 300, fontSize: '1.5rem', marginLeft: '10px' }}>所有商品</span>
            </h1>
          </div>
          <p style={{ color: '#666', fontSize: '0.9rem' }}>{products.length} ITEMS</p>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '100px 0' }}>LOADING...</div>
        ) : products.length > 0 ? (
          <div className="card-grid">
            {products.map((p: any, i: number) => (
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
                    <p className="product-price" style={{ marginTop: '10px', fontSize: '1rem' }}>NT$ {p.price.toLocaleString()}</p>
                  </div>
                </Link>
                <button 
                  className="btn-primary" 
                  onClick={() => {
                    if (p.sizes && p.sizes.length > 0) {
                      navigate(`/products/${p.id}`);
                    } else {
                      onAddToCart(p);
                    }
                  }}
                  style={{ marginTop: '20px', width: '100%', padding: '12px', fontSize: '0.75rem' }}
                >
                  {p.sizes && p.sizes.length > 0 ? 'SELECT OPTIONS' : 'ADD TO CART'}
                </button>
              </motion.div>
            ))}
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '100px 0', color: '#999' }}>
            目前還沒有商品。
          </div>
        )}
      </div>
    </motion.main>
  );
};

export default ProductsPage;
