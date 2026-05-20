import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { ImageUpload } from '../components/ImageUpload';
import { supabase } from '../lib/supabase';

type TabType = 'campaigns' | 'products';

export const SellerDashboard = () => {
  const [activeTab, setActiveTab] = useState<TabType>('campaigns');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  
  const { register, handleSubmit, reset, setValue } = useForm();

  const [mockProducts, setMockProducts] = useState<any[]>([]);
  const [mockCampaigns, setMockCampaigns] = useState<any[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        const { data: dbCampaigns } = await supabase.from('campaigns').select('*').order('created_at', { ascending: false });
        const { data: dbProducts } = await supabase.from('products').select('*').order('created_at', { ascending: false });
        
        if (dbCampaigns) {
          setMockCampaigns(dbCampaigns);
        } else {
          const saved = localStorage.getItem('mockCampaigns');
          if (saved) setMockCampaigns(JSON.parse(saved));
        }

        if (dbProducts) {
          setMockProducts(dbProducts.map(p => ({ ...p, price: Number(p.price) || 0 })));
        } else {
          const saved = localStorage.getItem('mockProducts');
          if (saved) setMockProducts(JSON.parse(saved));
        }
      } catch (err) {
        console.error(err);
      }
    };
    loadData();
  }, []);

  const handleEdit = (item: any) => {
    setEditingItem(item);
    let defaultValues = { ...item };
    if (item.price) {
      defaultValues.price = typeof item.price === 'string' ? item.price.replace(/[^0-9]/g, '') : item.price;
    }
    if (Array.isArray(item.tags)) {
      defaultValues.tags = item.tags.join(', ');
    }
    reset(defaultValues);
    setShowModal(true);
  };

  const onSave = async (data: any) => {
    try {
      if (editingItem) {
        if (activeTab === 'products') {
          const updated = {
            name: data.name,
            description: data.description,
            shippinginfo: data.shippingInfo,
            campaignid: data.campaignId || null,
            images: data.images || [],
            sizes: data.sizes || [],
            isbestseller: data.isBestSeller || false,
            tags: data.tags ? data.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
            price: data.price ? Number(data.price) : 0
          };
          const { error } = await supabase.from('products').update(updated).eq('id', editingItem.id);
          if (error) throw error;
          setMockProducts(mockProducts.map(p => p.id === editingItem.id ? { ...p, ...updated } : p));
        } else {
          const updated = {
            name: data.name,
            date: data.date,
            image: data.image || ''
          };
          const { error } = await supabase.from('campaigns').update(updated).eq('id', editingItem.id);
          if (error) throw error;
          setMockCampaigns(mockCampaigns.map(c => c.id === editingItem.id ? { ...c, ...updated } : c));
        }
      } else {
        if (activeTab === 'products') {
          const newItem = { 
            id: Date.now().toString(), 
            name: data.name || '未命名商品', 
            description: data.description || '',
            shippinginfo: data.shippingInfo || '',
            campaignid: data.campaignId || null,
            images: data.images || [], 
            sizes: data.sizes || [],   
            isbestseller: data.isBestSeller || false,
            tags: data.tags ? data.tags.split(',').map((t: string) => t.trim()).filter(Boolean) : [],
            status: '進行中', 
            price: data.price ? Number(data.price) : 0 
          };
          const { error } = await supabase.from('products').insert(newItem);
          if (error) throw error;
          setMockProducts([newItem, ...mockProducts]);
        } else if (activeTab === 'campaigns') {
          const newItem = { 
            id: Date.now().toString(), 
            name: data.name || '未命名行程', 
            status: '進行中', 
            date: data.date || '剛建立',
            image: data.image || ''
          };
          const { error } = await supabase.from('campaigns').insert(newItem);
          if (error) throw error;
          setMockCampaigns([newItem, ...mockCampaigns]);
        }
      }
      
      alert('儲存成功！');
      setShowModal(false);
      setEditingItem(null);
      reset({});
    } catch (err) {
      console.error(err);
      alert('儲存失敗');
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', background: '#fcfcfc', paddingTop: '80px' }}>
      {/* 側邊導航 */}
      <aside style={{
        width: '240px', background: 'white', borderRight: '1px solid #eee',
        padding: '40px 20px', position: 'fixed', top: '80px', bottom: 0
      }}>
        <h3 style={{ fontSize: '0.75rem', color: '#999', letterSpacing: '0.1em', marginBottom: '30px' }}>ADMIN PANEL</h3>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button onClick={() => setActiveTab('campaigns')} style={{ padding: '12px 15px', textAlign: 'left', border: 'none', background: activeTab === 'campaigns' ? '#000' : 'transparent', color: activeTab === 'campaigns' ? '#fff' : '#333', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            連線行程管理
          </button>
          <button onClick={() => setActiveTab('products')} style={{ padding: '12px 15px', textAlign: 'left', border: 'none', background: activeTab === 'products' ? '#000' : 'transparent', color: activeTab === 'products' ? '#fff' : '#333', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            商品上架管理
          </button>
        </nav>
      </aside>

      {/* 主要內容區 */}
      <main style={{ marginLeft: '240px', flex: 1, padding: '60px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <h2 style={{ textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            {activeTab === 'campaigns' && 'Campaigns 行程管理'}
            {activeTab === 'products' && 'Products 商品管理'}
          </h2>
          <button onClick={() => { setEditingItem(null); reset({}); setShowModal(true); }} className="btn-primary" style={{ borderRadius: '0', padding: '12px 24px', fontSize: '0.85rem' }}>
            + 建立新{activeTab === 'campaigns' ? '行程' : '商品'}
          </button>
        </div>

        <div className="glass" style={{ background: 'white', borderRadius: '0', border: '1px solid #eee' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #000', textAlign: 'left' }}>
                <th style={{ padding: '20px', fontSize: '0.75rem' }}>名稱 NAME</th>
                <th style={{ padding: '20px', fontSize: '0.75rem' }}>狀態 STATUS</th>
                <th style={{ padding: '20px', fontSize: '0.75rem' }}>{activeTab === 'campaigns' ? '日期' : '價格'}</th>
                <th style={{ padding: '20px', fontSize: '0.75rem', textAlign: 'right' }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {((activeTab === 'products' ? mockProducts : mockCampaigns) || []).map(item => (
                <tr key={item.id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                  <td style={{ padding: '20px', fontSize: '0.9rem' }}>
                    {item.name}
                  </td>
                  <td style={{ padding: '20px' }}>
                    <span className="sale-badge" style={{ background: '#059669', margin: 0 }}>{item.status}</span>
                  </td>
                  <td style={{ padding: '20px', fontSize: '0.85rem', color: '#666' }}>
                     {item.price ? `NT$ ${item.price.toLocaleString()}` : item.date}
                  </td>
                  <td style={{ padding: '20px', textAlign: 'right' }}>
                    <button onClick={() => handleEdit(item)} style={{ background: 'none', border: 'none', fontWeight: 700, cursor: 'pointer', marginRight: '15px' }}>編輯</button>
                    <button onClick={async () => {
                      if (window.confirm('確定要刪除嗎？')) {
                        if (activeTab === 'products') {
                          const { error } = await supabase.from('products').delete().eq('id', item.id);
                          if (error) alert('刪除失敗');
                          else setMockProducts(mockProducts.filter(p => p.id !== item.id));
                        } else {
                          const { error } = await supabase.from('campaigns').delete().eq('id', item.id);
                          if (error) alert('刪除失敗');
                          else setMockCampaigns(mockCampaigns.filter(c => c.id !== item.id));
                        }
                      }
                    }} style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer' }}>刪除</button>
                  </td>
                </tr>
              ))}
              {((activeTab === 'products' ? mockProducts : mockCampaigns) || []).length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: '40px', textAlign: 'center', color: '#999' }}>
                    目前尚無資料
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>

      {/* Modal */}
      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000 }}>
          <div className="glass" style={{ 
            background: 'white', padding: '40px', width: '100%', maxWidth: '550px', borderRadius: '0',
            maxHeight: '90vh', overflowY: 'auto', position: 'relative'
          }}>
            <h3 style={{ textTransform: 'uppercase', marginBottom: '30px' }}>{editingItem ? '編輯' : '建立新'}{activeTab === 'campaigns' ? '行程' : '商品'}</h3>
            <form onSubmit={handleSubmit(onSave)}>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>名稱 NAME</label>
                <input {...register('name', { required: true })} style={{ width: '100%', padding: '12px', border: '1px solid #ddd' }} />
              </div>

              {activeTab === 'products' && (
                <>
                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>商品描述 DESCRIPTION</label>
                    <textarea {...register('description')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd', minHeight: '80px' }} />
                  </div>
                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>關聯連線行程 CAMPAIGN</label>
                    <select {...register('campaignId')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd', background: 'white' }}>
                      <option value="">不指定 (一般商品)</option>
                      {mockCampaigns.map(c => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </div>
                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>價格 PRICE (NT$)</label>
                    <input type="number" {...register('price', { required: true })} style={{ width: '100%', padding: '12px', border: '1px solid #ddd' }} />
                  </div>
                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>配送資訊 SHIPPING INFO</label>
                    <textarea 
                      {...register('shippingInfo')} 
                      placeholder="例如: 此為預購商品，預計 7-14 個工作天出貨。" 
                      style={{ width: '100%', padding: '12px', border: '1px solid #ddd', minHeight: '80px' }} 
                    />
                  </div>
                  <div style={{ marginBottom: '25px' }}>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '12px' }}>SELECT SIZES / 可選尺碼</label>
                    <div style={{ display: 'flex', gap: '15px', flexWrap: 'wrap' }}>
                      {['S', 'M', 'L', 'XL', 'FREE'].map(size => (
                        <label key={size} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.85rem', cursor: 'pointer' }}>
                          <input type="checkbox" value={size} {...register('sizes')} /> {size}
                        </label>
                      ))}
                    </div>
                  </div>
                  <div style={{ marginBottom: '25px', padding: '15px', background: '#fef3c7', border: '1px solid #fde68a' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem', fontWeight: 700, cursor: 'pointer', color: '#d97706' }}>
                      <input type="checkbox" {...register('isBestSeller')} style={{ width: '18px', height: '18px' }} /> 
                      設為熱門商品 (顯示於首頁 BEST SELLERS 區塊)
                    </label>
                  </div>
                  <div style={{ marginBottom: '25px' }}>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>隱藏標籤 HASHTAGS <span style={{ fontWeight: 400, color: '#999' }}>(顧客不可見，僅用於搜尋)</span></label>
                    <input 
                      {...register('tags')} 
                      placeholder="用逗號分隔，例如：韓國,外套,冬季,保暖" 
                      style={{ width: '100%', padding: '12px', border: '1px solid #ddd', fontSize: '0.85rem' }} 
                    />
                    <p style={{ fontSize: '0.7rem', color: '#999', marginTop: '6px' }}>這些標籤不會顯示在商品頁面，但顧客搜尋時可以透過這些關鍵字找到此商品。</p>
                  </div>
                  <ImageUpload 
                    initialImages={editingItem?.images || []}
                    onUploadSuccess={(urls) => {
                      setValue('images', urls); 
                    }} 
                  />
                </>
              )}

              {activeTab === 'campaigns' && (
                <>
                  <div style={{ marginBottom: '20px' }}>
                    <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>日期 DATE</label>
                    <input {...register('date')} placeholder="例如: 2024-05-12 ~ 05-20" style={{ width: '100%', padding: '12px', border: '1px solid #ddd' }} />
                  </div>
                  <ImageUpload 
                    initialImages={editingItem?.image ? [editingItem.image] : []}
                    onUploadSuccess={(urls) => {
                      setValue('image', urls[0]);
                    }} 
                  />
                </>
              )}
              
              <button type="submit" className="btn-primary" style={{ width: '100%', padding: '15px', marginTop: '20px' }}>儲存</button>
              <button type="button" onClick={() => setShowModal(false)} style={{ width: '100%', background: 'none', border: 'none', marginTop: '10px', cursor: 'pointer', fontSize: '0.8rem' }}>取消</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
