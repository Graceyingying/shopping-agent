import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';
import { supabase } from '../lib/supabase';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<any>(null);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const { data: found, error } = await supabase.from('products').select('*').eq('id', id).single();
        if (found && !error) {
          setProduct({
            ...found,
            price: Number(found.price) || 0,
            images: found.images && found.images.length > 0 ? found.images : (found.image ? [found.image] : [
              'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
            ]),
            sizes: found.sizes && found.sizes.length > 0 ? found.sizes : ['S', 'M', 'L', 'XL'],
            shippingInfo: found.shippinginfo || '此為展示商品。'
          });
          return;
        }
      } catch (err) {
        console.error('從 Supabase 獲取商品詳情失敗，嘗試從本地獲取');
      }

      // 優先從 localStorage 尋找模擬數據
      const savedProducts = localStorage.getItem('mockProducts');
      if (savedProducts) {
        const parsed = JSON.parse(savedProducts);
        const found = parsed.find((p: any) => p.id === id);
        
        if (found) {
          setProduct({
            ...found,
            price: typeof found.price === 'string' ? Number(found.price.replace(/[^0-9]/g, '')) : found.price,
            images: found.images && found.images.length > 0 ? found.images : (found.image ? [found.image] : [
              'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
            ]),
            sizes: found.sizes && found.sizes.length > 0 ? found.sizes : ['S', 'M', 'L', 'XL'],
            shippingInfo: found.shippingInfo || '此為展示商品。'
          });
          return;
        }
      }

      // 如果找不到，才顯示預設數據
      setProduct({
        id,
        name: 'LOGO PRINT OVERSIZED SWEATSHIRT',
        price: 2280,
        description: '這是一款高品質的重磅水洗大學 T，採用寬鬆剪裁設計。正面帶有品牌經典飛機標誌絲網印刷，質感細膩且耐穿。',
        images: [
          'https://images.unsplash.com/photo-1556821840-3a63f95609a7?q=80&w=800&auto=format&fit=crop'
        ],
        sizes: ['S', 'M', 'L', 'XL'],
        shippingInfo: '此為展示商品。'
      });
    };

    fetchProduct();
  }, [id]);

  if (!product) return <div style={{ paddingTop: '200px', textAlign: 'center' }}>載入中...</div>;

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '160px 40px 100px', display: 'flex', gap: '60px' }}>
      {/* 左側圖片區 */}
      <div style={{ flex: 1.5 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {product.images.map((img: string, idx: number) => (
            <div key={idx} style={{ background: '#f8f8f8', width: '100%', aspectRatio: '1' }}>
              <img src={img} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
            </div>
          ))}
        </div>
      </div>

      {/* 右側資訊區 (Sticky) */}
      <div style={{ flex: 1, position: 'sticky', top: '160px', height: 'fit-content' }}>
        <p style={{ fontSize: '0.75rem', fontWeight: 700, letterSpacing: '0.1em', color: '#999', marginBottom: '10px' }}>NEW ARRIVAL</p>
        <h1 style={{ fontSize: '1.8rem', letterSpacing: '0.05em', marginBottom: '15px' }}>{product.name}</h1>
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: '40px' }}>NT$ {product.price?.toLocaleString() || product.price}</h2>

        {product.sizes && product.sizes.length > 0 && (
          <div style={{ marginBottom: '30px' }}>
            <p style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '12px' }}>AVAILABLE SIZES / 可選尺寸</p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              {product.sizes.map((size: string) => (
                <div 
                  key={size}
                  style={{
                    width: '50px', height: '50px', border: '1px solid #ddd',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    background: '#fafafa', color: '#666',
                    fontWeight: 700
                  }}
                >
                  {size}
                </div>
              ))}
            </div>
          </div>
        )}

        <div style={{ borderTop: '1px solid #eee', paddingTop: '30px', marginTop: '20px' }}>
          <details open style={{ marginBottom: '20px' }}>
            <summary style={{ fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', marginBottom: '10px' }}>DESCRIPTION / 商品描述</summary>
            <p style={{ fontSize: '0.9rem', color: '#666', lineHeight: '1.8' }}>{product.description}</p>
          </details>
          
          <details style={{ marginBottom: '20px' }}>
            <summary style={{ fontWeight: 700, fontSize: '0.85rem', cursor: 'pointer', marginBottom: '10px' }}>SHIPPING / 配送資訊</summary>
            <p style={{ fontSize: '0.9rem', color: '#666', lineHeight: '1.8' }}>{product.shippingInfo}</p>
          </details>
        </div>
      </div>
    </div>
  );
};
