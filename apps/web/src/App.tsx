import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import './index.css';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { SellerDashboard } from './pages/SellerDashboard';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { api } from './api/client';

// 動畫配置
const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 }
};

const HomePage = ({ campaigns, products, onAddToCart }: any) => (
  <motion.main 
    initial="initial" animate="animate" exit="exit" variants={pageVariants} transition={{ duration: 0.6 }}
    style={{ paddingTop: '80px' }}
  >
    <section className="hero-section">
      <motion.div 
        className="hero-content"
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
      >
        <p style={{ letterSpacing: '0.5em', fontSize: '0.8rem', marginBottom: '20px', fontWeight: 600 }}>NEW ARRIVALS 2024</p>
        <h1>HUANG_<br/>WORLDWIDE</h1>
        <button className="btn-primary" style={{ marginTop: '30px' }}>EXPLORE NOW / 立即探索</button>
      </motion.div>
    </section>

    <div className="container">
      <section style={{ padding: '100px 0' }}>
        <h2 className="section-title">連線行程 CAMPAIGNS</h2>
        <div className="card-grid">
          {campaigns.map((c: any, i: number) => (
            <motion.div 
              key={c.id} className="product-card"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              viewport={{ once: true }}
            >
              <div className="image-box">
                <img src={c.image} alt={c.name} className="product-image" />
              </div>
              <div className="product-info">
                <p style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 700 }}>{c.country || 'GLOBAL'}</p>
                <h3 style={{ marginTop: '8px' }}>{c.name}</h3>
              </div>
            </motion.div>
          ))}
        </div>
      </section>

      <section style={{ padding: '0 0 100px' }}>
        <h2 className="section-title">熱門單品 BEST SELLERS</h2>
        <div className="card-grid">
          {products.map((p: any, i: number) => (
            <motion.div 
              key={p.id} className="product-card"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.1 }}
              viewport={{ once: true }}
            >
              <Link to={`/products/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="image-box" style={{ position: 'relative' }}>
                  <img src={p.image || p.images?.[0]} alt={p.name} className="product-image" />
                  {p.isSale && <div style={{ position: 'absolute', bottom: '15px', left: '15px' }} className="sale-badge">SALE</div>}
                </div>
                <div className="product-info">
                  <h3>{p.name}</h3>
                  <p className="product-price" style={{ marginTop: '10px' }}>NT$ {p.price.toLocaleString()}</p>
                </div>
              </Link>
              <button 
                className="btn-primary" 
                onClick={(e) => { e.preventDefault(); onAddToCart(p); }}
                style={{ marginTop: '20px', width: '100%', padding: '12px', fontSize: '0.75rem' }}
              >
                ADD TO CART
              </button>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  </motion.main>
);

function App() {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [cartItems, setCartItems] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [campRes, prodRes] = await Promise.all([
          api.product.listCampaigns({ limit: 4 }),
          api.product.listProducts({ limit: 4 })
        ]);
        setCampaigns(campRes.data.data);
        setProducts(prodRes.data.data);
      } catch (err) {
        // Fallback
        setCampaigns([
          { id: '1', name: 'Tokyo Pop-up Store', country: 'JAPAN', image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=800&auto=format&fit=crop' },
          { id: '2', name: 'Paris Selection', country: 'FRANCE', image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=800&auto=format&fit=crop' },
          { id: '3', name: 'Seoul Essentials', country: 'KOREA', image: 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?q=80&w=800&auto=format&fit=crop' },
          { id: '4', name: 'London Classics', country: 'UK', image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=800&auto=format&fit=crop' }
        ]);
        setProducts([
          { id: 'p1', name: 'Logo Print Sweatshirt', price: 2280, isSale: true, image: 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop' },
          { id: 'p2', name: 'Canvas Tote Bag Large', price: 1580, isSale: false, image: 'https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=800&auto=format&fit=crop' },
          { id: 'p3', name: 'Beanie with Embroidery', price: 980, isSale: true, image: 'https://images.unsplash.com/photo-1576871337622-98d48d1cf021?q=80&w=800&auto=format&fit=crop' },
          { id: 'p4', name: 'Classic Oversized Tee', price: 1280, isSale: false, image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?q=80&w=800&auto=format&fit=crop' }
        ]);
      }
    };
    fetchData();
  }, []);

  const handleAddToCart = (p: any) => {
    setCartItems(prev => {
      const existing = prev.find(item => item.productId === (p.id || p.productId));
      if (existing) return prev.map(item => item.productId === (p.id || p.productId) ? { ...item, quantity: item.quantity + 1 } : item);
      return [...prev, { productId: p.id || p.productId, productName: p.name, price: p.price, quantity: 1, image: p.image || p.images?.[0] }];
    });
    setIsCartOpen(true);
  };

  return (
    <BrowserRouter>
      <div className="app">
        <nav className="nav-container">
          <Link to="/" style={{ textDecoration: 'none', color: 'inherit' }}>
            <div className="logo-container">
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                <div style={{ position: 'relative', width: '32px', height: '32px', marginBottom: '2px' }}>
                  <span style={{ fontSize: '24px', fontWeight: 900, fontFamily: 'serif' }}>H</span>
                  <div style={{ position: 'absolute', top: '0', right: '-10px', fontSize: '14px', transform: 'rotate(-10deg)' }}>✈</div>
                </div>
                <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.4em' }}>HUANG</span>
              </div>
            </div>
          </Link>
          
          <div className="nav-links">
            <Link to="/products">所有商品</Link>
            <Link to="/campaigns">代購連線</Link>
            <Link to="/seller" style={{ color: '#999', fontSize: '0.75rem' }}>賣家後台</Link>
          </div>

          <div style={{ display: 'flex', gap: '25px', alignItems: 'center' }}>
            {user ? (
              <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                <Link to="/orders" style={{ textDecoration: 'none', color: '#000', fontSize: '0.8rem', fontWeight: 600 }}>我的訂單</Link>
                <span onClick={() => setUser(null)} style={{ fontSize: '0.8rem', color: '#999', cursor: 'pointer' }}>登出</span>
              </div>
            ) : (
              <span onClick={() => setIsAuthOpen(true)} style={{ cursor: 'pointer', fontSize: '1.2rem' }}>👤</span>
            )}
            <span style={{ cursor: 'pointer', fontSize: '1.2rem' }}>🔔</span>
            <span onClick={() => setIsCartOpen(true)} style={{ cursor: 'pointer', position: 'relative', fontSize: '1.2rem' }}>
              🛒 {cartItems.length > 0 && (
                <motion.span 
                  initial={{ scale: 0 }} animate={{ scale: 1 }}
                  style={{ position: 'absolute', top: '-10px', right: '-10px', background: 'red', color: 'white', borderRadius: '50%', padding: '2px 6px', fontSize: '10px' }}
                >
                  {cartItems.length}
                </motion.span>
              )}
            </span>
          </div>
        </nav>

        <AnimatePresence mode="wait">
          <Routes>
            <Route path="/" element={<HomePage campaigns={campaigns} products={products} onAddToCart={handleAddToCart} />} />
            <Route path="/products/:id" element={<ProductDetailPage onAddToCart={handleAddToCart} />} />
            <Route path="/checkout" element={<CheckoutPage items={cartItems} />} />
            <Route path="/campaigns" element={<CampaignsPage />} />
            <Route path="/seller" element={<SellerDashboard />} />
            <Route path="/orders" element={<OrdersPage />} />
          </Routes>
        </AnimatePresence>

        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onSuccess={(t, u) => setUser(u)} />
        <CartDrawer isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} items={cartItems} onRemove={(id) => setCartItems(p => p.filter(i => i.productId !== id))} />

        <footer style={{ background: '#f5f5f5', padding: '100px 40px', borderTop: '1px solid #ddd', marginTop: '100px' }}>
          <div className="container" style={{ textAlign: 'center', color: '#999', fontSize: '0.75rem', letterSpacing: '0.1em' }}>
            © 2024 HUANG WORLDWIDE. ALL RIGHTS RESERVED.
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;
