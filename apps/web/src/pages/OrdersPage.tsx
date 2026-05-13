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
        
        // 模擬數據
        setOrders([
          {
            id: 'ord-1',
            orderNumber: 'ORD-20240512-A3F7K',
            createdAt: '2024-05-12',
            totalAmount: 3530,
            status: 'paid',
            statusLabel: '已付款',
            items: [{ productName: 'Logo Print Sweatshirt', quantity: 1 }]
          },
          {
            id: 'ord-2',
            orderNumber: 'ORD-20240510-B9X2L',
            createdAt: '2024-05-10',
            totalAmount: 1580,
            status: 'shipped_locally',
            statusLabel: '國內配送中',
            items: [{ productName: 'Canvas Tote Bag Large', quantity: 1 }]
          }
        ]);
      } catch (err) {
        console.error('獲取訂單失敗');
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, []);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'pending_payment': return '#d97706'; // 橘色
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
                <div style={{ textAlign: 'right' }}>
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
                <button style={{ 
                  background: 'none', border: '1px solid #000', padding: '8px 20px', 
                  fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer' 
                }}>
                  查看詳情
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
