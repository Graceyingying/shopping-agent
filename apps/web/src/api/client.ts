import axios from 'axios';

// 基礎 URL 配置 (強制指向 Nginx Gateway Port 80)
// Cache buster: v2
const SERVICES = {
  AUTH: '/api/',
  PRODUCT: '/api/',
  ORDER: '/api/',
  PAYMENT: '/api/',
};

const client = axios.create({
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 請求攔截器：自動注入 Token
client.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// 響應攔截器：處理 Token 過期
client.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      // window.location.href = '/login'; // 導向登入頁
    }
    return Promise.reject(error);
  }
);

export const api = {
  auth: {
    login: (data: any) => client.post(`${SERVICES.AUTH}auth/login/`, data),
    register: (data: any) => client.post(`${SERVICES.AUTH}auth/register/`, data),
    me: () => client.get(`${SERVICES.AUTH}auth/me/`),
  },
  product: {
    listCampaigns: (params: any) => client.get(`${SERVICES.PRODUCT}campaigns/`, { params }),
    getCampaign: (id: string) => client.get(`${SERVICES.PRODUCT}campaigns/${id}/`),
    listProducts: (params: any) => client.get(`${SERVICES.PRODUCT}products/`, { params }),
    getProduct: (id: string) => client.get(`${SERVICES.PRODUCT}products/${id}/`),
  },
  order: {
    getCart: () => client.get(`${SERVICES.ORDER}cart/`),
    addToCart: (data: any) => client.post(`${SERVICES.ORDER}cart/items/`, data),
    createOrder: (data: any) => client.post(`${SERVICES.ORDER}orders/`, data),
    getOrders: () => client.get(`${SERVICES.ORDER}orders/`),
  },
  payment: {
    createPaymentIntent: (data: any) => client.post(`${SERVICES.PAYMENT}payments/intent/`, data),
    confirmPayment: (paymentId: string) => client.post(`${SERVICES.PAYMENT}payments/${paymentId}/confirm/`),
  }
};
