import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { api } from '../api/client';

export const CampaignsPage = () => {
  const [campaigns, setCampaigns] = useState<any[]>([]);

  useEffect(() => {
    const fetchCampaigns = async () => {
      try {
        const res = await api.product.listCampaigns();
        setCampaigns(res.data.data);
      } catch (err) {
        // 模擬數據
        setCampaigns([
          { id: '1', name: 'Tokyo Pop-up Store', country: 'JAPAN', image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?q=80&w=800&auto=format&fit=crop', status: 'Active' },
          { id: '2', name: 'Paris Selection', country: 'FRANCE', image: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?q=80&w=800&auto=format&fit=crop', status: 'Active' },
          { id: '3', name: 'Seoul Essentials', country: 'KOREA', image: 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?q=80&w=800&auto=format&fit=crop', status: 'Coming Soon' },
          { id: '4', name: 'London Classics', country: 'UK', image: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?q=80&w=800&auto=format&fit=crop', status: 'Ended' }
        ]);
      }
    };
    fetchCampaigns();
  }, []);

  return (
    <motion.div 
      initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      style={{ maxWidth: '1400px', margin: '0 auto', padding: '160px 40px 100px' }}
    >
      <header style={{ textAlign: 'center', marginBottom: '80px' }}>
        <p style={{ letterSpacing: '0.4em', fontSize: '0.8rem', color: '#999', marginBottom: '15px' }}>GLOBAL CONNECTIONS</p>
        <h1 style={{ fontSize: '3rem', textTransform: 'uppercase', letterSpacing: '0.1em' }}>連線行程</h1>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '40px' }}>
        {campaigns.map(c => (
          <div key={c.id} style={{ position: 'relative', overflow: 'hidden', height: '500px' }}>
            <img src={c.image} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
            <div style={{ 
              position: 'absolute', bottom: 0, left: 0, right: 0, 
              padding: '40px', background: 'linear-gradient(transparent, rgba(0,0,0,0.7))',
              color: 'white'
            }}>
              <p style={{ fontSize: '0.8rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '10px' }}>{c.country}</p>
              <h2 style={{ fontSize: '1.8rem', marginBottom: '20px' }}>{c.name}</h2>
              <button className="btn-primary" style={{ background: 'white', color: 'black' }}>進入連線</button>
            </div>
            {c.status !== 'Active' && (
              <div style={{ 
                position: 'absolute', top: '20px', right: '20px', 
                background: 'white', color: 'black', padding: '5px 15px', 
                fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase'
              }}>
                {c.status}
              </div>
            )}
          </div>
        ))}
      </div>
    </motion.div>
  );
};
