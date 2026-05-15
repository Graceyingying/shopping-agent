import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import './index.css';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { SellerDashboard } from './pages/SellerDashboard';
import { OrdersPage } from './pages/OrdersPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import ProductsPage from './pages/ProductsPage';
import { api } from './api/client';

// 動畫配置
const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 }
};

const HomePage = ({ campaigns, products, onAddToCart }: any) => {
  const navigate = useNavigate();
  return (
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
        <p style={{ letterSpacing: '0.5em', fontSize: '0.8rem', marginBottom: '20px', fontWeight: 600 }}>NEW ARRIVALS 2026</p>
        <h1>HUANG_<br/>WORLDWIDE</h1>
        <button 
          className="btn-primary" 
          style={{ marginTop: '30px' }}
          onClick={() => {
            const section = document.getElementById('best-sellers');
            section?.scrollIntoView({ behavior: 'smooth' });
          }}
        >
          EXPLORE NOW / 立即探索
        </button>
      </motion.div>
    </section>

    <div className="container">
      <section style={{ padding: '100px 0' }} id="campaigns">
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
              <Link to={`/campaigns/${c.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                <div className="image-box">
                  <img src={c.image} alt={c.name} className="product-image" />
                </div>
                <div className="product-info">
                  <p style={{ color: 'var(--text-muted)', fontSize: '0.7rem', fontWeight: 700 }}>{c.country || 'GLOBAL'}</p>
                  <h3 style={{ marginTop: '8px' }}>{c.name}</h3>
                  <button className="btn-primary" style={{ marginTop: '15px', padding: '10px 20px', background: 'transparent', border: '1px solid #000', color: '#000' }}>
                    ENTER / 進入連線
                  </button>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      <section style={{ padding: '0 0 100px' }} id="best-sellers">
        <h2 className="section-title">熱門單品 BEST SELLERS</h2>
        <div className="card-grid">
          {(products.filter((p: any) => p.isBestSeller).length > 0 
            ? products.filter((p: any) => p.isBestSeller) 
            : products
          ).map((p: any, i: number) => (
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
                onClick={(e) => { 
                  e.preventDefault(); 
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
      </section>
    </div>
  </motion.main>
  );
};

function App() {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [user, setUser] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('app_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [cartItems, setCartItems] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('app_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('app_cart', JSON.stringify(cartItems));
  }, [cartItems]);

  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // 優先讀取模擬行程
        const savedCampaigns = localStorage.getItem('mockCampaigns');
        const savedProducts = localStorage.getItem('mockProducts');

        if (savedCampaigns) {
          setCampaigns(JSON.parse(savedCampaigns).map((c: any) => ({
            ...c,
            image: c.image || 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=800&auto=format&fit=crop'
          })));
        } else {
          // API Fallback for Campaigns
          const campRes = await api.product.listCampaigns({ limit: 4 });
          setCampaigns(campRes.data.data);
        }

        if (savedProducts) {
          setProducts(JSON.parse(savedProducts).map((p: any) => ({
            ...p,
            price: typeof p.price === 'string' ? Number(p.price.replace(/[^0-9]/g, '')) : p.price,
            image: p.images?.[0] || p.image || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
          })));
        } else {
          // API Fallback for Products
          const prodRes = await api.product.listProducts({ limit: 4 });
          setProducts(prodRes.data.data);
        }

      } catch (err) {
        console.error('API 連線失敗，已嘗試從本地存取');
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
            {(user?.role === 'seller' || user?.role === 'admin') && (
              <Link to="/seller" style={{ color: '#999', fontSize: '0.75rem' }}>賣家後台</Link>
            )}
          </div>

          <div style={{ display: 'flex', gap: '25px', alignItems: 'center' }}>
            {user ? (
              <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                <Link to="/orders" style={{ textDecoration: 'none', color: '#000', fontSize: '0.8rem', fontWeight: 600 }}>我的訂單</Link>
                <span onClick={() => { setUser(null); localStorage.removeItem('app_user'); }} style={{ fontSize: '0.8rem', color: '#999', cursor: 'pointer' }}>登出</span>
              </div>
            ) : (
              <span onClick={() => setIsAuthOpen(true)} style={{ cursor: 'pointer', fontSize: '1.2rem' }}>👤</span>
            )}
            <div style={{ position: 'relative' }}>
              <span 
                onClick={() => setIsNotificationsOpen(!isNotificationsOpen)} 
                style={{ cursor: 'pointer', fontSize: '1.2rem' }}
              >
                🔔
              </span>
              
              <AnimatePresence>
                {isNotificationsOpen && (
                  <motion.div 
                    initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 10 }}
                    style={{ 
                      position: 'absolute', top: '40px', right: '-10px', width: '300px', 
                      background: 'white', boxShadow: '0 10px 40px rgba(0,0,0,0.1)', 
                      padding: '20px', zIndex: 1000, border: '1px solid #eee' 
                    }}
                  >
                    <h4 style={{ fontSize: '0.75rem', letterSpacing: '0.1em', marginBottom: '15px', borderBottom: '1px solid #eee', paddingBottom: '10px' }}>NOTIFICATIONS</h4>
                    <div style={{ fontSize: '0.8rem', color: '#666' }}>
                      <div style={{ marginBottom: '15px', paddingBottom: '15px', borderBottom: '1px dotted #eee' }}>
                        <p style={{ color: '#000', fontWeight: 600 }}>歡迎來到 HUANG_WORLDWIDE</p>
                        <p style={{ fontSize: '0.7rem', marginTop: '5px' }}>您的帳號已準備就緒，開始探索全球連線商品吧！</p>
                      </div>
                      <div style={{ color: '#999', textAlign: 'center', padding: '10px 0' }}>暫無更多新通知</div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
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
            <Route path="/products" element={<ProductsPage onAddToCart={handleAddToCart} />} />
            <Route path="/products/:id" element={<ProductDetailPage onAddToCart={handleAddToCart} />} />
            <Route path="/checkout" element={<CheckoutPage items={cartItems} />} />
            <Route path="/campaigns" element={<CampaignsPage />} />
            <Route path="/campaigns/:id" element={<CampaignDetailPage onAddToCart={handleAddToCart} />} />
            <Route path="/seller" element={<SellerDashboard />} />
            <Route path="/orders" element={<OrdersPage />} />
          </Routes>
        </AnimatePresence>

        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} onSuccess={(t, u) => { setUser(u); localStorage.setItem('app_user', JSON.stringify(u)); }} />
        <CartDrawer 
          isOpen={isCartOpen} 
          onClose={() => setIsCartOpen(false)} 
          items={cartItems} 
          onRemove={(id) => setCartItems(p => p.filter(i => i.productId !== id))}
          isLoggedIn={!!user}
          onOpenAuth={() => setIsAuthOpen(true)}
        />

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
