import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import './index.css';
import { SellerDashboard } from './pages/SellerDashboard';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CampaignsPage } from './pages/CampaignsPage';
import { CampaignDetailPage } from './pages/CampaignDetailPage';
import ProductsPage from './pages/ProductsPage';
import { api } from './api/client';

import { supabase } from './lib/supabase';

const pageVariants = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 }
};

const HomePage = ({ campaigns, products }: any) => {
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
                  <button 
                    className="btn-primary" 
                    onClick={(e) => { e.preventDefault(); navigate(`/campaigns/${c.id}`); }}
                    style={{ marginTop: '15px', padding: '10px 20px', background: 'transparent', border: '1px solid #000', color: '#000' }}
                  >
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
          {(products.filter((p: any) => p.isbestseller).length > 0 
            ? products.filter((p: any) => p.isbestseller) 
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
                  <p className="product-price" style={{ marginTop: '10px' }}>NT$ {p.price?.toLocaleString() || p.price}</p>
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
      </section>
    </div>
  </motion.main>
  );
};

const AdminLogin = () => {
  const [password, setPassword] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const adminPassword = import.meta.env.VITE_ADMIN_PASSWORD || 'X=s/tTy5350';
    if (password === adminPassword) {
      localStorage.setItem('isAdmin', 'true');
      window.location.href = '/seller';
    } else {
      alert('密碼錯誤');
    }
  };

  return (
    <div style={{ paddingTop: '150px', minHeight: '60vh', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: '400px', padding: '40px', background: '#fff', border: '1px solid #eee' }}>
        <h2 style={{ textAlign: 'center', letterSpacing: '0.2em', marginBottom: '30px' }}>ADMIN LOGIN</h2>
        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <input 
            type="password" 
            placeholder="請輸入管理員密碼" 
            value={password}
            onChange={e => setPassword(e.target.value)}
            style={{ padding: '15px', border: '1px solid #ddd', outline: 'none' }}
          />
          <button type="submit" className="btn-primary" style={{ padding: '15px' }}>LOGIN</button>
        </form>
      </div>
    </div>
  );
};

function App() {
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const isAdmin = localStorage.getItem('isAdmin') === 'true';

  useEffect(() => {
    const fetchData = async () => {
      try {
        const { data: dbCampaigns, error: campErr } = await supabase.from('campaigns').select('*').order('created_at', { ascending: false });
        const { data: dbProducts, error: prodErr } = await supabase.from('products').select('*').order('created_at', { ascending: false });

        if (dbCampaigns && !campErr) {
          setCampaigns(dbCampaigns.map((c: any) => ({
            ...c,
            image: c.image || 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=800&auto=format&fit=crop'
          })));
        } else {
          const savedCampaigns = localStorage.getItem('mockCampaigns');
          if (savedCampaigns) {
            setCampaigns(JSON.parse(savedCampaigns).map((c: any) => ({
              ...c,
              image: c.image || 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=800&auto=format&fit=crop'
            })));
          } else {
            const campRes = await api.product.listCampaigns({ limit: 4 });
            setCampaigns(campRes.data.data);
          }
        }

        if (dbProducts && !prodErr) {
          setProducts(dbProducts.map((p: any) => ({
            ...p,
            price: Number(p.price) || 0,
            image: p.images?.[0] || p.image || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
          })));
        } else {
          const savedProducts = localStorage.getItem('mockProducts');
          if (savedProducts) {
            setProducts(JSON.parse(savedProducts).map((p: any) => ({
              ...p,
              price: typeof p.price === 'string' ? Number(p.price.replace(/[^0-9]/g, '')) : p.price,
              image: p.images?.[0] || p.image || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
            })));
          } else {
            const prodRes = await api.product.listProducts({ limit: 4 });
            setProducts(prodRes.data.data);
          }
        }
      } catch (err) {
        console.error('API 連線失敗，已嘗試從本地存取');
      }
    };
    fetchData();
  }, []);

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
            <Link to="/campaigns">連線行程</Link>
            {isAdmin && (
              <Link to="/seller" style={{ color: '#999', fontSize: '0.75rem' }}>管理後台</Link>
            )}
          </div>

          <div style={{ display: 'flex', gap: '25px', alignItems: 'center' }}>
            {isAdmin && (
               <span onClick={() => { localStorage.removeItem('isAdmin'); window.location.reload(); }} style={{ fontSize: '0.8rem', color: '#999', cursor: 'pointer' }}>登出</span>
            )}
          </div>
        </nav>

        <AnimatePresence mode="wait">
          <Routes>
            <Route path="/" element={<HomePage campaigns={campaigns} products={products} />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:id" element={<ProductDetailPage />} />
            <Route path="/campaigns" element={<CampaignsPage />} />
            <Route path="/campaigns/:id" element={<CampaignDetailPage />} />
            <Route path="/seller" element={isAdmin ? <SellerDashboard /> : <AdminLogin />} />
            <Route path="/admin-login" element={<AdminLogin />} />
          </Routes>
        </AnimatePresence>

        <footer style={{ background: '#f5f5f5', padding: '100px 40px', borderTop: '1px solid #ddd', marginTop: '100px' }}>
          <div className="container" style={{ textAlign: 'center', color: '#999', fontSize: '0.75rem', letterSpacing: '0.1em' }}>
            © 2026 HUANG WORLDWIDE. ALL RIGHTS RESERVED.
          </div>
        </footer>
      </div>
    </BrowserRouter>
  );
}

export default App;
