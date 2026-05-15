import React, { useState, useEffect } from 'react';
import { api } from '../api/client';

export const OrdersPage = () => {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 這裡之後會串接 api.order.listOrders()
    const fetchOrders = async () => {
      try {
        // const res = await api.order.listOrders();
        // setOrders(res.data.data);
        
        // 從 localStorage 讀取模擬訂單
        const storedOrders = JSON.parse(localStorage.getItem('mock_orders') || '[]');
        setOrders(storedOrders);
      } catch (err) {
        console.error('獲取訂單失敗');
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  const [selectedOrder, setSelectedOrder] = useState<any>(null);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending_payment': return '#d97706'; // 橘色
      case 'pending_confirmation': return '#999'; // 灰色
      case 'paid': return '#059669'; // 綠色
      case 'shipped_locally': return '#2563eb'; // 藍色
      case 'completed': return '#000'; // 黑色
      default: return '#666';
    }
  };

  return (
    <div style={{ maxWidth: '1000px', margin: '0 auto', padding: '160px 20px 100px' }}>
      <header style={{ borderBottom: '2px solid #000', paddingBottom: '30px', marginBottom: '50px' }}>
        <h1 style={{ textTransform: 'uppercase', letterSpacing: '0.2em', fontSize: '1.8rem' }}>My Orders 訂單查詢</h1>
        <p style={{ color: '#666', marginTop: '10px', fontSize: '0.9rem' }}>追蹤您的連線代購進度與歷史消費紀錄</p>
      </header>

      {loading ? (
        <p>載入中...</p>
      ) : orders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '100px 0' }}>
          <p style={{ color: '#999' }}>您目前還沒有任何訂單。</p>
          <button className="btn-primary" style={{ marginTop: '30px' }}>立即前往購物</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          {orders.map(order => (
            <div key={order.id} className="glass" style={{ 
              background: 'white', borderRadius: '0', border: '1px solid #eee', 
              padding: '30px', transition: '0.3s'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
                <div>
                  <p style={{ fontSize: '0.7rem', fontWeight: 700, color: '#999', textTransform: 'uppercase' }}>ORDER NO.</p>
                  <h3 style={{ fontSize: '1.1rem' }}>{order.orderNumber}</h3>
                  <p style={{ fontSize: '0.8rem', color: '#666', marginTop: '4px' }}>訂購日期: {order.createdAt}</p>
                </div>
                <div style={{ textAlign: 'right', display: 'flex', gap: '10px' }}>
                  <span style={{ 
                    display: 'inline-block', padding: '6px 12px', fontSize: '0.7rem', fontWeight: 700,
                    color: '#059669', background: '#ecfdf5', border: '1px solid #10b981', textTransform: 'uppercase'
                  }}>
                    {order.paymentStatusLabel || '已付款'}
                  </span>
                  <span style={{ 
                    display: 'inline-block', padding: '6px 16px', fontSize: '0.75rem', fontWeight: 700,
                    color: 'white', background: getStatusColor(order.status), textTransform: 'uppercase'
                  }}>
                    {order.statusLabel}
                  </span>
                </div>
              </div>

              <div style={{ borderTop: '1px solid #f0f0f0', borderBottom: '1px solid #f0f0f0', padding: '20px 0', margin: '20px 0' }}>
                {order.items.map((item: any, idx: number) => (
                  <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
                    <span>{item.productName} x {item.quantity}</span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <span style={{ fontSize: '0.8rem', color: '#666' }}>總計 TOTAL</span>
                  <span style={{ marginLeft: '15px', fontWeight: 800, fontSize: '1.2rem' }}>NT$ {order.totalAmount.toLocaleString()}</span>
                </div>
                <button 
                  onClick={() => setSelectedOrder(order)}
                  style={{ 
                    background: 'none', border: '1px solid #000', padding: '8px 20px', 
                    fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' 
                  }}
                >
                  查看詳情
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 訂單詳情 Modal */}
      {selectedOrder && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 5000 }}>
          <div className="glass" style={{ 
            background: 'white', padding: '40px', width: '100%', maxWidth: '600px', borderRadius: '0',
            maxHeight: '90vh', overflowY: 'auto'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '30px', borderBottom: '2px solid #000', paddingBottom: '15px' }}>
              <h3 style={{ textTransform: 'uppercase' }}>Order Details / 訂單詳情</h3>
              <button onClick={() => setSelectedOrder(null)} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', gap: '20px', marginBottom: '30px' }}>
              <div>
                <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '5px' }}>訂單編號</p>
                <p style={{ fontWeight: 600 }}>{selectedOrder.orderNumber}</p>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '5px' }}>付款狀態</p>
                <span style={{ color: '#059669', fontWeight: 700 }}>{selectedOrder.paymentStatusLabel || '已付款'}</span>
              </div>
              <div>
                <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '5px' }}>配送進度</p>
                <span style={{ color: getStatusColor(selectedOrder.status), fontWeight: 700 }}>{selectedOrder.statusLabel}</span>
              </div>
            </div>

            <div style={{ marginBottom: '30px' }}>
              <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '10px' }}>收件資訊 SHIPPING INFO</p>
              <div style={{ background: '#f9f9f9', padding: '20px', fontSize: '0.85rem' }}>
                <p><strong>收件人:</strong> {selectedOrder.shippingInfo?.recipientName || '未填寫'}</p>
                <p><strong>電話:</strong> {selectedOrder.shippingInfo?.phone || '未填寫'}</p>
                <p><strong>地址:</strong> {selectedOrder.shippingInfo?.postalCode} {selectedOrder.shippingInfo?.city} {selectedOrder.shippingInfo?.address}</p>
              </div>
            </div>

            <div style={{ marginBottom: '30px' }}>
              <p style={{ fontSize: '0.75rem', color: '#999', marginBottom: '10px' }}>商品清單 ITEMS</p>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                <tbody>
                  {selectedOrder.items.map((item: any, idx: number) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #eee' }}>
                      <td style={{ padding: '10px 0' }}>{item.productName}</td>
                      <td style={{ padding: '10px 0', textAlign: 'right' }}>x {item.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div style={{ borderTop: '2px solid #eee', paddingTop: '20px', textAlign: 'right' }}>
              <span style={{ fontSize: '0.8rem', color: '#666', marginRight: '20px' }}>付款金額</span>
              <span style={{ fontSize: '1.2rem', fontWeight: 800 }}>NT$ {selectedOrder.totalAmount.toLocaleString()}</span>
            </div>

            <button 
              onClick={() => setSelectedOrder(null)}
              style={{ width: '100%', marginTop: '30px', padding: '15px', background: '#000', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 600 }}
            >
              關閉視窗
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
