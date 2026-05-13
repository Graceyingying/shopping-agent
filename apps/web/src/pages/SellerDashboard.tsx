import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '../api/client';
import { ImageUpload } from '../components/ImageUpload';

type TabType = 'campaigns' | 'products' | 'orders';

export const SellerDashboard = () => {
  const [activeTab, setActiveTab] = useState<TabType>('campaigns');
  const [showModal, setShowModal] = useState(false);
  
  const { register, handleSubmit, reset, setValue } = useForm();

  // 模擬訂單數據
  const mockOrders = [
    { id: 'o1', orderNumber: 'ORD-20240512-A3F7K', buyer: '林小明', total: 3530, status: 'paid', statusLabel: '已付款' },
    { id: 'o2', orderNumber: 'ORD-20240510-B9X2L', buyer: '陳大華', total: 1580, status: 'pending_payment', statusLabel: '待付款' },
  ];

  const onSave = async (data: any) => {
    try {
      console.log('提交資料:', data);
      alert('儲存成功！');
      setShowModal(false);
      reset();
    } catch (err) {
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
        <h3 style={{ fontSize: '0.75rem', color: '#999', letterSpacing: '0.1em', marginBottom: '30px' }}>SELLER PANEL</h3>
        <nav style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button onClick={() => setActiveTab('campaigns')} style={{ padding: '12px 15px', textAlign: 'left', border: 'none', background: activeTab === 'campaigns' ? '#000' : 'transparent', color: activeTab === 'campaigns' ? '#fff' : '#333', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            連線行程管理
          </button>
          <button onClick={() => setActiveTab('products')} style={{ padding: '12px 15px', textAlign: 'left', border: 'none', background: activeTab === 'products' ? '#000' : 'transparent', color: activeTab === 'products' ? '#fff' : '#333', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            商品上架管理
          </button>
          <button onClick={() => setActiveTab('orders')} style={{ padding: '12px 15px', textAlign: 'left', border: 'none', background: activeTab === 'orders' ? '#000' : 'transparent', color: activeTab === 'orders' ? '#fff' : '#333', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            訂單處理中心
          </button>
        </nav>
      </aside>

      {/* 主要內容區 */}
      <main style={{ marginLeft: '240px', flex: 1, padding: '60px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
          <h2 style={{ textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            {activeTab === 'campaigns' && 'Campaigns 行程'}
            {activeTab === 'products' && 'Products 商品'}
            {activeTab === 'orders' && 'Orders 訂單'}
          </h2>
          {activeTab !== 'orders' && (
            <button onClick={() => { reset(); setShowModal(true); }} className="btn-primary" style={{ borderRadius: '0', padding: '12px 24px', fontSize: '0.85rem' }}>
              + 建立新{activeTab === 'campaigns' ? '行程' : '商品'}
            </button>
          )}
        </div>

        <div className="glass" style={{ background: 'white', borderRadius: '0', border: '1px solid #eee' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '2px solid #000', textAlign: 'left' }}>
                {activeTab === 'orders' ? (
                  <>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>訂單編號 NO.</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>買家 BUYER</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>總金額 AMOUNT</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>狀態 STATUS</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem', textAlign: 'right' }}>管理</th>
                  </>
                ) : (
                  <>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>名稱 NAME</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>狀態 STATUS</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>{activeTab === 'campaigns' ? '日期' : '價格'}</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem', textAlign: 'right' }}>操作</th>
                  </>
                )}
              </tr>
            </thead>
            <tbody>
              {activeTab === 'orders' ? (
                mockOrders.map(order => (
                  <tr key={order.id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                    <td style={{ padding: '20px', fontSize: '0.85rem', fontWeight: 600 }}>{order.orderNumber}</td>
                    <td style={{ padding: '20px', fontSize: '0.85rem' }}>{order.buyer}</td>
                    <td style={{ padding: '20px', fontSize: '0.85rem' }}>NT$ {order.total.toLocaleString()}</td>
                    <td style={{ padding: '20px' }}>
                      <span className="sale-badge" style={{ 
                        background: order.status === 'paid' ? '#059669' : '#d97706', 
                        margin: 0, padding: '4px 10px', fontSize: '0.7rem' 
                      }}>
                        {order.statusLabel}
                      </span>
                    </td>
                    <td style={{ padding: '20px', textAlign: 'right' }}>
                      <select style={{ padding: '6px', fontSize: '0.8rem', border: '1px solid #ddd', cursor: 'pointer' }}>
                        <option>更新狀態</option>
                        <option>標記為採購中</option>
                        <option>標記為已出貨</option>
                        <option>取消訂單</option>
                      </select>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td style={{ padding: '20px', fontSize: '0.9rem' }}>
                    {activeTab === 'campaigns' ? '2024 東京春季限定連線' : 'Logo Print Sweatshirt'}
                  </td>
                  <td style={{ padding: '20px' }}>
                    <span className="sale-badge" style={{ background: '#059669', margin: 0 }}>進行中</span>
                  </td>
                  <td style={{ padding: '20px', fontSize: '0.85rem', color: '#666' }}>
                     {activeTab === 'campaigns' ? '2024-05-12 ~ 05-20' : 'NT$ 2,280'}
                  </td>
                  <td style={{ padding: '20px', textAlign: 'right' }}>
                    <button style={{ background: 'none', border: 'none', fontWeight: 700, cursor: 'pointer', marginRight: '15px' }}>編輯</button>
                    <button style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer' }}>刪除</button>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </main>

      {/* Modal 保持不變 */}
      {showModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 3000 }}>
          <div className="glass" style={{ background: 'white', padding: '40px', width: '100%', maxWidth: '550px', borderRadius: '0' }}>
            <h3 style={{ textTransform: 'uppercase', marginBottom: '30px' }}>建立新{activeTab === 'campaigns' ? '行程' : '商品'}</h3>
            <form onSubmit={handleSubmit(onSave)}>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>名稱 NAME</label>
                <input {...register('name')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd' }} />
              </div>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>商品描述 DESCRIPTION</label>
                <textarea {...register('description')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd', minHeight: '80px' }} />
              </div>
              
              {/* 整合圖片上傳組件 */}
              <ImageUpload onUploadSuccess={(url) => {
                setValue('image', url); 
              }} />
              
              <button type="submit" className="btn-primary" style={{ width: '100%', padding: '15px' }}>儲存並發佈</button>
              <button type="button" onClick={() => setShowModal(false)} style={{ width: '100%', background: 'none', border: 'none', marginTop: '10px', cursor: 'pointer', fontSize: '0.8rem' }}>取消</button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
