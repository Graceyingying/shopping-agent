import React, { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '../api/client';
import { ImageUpload } from '../components/ImageUpload';

type TabType = 'campaigns' | 'products' | 'orders' | 'customers' | 'settings';

export const SellerDashboard = () => {
  const [activeTab, setActiveTab] = useState<TabType>('campaigns');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [searchOrderQuery, setSearchOrderQuery] = useState('');
  
  const { register, handleSubmit, reset, setValue } = useForm();

  const [mockOrders, setMockOrders] = useState<any[]>(() => {
    try {
      const stored = localStorage.getItem('mock_orders');
      if (stored) return JSON.parse(stored);
    } catch {}
    return [];
  });

  const [mockProducts, setMockProducts] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('mockProducts');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });

  const [mockCampaigns, setMockCampaigns] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('mockCampaigns');
      if (saved) return JSON.parse(saved);
    } catch {}
    return [];
  });
  
  const [mockCustomers, setMockCustomers] = useState<any[]>(() => {
    return [
      { id: 'u1', name: 'test (你本人)', email: '11tim92@gmail.com', status: 'verified', statusLabel: '已驗證', joined: '2026-05-14', orders: [{ id: 'o1', date: '2026-05-14', item: 'Logo Print Sweatshirt', amount: 2280 }] },
      { id: 'u2', name: '林小明', email: 'ming@example.com', status: 'verified', statusLabel: '已驗證', joined: '2026-05-12', orders: [] },
      { id: 'u3', name: '陳大華', email: 'hua@example.com', status: 'unverified', statusLabel: '未驗證', joined: '2026-05-10', orders: [] },
    ];
  });

  useEffect(() => {
    localStorage.setItem('mockProducts', JSON.stringify(mockProducts));
  }, [mockProducts]);

  useEffect(() => {
    localStorage.setItem('mock_orders', JSON.stringify(mockOrders));
  }, [mockOrders]);

  useEffect(() => {
    localStorage.setItem('mockCampaigns', JSON.stringify(mockCampaigns));
  }, [mockCampaigns]);

  const handleEdit = (item: any) => {
    setEditingItem(item);
    // Parse numeric price if it exists (e.g. "NT$ 2,280" -> 2280)
    let defaultValues = { ...item };
    if (item.price) {
      defaultValues.price = item.price.replace(/[^0-9]/g, '');
    }
    reset(defaultValues);
    setShowModal(true);
  };

  const onSave = async (data: any) => {
    try {
      console.log('提交資料:', data);
      if (editingItem) {
        if (activeTab === 'products') {
          setMockProducts(mockProducts.map(p => p.id === editingItem.id ? { ...p, ...data, price: data.price ? `NT$ ${Number(data.price).toLocaleString()}` : p.price } : p));
        } else {
          setMockCampaigns(mockCampaigns.map(c => c.id === editingItem.id ? { ...c, ...data, date: data.date ? data.date : c.date } : c));
        }
      } else {
        if (activeTab === 'products') {
          setMockProducts([{ 
            id: Date.now().toString(), 
            name: data.name || '未命名商品', 
            description: data.description || '',
            shippingInfo: data.shippingInfo || '',
            campaignId: data.campaignId || '', // 關聯行程 ID
            images: data.images || [], 
            sizes: data.sizes || [],   
            status: '進行中', 
            price: data.price ? `NT$ ${Number(data.price).toLocaleString()}` : 'NT$ 0' 
          }, ...mockProducts]);
        } else if (activeTab === 'campaigns') {
          setMockCampaigns([{ 
            id: Date.now().toString(), 
            name: data.name || '未命名行程', 
            status: '進行中', 
            date: data.date || '剛建立',
            image: data.image || '' // 儲存行程封面圖
          }, ...mockCampaigns]);
        }
      }
      
      alert('儲存成功！');
      setShowModal(false);
      setEditingItem(null);
      reset({});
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
          <button onClick={() => setActiveTab('customers')} style={{ padding: '12px 15px', textAlign: 'left', border: 'none', background: activeTab === 'customers' ? '#000' : 'transparent', color: activeTab === 'customers' ? '#fff' : '#333', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            顧客名單管理
          </button>
          <button onClick={() => setActiveTab('settings')} style={{ padding: '12px 15px', textAlign: 'left', border: 'none', background: activeTab === 'settings' ? '#000' : 'transparent', color: activeTab === 'settings' ? '#fff' : '#333', fontSize: '0.9rem', fontWeight: 600, cursor: 'pointer' }}>
            系統參數設定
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
            {activeTab === 'customers' && 'Customers 顧客'}
            {activeTab === 'settings' && 'Settings 設定'}
          </h2>
          {activeTab === 'orders' && (
            <input 
              type="text" 
              placeholder="搜尋訂單編號..." 
              value={searchOrderQuery}
              onChange={(e) => setSearchOrderQuery(e.target.value)}
              style={{ padding: '10px 15px', border: '1px solid #ddd', width: '250px', fontSize: '0.85rem' }}
            />
          )}
          {activeTab !== 'orders' && activeTab !== 'customers' && activeTab !== 'settings' && (
            <button onClick={() => { setEditingItem(null); reset({}); setShowModal(true); }} className="btn-primary" style={{ borderRadius: '0', padding: '12px 24px', fontSize: '0.85rem' }}>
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
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>付款 PAYMENT</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>進度 SHIPPING</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem', textAlign: 'right' }}>管理控制</th>
                  </>
                ) : activeTab === 'customers' ? (
                  <>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>姓名 NAME</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>電子信箱 EMAIL</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>狀態 STATUS</th>
                    <th style={{ padding: '20px', fontSize: '0.75rem' }}>註冊時間 JOINED</th>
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
              {activeTab === 'settings' ? (
                <tr>
                  <td colSpan={5} style={{ padding: '40px' }}>
                    <div style={{ maxWidth: '400px' }}>
                      <h4 style={{ fontSize: '0.9rem', marginBottom: '20px' }}>運費設定 SHIPPING SETTINGS</h4>
                      <div style={{ marginBottom: '25px' }}>
                        <label style={{ display: 'block', fontSize: '0.75rem', color: '#666', marginBottom: '8px' }}>預設運費 (NT$)</label>
                        <div style={{ display: 'flex', gap: '10px' }}>
                          <input 
                            type="number" 
                            defaultValue={localStorage.getItem('system_shipping_fee') || 80} 
                            id="shipping_fee_input"
                            style={{ flex: 1, padding: '12px', border: '1px solid #ddd' }} 
                          />
                          <button 
                            onClick={() => {
                              const val = (document.getElementById('shipping_fee_input') as HTMLInputElement).value;
                              localStorage.setItem('system_shipping_fee', val);
                              alert('運費設定已更新！');
                            }}
                            className="btn-primary" 
                            style={{ padding: '0 20px', borderRadius: '0' }}
                          >
                            儲存
                          </button>
                        </div>
                        <p style={{ fontSize: '0.65rem', color: '#999', marginTop: '8px' }}>* 此設定將立即套用於所有新的結帳訂單。</p>
                      </div>
                    </div>
                  </td>
                </tr>
              ) : activeTab === 'orders' ? (
                (mockOrders || [])
                  .filter(o => o.orderNumber.toLowerCase().includes(searchOrderQuery.toLowerCase()))
                  .map(order => (
                  <tr key={order.id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                    <td style={{ padding: '20px', fontSize: '0.85rem', fontWeight: 600 }}>{order.orderNumber}</td>
                    <td style={{ padding: '20px', fontSize: '0.85rem' }}>{order.buyer || '未知買家'}</td>
                    <td style={{ padding: '20px', fontSize: '0.85rem' }}>NT$ {(Number(order.total) || 0).toLocaleString()}</td>
                    <td style={{ padding: '20px' }}>
                      <span className="sale-badge" style={{ 
                        background: order.paymentStatus === 'paid' ? '#059669' : '#d97706', 
                        margin: 0, padding: '4px 10px', fontSize: '0.7rem' 
                      }}>
                        {order.paymentStatusLabel || '已付款'}
                      </span>
                    </td>
                    <td style={{ padding: '20px' }}>
                      <span className="sale-badge" style={{ 
                        background: '#2563eb', 
                        margin: 0, padding: '4px 10px', fontSize: '0.7rem' 
                      }}>
                        {order.statusLabel || '備貨中'}
                      </span>
                    </td>
                    <td style={{ padding: '20px', textAlign: 'right' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
                        <button 
                          onClick={() => setSelectedOrder(order)}
                          style={{ background: 'none', border: 'none', color: '#6366f1', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', marginBottom: '5px' }}
                        >
                          查看明細
                        </button>
                        <select 
                          onChange={(e) => {
                            const newStatus = e.target.value;
                            const newLabel = e.target.selectedOptions[0].text;
                            if (newStatus) {
                              setMockOrders(mockOrders.map(o => 
                                o.id === order.id ? { ...o, paymentStatus: newStatus, paymentStatusLabel: newLabel } : o
                              ));
                            }
                          }}
                          value={order.paymentStatus || 'paid'}
                          style={{ padding: '4px', fontSize: '0.75rem', border: '1px solid #ddd', width: '120px' }}
                        >
                          <option value="pending">待付款</option>
                          <option value="paid">已付款</option>
                          <option value="refunded">已退款</option>
                        </select>
                        <select 
                          onChange={(e) => {
                            const newStatus = e.target.value;
                            const newLabel = e.target.selectedOptions[0].text;
                            if (newStatus) {
                              setMockOrders(mockOrders.map(o => 
                                o.id === order.id ? { ...o, status: newStatus, statusLabel: newLabel } : o
                              ));
                            }
                          }}
                          value={order.status}
                          style={{ padding: '4px', fontSize: '0.75rem', border: '1px solid #ddd', width: '120px' }}
                        >
                          <option value="pending_confirmation">訂單待確認</option>
                          <option value="paid">備貨中</option>
                          <option value="purchasing">商品採購中</option>
                          <option value="shipped_intl">國際配送中</option>
                          <option value="shipped_locally">國內配送中</option>
                          <option value="arrived">已送達門市</option>
                          <option value="completed">訂單已完成</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                ))
              ) : activeTab === 'customers' ? (
                (mockCustomers || []).map(customer => (
                  <tr key={customer.id} style={{ borderBottom: '1px solid #f9f9f9' }}>
                    <td style={{ padding: '20px', fontSize: '0.85rem', fontWeight: 600 }}>{customer.name}</td>
                    <td style={{ padding: '20px', fontSize: '0.85rem' }}>{customer.email}</td>
                    <td style={{ padding: '20px' }}>
                      <span className="sale-badge" style={{ 
                        background: customer.status === 'verified' ? '#059669' : '#999', 
                        margin: 0, padding: '4px 10px', fontSize: '0.7rem' 
                      }}>
                        {customer.statusLabel}
                      </span>
                    </td>
                    <td style={{ padding: '20px', fontSize: '0.85rem', color: '#666' }}>{customer.joined}</td>
                    <td style={{ padding: '20px', textAlign: 'right' }}>
                      <button 
                        onClick={() => setSelectedCustomer(customer)}
                        style={{ background: 'none', border: 'none', color: '#6366f1', fontWeight: 700, cursor: 'pointer' }}
                      >
                        查看詳細
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                ((activeTab === 'products' ? mockProducts : mockCampaigns) || []).map(item => (
                  <tr key={item.id}>
                    <td style={{ padding: '20px', fontSize: '0.9rem' }}>
                      {item.name}
                      {activeTab === 'products' && item.isBestSeller && (
                        <span style={{ marginLeft: '10px', fontSize: '0.65rem', background: '#fef3c7', color: '#d97706', padding: '2px 6px', fontWeight: 700 }}>HOT</span>
                      )}
                    </td>
                    <td style={{ padding: '20px' }}>
                      <span className="sale-badge" style={{ background: '#059669', margin: 0 }}>{item.status}</span>
                    </td>
                    <td style={{ padding: '20px', fontSize: '0.85rem', color: '#666' }}>
                       {item.price || item.date}
                    </td>
                    <td style={{ padding: '20px', textAlign: 'right' }}>
                      <button onClick={() => handleEdit(item)} style={{ background: 'none', border: 'none', fontWeight: 700, cursor: 'pointer', marginRight: '15px' }}>編輯</button>
                      <button onClick={() => {
                        if (activeTab === 'products') setMockProducts(mockProducts.filter(p => p.id !== item.id));
                        else setMockCampaigns(mockCampaigns.filter(c => c.id !== item.id));
                      }} style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer' }}>刪除</button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </main>

      {/* Modal 保持不變 */}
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
                <input {...register('name')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd' }} />
              </div>
              <div style={{ marginBottom: '20px' }}>
                <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>商品描述 DESCRIPTION</label>
                <textarea {...register('description')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd', minHeight: '80px' }} />
              </div>

              {activeTab === 'products' && (
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>關聯連線行程 CAMPAIGN</label>
                  <select {...register('campaignId')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd', background: 'white' }}>
                    <option value="">不指定 (一般商品)</option>
                    {mockCampaigns.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
              )}

              {activeTab === 'products' && (
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>價格 PRICE (NT$)</label>
                  <input type="number" {...register('price')} style={{ width: '100%', padding: '12px', border: '1px solid #ddd' }} />
                </div>
              )}

              {activeTab === 'products' && (
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>配送資訊 SHIPPING INFO</label>
                  <textarea 
                    {...register('shippingInfo')} 
                    placeholder="例如: 此為預購商品，預計 7-14 個工作天出貨。" 
                    style={{ width: '100%', padding: '12px', border: '1px solid #ddd', minHeight: '80px' }} 
                  />
                </div>
              )}

              {activeTab === 'campaigns' && (
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>日期 DATE</label>
                  <input {...register('date')} placeholder="例如: 2024-05-12 ~ 05-20" style={{ width: '100%', padding: '12px', border: '1px solid #ddd' }} />
                </div>
              )}

              {/* 讓行程也能上傳一張封面圖 */}
              {activeTab === 'campaigns' && (
                <ImageUpload 
                  onUploadSuccess={(urls) => {
                    setValue('image', urls[0]); // 行程通常只需要一張封面圖
                  }} 
                />
              )}

              {activeTab === 'products' && (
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
              )}
              
              {/* 整合升級後的多圖片上傳組件 */}
              {activeTab === 'products' && (
                <ImageUpload 
                  initialImages={editingItem?.images || []}
                  onUploadSuccess={(urls) => {
                    setValue('images', urls); 
                  }} 
                />
              )}
              
              <button type="submit" className="btn-primary" style={{ width: '100%', padding: '15px', marginTop: '10px' }}>儲存並發佈</button>
              <button type="button" onClick={() => setShowModal(false)} style={{ width: '100%', background: 'none', border: 'none', marginTop: '10px', cursor: 'pointer', fontSize: '0.8rem' }}>取消</button>
            </form>
          </div>
        </div>
      )}

      {/* 顧客詳細資料 Modal */}
      {selectedCustomer && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 4000 }}>
          <div className="glass" style={{ 
            background: 'white', padding: '40px', width: '100%', maxWidth: '600px', borderRadius: '0',
            maxHeight: '90vh', overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '30px', borderBottom: '2px solid #000', pb: '15px' }}>
              <h3 style={{ textTransform: 'uppercase' }}>Customer Details / 顧客詳情</h3>
              <button onClick={() => setSelectedCustomer(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>
            
            <div style={{ marginBottom: '30px' }}>
              <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '5px' }}>基本資料 BASIC INFO</p>
              <h4 style={{ fontSize: '1.2rem', marginBottom: '5px' }}>{selectedCustomer.name}</h4>
              <p style={{ color: '#666' }}>Email: {selectedCustomer.email}</p>
              <p style={{ color: '#666' }}>註冊日期: {selectedCustomer.joined}</p>
            </div>

            <div style={{ marginBottom: '40px' }}>
              <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '15px' }}>購物紀錄 SHOPPING HISTORY</p>
              {selectedCustomer.orders.length > 0 ? (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ background: '#f5f5f5', textAlign: 'left' }}>
                      <th style={{ padding: '10px' }}>日期</th>
                      <th style={{ padding: '10px' }}>商品</th>
                      <th style={{ padding: '10px' }}>金額</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedCustomer.orders.map((o: any) => (
                      <tr key={o.id} style={{ borderBottom: '1px solid #eee' }}>
                        <td style={{ padding: '10px' }}>{o.date}</td>
                        <td style={{ padding: '10px' }}>{o.item}</td>
                        <td style={{ padding: '10px' }}>NT$ {o.amount.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p style={{ color: '#ccc', fontStyle: 'italic' }}>尚無購物紀錄</p>
              )}
            </div>

            <div style={{ borderTop: '1px solid #eee', paddingTop: '30px', display: 'flex', gap: '15px' }}>
              <button 
                onClick={() => {
                  if (confirm(`確定要取消 ${selectedCustomer.name} 的會員資格嗎？此動作無法撤銷。`)) {
                    setMockCustomers(mockCustomers.filter(c => c.id !== selectedCustomer.id));
                    alert('已成功取消該會員資格。');
                    setSelectedCustomer(null);
                  }
                }}
                style={{ 
                  flex: 1, padding: '12px', background: '#fee2e2', color: '#ef4444', 
                  border: '1px solid #fecaca', fontWeight: 600, cursor: 'pointer' 
                }}
              >
                取消會員資格 (停權)
              </button>
              <button 
                onClick={() => setSelectedCustomer(null)}
                style={{ flex: 1, padding: '12px', background: '#f3f4f6', border: 'none', cursor: 'pointer' }}
              >
                關閉
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 賣家端訂單詳情 Modal */}
      {selectedOrder && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5000 }}>
          <div className="glass" style={{ 
            background: 'white', padding: '40px', width: '100%', maxWidth: '700px', borderRadius: '0',
            maxHeight: '90vh', overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '30px', borderBottom: '2px solid #000', paddingBottom: '15px' }}>
              <h3 style={{ textTransform: 'uppercase' }}>Order Detail / 訂單詳情</h3>
              <button onClick={() => setSelectedOrder(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '40px', marginBottom: '40px' }}>
              <div>
                <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '15px', fontWeight: 700 }}>買家收件資訊 SHIPPING INFO</p>
                <div style={{ fontSize: '0.9rem', lineHeight: '1.8' }}>
                  <p><strong>姓名:</strong> {selectedOrder.buyer || selectedOrder.shippingInfo?.recipientName || '未填寫'}</p>
                  <p><strong>電話:</strong> {selectedOrder.shippingInfo?.phone || '未填寫'}</p>
                  <p><strong>郵遞區號:</strong> {selectedOrder.shippingInfo?.postalCode || '---'}</p>
                  <p><strong>收件地址:</strong> {selectedOrder.shippingInfo?.city} {selectedOrder.shippingInfo?.address || '未填寫'}</p>
                </div>

                <p style={{ fontSize: '0.75rem', color: '#999', marginTop: '25px', marginBottom: '15px', fontWeight: 700 }}>買家會員背景 MEMBER PROFILE</p>
                <div style={{ fontSize: '0.85rem', background: '#f0f4ff', padding: '15px', borderLeft: '4px solid #6366f1' }}>
                  {(() => {
                    // 優先使用 customerEmail 比對，其次才是姓名
                    const member = mockCustomers.find(c => 
                      (selectedOrder.customerEmail && c.email === selectedOrder.customerEmail) || 
                      (c.name === selectedOrder.buyer)
                    );
                    if (member) {
                      return (
                        <>
                          <p><strong>帳號名稱:</strong> {member.name}</p>
                          <p><strong>電子信箱:</strong> {member.email}</p>
                          <p><strong>註冊日期:</strong> {member.joined}</p>
                          <p><strong>會員狀態:</strong> <span style={{ color: member.status === 'verified' ? '#059669' : '#ef4444' }}>{member.statusLabel}</span></p>
                        </>
                      );
                    }
                    return <p style={{ color: '#666', fontStyle: 'italic' }}>此訂單可能為訪客購買或找不到對應會員資料。</p>
                  })()}
                </div>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '15px', fontWeight: 700 }}>訂單狀態 ORDER STATUS</p>
                <div style={{ fontSize: '0.9rem', lineHeight: '1.8' }}>
                  <p><strong>訂單編號:</strong> {selectedOrder.orderNumber}</p>
                  <p><strong>訂購日期:</strong> {selectedOrder.createdAt}</p>
                  <p><strong>付款狀態:</strong> <span style={{ color: '#059669', fontWeight: 700 }}>{selectedOrder.paymentStatusLabel || '已付款'}</span></p>
                  <p><strong>配送進度:</strong> <span style={{ color: '#2563eb', fontWeight: 700 }}>{selectedOrder.statusLabel || '備貨中'}</span></p>
                </div>
              </div>
            </div>

            <div style={{ marginBottom: '30px' }}>
              <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '15px', fontWeight: 700 }}>購買商品清單 ITEMS</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
                <thead style={{ background: '#f5f5f5' }}>
                  <tr>
                    <th style={{ padding: '10px', textAlign: 'left' }}>商品名稱</th>
                    <th style={{ padding: '10px', textAlign: 'right' }}>數量</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedOrder.items || []).map((item: any, idx: number) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '10px' }}>{item.productName}</td>
                      <td style={{ padding: '10px', textAlign: 'right' }}>x {item.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ borderTop: '2px solid #000', paddingTop: '30px', display: 'flex', gap: '20px', alignItems: 'center', justifyContent: 'flex-end' }}>
              <button 
                onClick={() => {
                  if (confirm(`確定要取消訂單 ${selectedOrder.orderNumber} 嗎？此動作無法撤銷。`)) {
                    setMockOrders(mockOrders.filter(o => o.id !== selectedOrder.id));
                    alert('訂單已成功取消。');
                    setSelectedOrder(null);
                  }
                }}
                style={{ 
                  padding: '12px 30px', background: '#fee2e2', color: '#ef4444', 
                  border: '1px solid #fecaca', fontWeight: 600, cursor: 'pointer' 
                }}
              >
                取消此訂單 (CANCEL ORDER)
              </button>
              <div>
                <span style={{ fontSize: '1rem', color: '#666', marginRight: '20px' }}>訂單總額</span>
                <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>NT$ {(Number(selectedOrder.total) || 0).toLocaleString()}</span>
              </div>
            </div>

            <button 
              onClick={() => setSelectedOrder(null)}
              style={{ width: '100%', marginTop: '30px', padding: '15px', background: '#000', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600 }}
            >
              關閉詳情
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
