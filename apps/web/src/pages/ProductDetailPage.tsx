import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../api/client';

interface ProductDetailPageProps {
  onAddToCart: (product: any) => void;
}

export const ProductDetailPage: React.FC<ProductDetailPageProps> = ({ onAddToCart }) => {
  const { id } = useParams<{ id: string }>();
  const [product, setProduct] = useState<any>(null);
  const [selectedSize, setSelectedSize] = useState('');

  useEffect(() => {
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
          shippingInfo: found.shippingInfo || '此為日本代購預購商品，預計 7-14 個工作天出貨。'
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
      shippingInfo: '此為日本代購預購商品，預計 7-14 個工作天出貨。'
    });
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
        <h2 style={{ fontSize: '1.4rem', fontWeight: 800, marginBottom: '40px' }}>NT$ {product.price.toLocaleString()}</h2>

        <div style={{ marginBottom: '30px' }}>
          <p style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '12px' }}>SELECT SIZE / 選擇尺寸</p>
          <div style={{ display: 'flex', gap: '10px' }}>
            {product.sizes.map((size: string) => (
              <button 
                key={size}
                onClick={() => setSelectedSize(size)}
                style={{
                  width: '50px', height: '50px', border: '1px solid #000',
                  background: selectedSize === size ? '#000' : 'white',
                  color: selectedSize === size ? 'white' : '#000',
                  fontWeight: 700, cursor: 'pointer', transition: '0.2s'
                }}
              >
                {size}
              </button>
            ))}
          </div>
        </div>

        <button 
          onClick={() => {
            if (product.sizes && product.sizes.length > 0 && !selectedSize) {
              alert('請先選擇一個尺碼 / PLEASE SELECT A SIZE');
              return;
            }
            onAddToCart({ ...product, selectedSize });
          }}
          className="btn-primary" 
          style={{ width: '100%', padding: '20px', borderRadius: '0', fontSize: '1rem', fontWeight: 700, marginBottom: '40px' }}
        >
          ADD TO CART / 加入購物車
        </button>

        <div style={{ borderTop: '1px solid #eee', paddingTop: '30px' }}>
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
