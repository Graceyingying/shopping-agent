import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { api } from '../api/client';

export const CheckoutPage = ({ items }: { items: any[] }) => {
  const [processing, setProcessing] = useState(false);
  const { register, handleSubmit } = useForm();
  
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = 80;
  const total = subtotal + shippingFee;

  const onCheckout = async (formData: any) => {
    try {
      setProcessing(true);
      
      // 1. 建立訂單
      const orderRes = await api.order.createOrder({
        items: items.map(i => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
          price: i.price
        })),
        shippingAddress: formData,
        agentFee: 0,
        domesticShippingFee: shippingFee
      });

      const { id: orderId } = orderRes.data.data;

      // 2. 獲取支付意圖 (Payment Intent)
      const paymentRes = await api.payment.createPaymentIntent({
        orderId,
        amount: total,
        currency: 'TWD',
        paymentMethod: 'credit_card'
      });

      const { clientSecret } = paymentRes.data.data;

      // 3. 跳轉至支付頁面 (這裡模擬 Stripe 流程)
      console.log('Stripe Client Secret:', clientSecret);
      alert('訂單已成立！正在導向金流支付頁面...');
      
      // 成功後清除購物車並導向訂單頁
      window.location.href = '/orders';
    } catch (err) {
      console.error('結帳失敗:', err);
      alert('結帳過程中發生錯誤，請稍後再試');
    } finally {
      setProcessing(false);
    }
  };

  if (items.length === 0) {
    return <div style={{ paddingTop: '200px', textAlign: 'center' }}>購物車是空的，請先挑選商品。</div>;
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '160px 40px 100px', display: 'flex', gap: '80px' }}>
      {/* 左側：收件資訊表單 */}
      <div style={{ flex: 1.5 }}>
        <h2 style={{ textTransform: 'uppercase', letterSpacing: '0.2em', marginBottom: '40px', borderBottom: '2px solid #000', paddingBottom: '20px' }}>
          Shipping Info / 收件資訊
        </h2>
        
        <form onSubmit={handleSubmit(onCheckout)}>
          <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>收件人姓名</label>
              <input {...register('recipientName')} style={{ width: '100%', padding: '15px', border: '1px solid #ddd' }} required />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>聯絡電話</label>
              <input {...register('phone')} style={{ width: '100%', padding: '15px', border: '1px solid #ddd' }} required />
            </div>
          </div>

          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>收件地址</label>
            <input {...register('address')} style={{ width: '100%', padding: '15px', border: '1px solid #ddd' }} placeholder="街道地址、樓層" required />
          </div>

          <div style={{ display: 'flex', gap: '20px', marginBottom: '40px' }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>城市</label>
              <input {...register('city')} style={{ width: '100%', padding: '15px', border: '1px solid #ddd' }} required />
            </div>
            <div style={{ flex: 1 }}>
              <label style={{ display: 'block', fontSize: '0.7rem', fontWeight: 700, marginBottom: '8px' }}>郵遞區號</label>
              <input {...register('postalCode')} style={{ width: '100%', padding: '15px', border: '1px solid #ddd' }} required />
            </div>
          </div>

          <button type="submit" disabled={processing} className="btn-primary" style={{ width: '100%', padding: '20px', fontSize: '1rem', borderRadius: '0' }}>
            {processing ? '處理中...' : 'PROCEED TO PAYMENT / 前往付款'}
          </button>
        </form>
      </div>

      {/* 右側：訂單總計 */}
      <div style={{ flex: 1, background: '#f8f8f8', padding: '40px', height: 'fit-content' }}>
        <h3 style={{ textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '30px' }}>Order Summary</h3>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', marginBottom: '30px' }}>
          {items.map(item => (
            <div key={item.productId} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.9rem' }}>
              <span>{item.productName} x {item.quantity}</span>
              <span>NT$ {(item.price * item.quantity).toLocaleString()}</span>
            </div>
          ))}
        </div>

        <div style={{ borderTop: '1px solid #ddd', paddingTop: '20px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
            <span style={{ color: '#666' }}>小計 Subtotal</span>
            <span>NT$ {subtotal.toLocaleString()}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
            <span style={{ color: '#666' }}>運費 Shipping</span>
            <span>NT$ {shippingFee.toLocaleString()}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.2rem', fontWeight: 800 }}>
            <span>總計 TOTAL</span>
            <span>NT$ {total.toLocaleString()}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
