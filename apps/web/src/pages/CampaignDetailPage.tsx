import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';

export const CampaignDetailPage = ({ onAddToCart }: any) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [campaign, setCampaign] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 獲取行程資料
    const savedCampaigns = localStorage.getItem('mockCampaigns');
    if (savedCampaigns) {
      const parsed = JSON.parse(savedCampaigns);
      const found = parsed.find((c: any) => c.id === id);
      if (found) {
        setCampaign(found);
      }
    }

    // 獲取該行程的商品
    const savedProducts = localStorage.getItem('mockProducts');
    if (savedProducts) {
      const parsed = JSON.parse(savedProducts);
      // 篩選出 campaignId 符合的商品
      const filtered = parsed.filter((p: any) => p.campaignId === id).map((p: any) => ({
        ...p,
        price: typeof p.price === 'string' ? Number(p.price.replace(/[^0-9]/g, '')) : p.price,
        image: p.images?.[0] || p.image || 'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
      }));
      setProducts(filtered);
    }
    setLoading(false);
  }, [id]);

  if (loading) return <div style={{ paddingTop: '200px', textAlign: 'center' }}>LOADING...</div>;
  if (!campaign) return <div style={{ paddingTop: '200px', textAlign: 'center' }}>找不到該連線行程</div>;

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ paddingTop: '80px' }}>
      {/* 行程 Banner */}
      <div style={{ position: 'relative', height: '400px', overflow: 'hidden' }}>
        <img 
          src={campaign.image || 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=1600&auto=format&fit=crop'} 
          style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
          alt="" 
        />
        <div style={{ 
          position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, 
          background: 'rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', 
          alignItems: 'center', justifyContent: 'center', color: 'white'
        }}>
          <p style={{ letterSpacing: '0.4em', fontSize: '0.9rem', marginBottom: '15px' }}>{campaign.status || '進行中'}</p>
          <h1 style={{ fontSize: '3.5rem', fontWeight: 700, letterSpacing: '0.1em' }}>{campaign.name}</h1>
          <p style={{ marginTop: '20px', fontSize: '1.1rem' }}>{campaign.date}</p>
        </div>
      </div>

      {/* 商品列表 */}
      <div className="container" style={{ padding: '80px 40px' }}>
        <div style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', letterSpacing: '0.1em' }}>
            LOCAL SELECTION <span style={{ fontWeight: 300, fontSize: '1rem', marginLeft: '10px' }}>當地精選商品</span>
          </h2>
        </div>

        {products.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '100px 0', border: '1px dashed #ddd', color: '#999' }}>
            此行程目前還沒有商品上架
          </div>
        ) : (
          <div className="card-grid">
            {products.map((p: any, i: number) => (
              <motion.div 
                key={p.id} className="product-card"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
              >
                <Link to={`/products/${p.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                  <div className="image-box">
                    <img src={p.image} alt={p.name} className="product-image" />
                  </div>
                  <div className="product-info">
                    <h3 style={{ fontSize: '1rem', fontWeight: 600 }}>{p.name}</h3>
                    <p className="product-price" style={{ marginTop: '10px' }}>NT$ {p.price.toLocaleString()}</p>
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
        )}
      </div>
    </motion.div>
  );
};
