# 技術設計文件：安全代購網站平台

## 概述

安全代購網站平台（Secure Shopping Agent Platform）是一個企業級電商系統，專為代購業務設計。本系統提供完整的商品管理、訂單處理、多元付款整合、以及全面的安全防護機制，確保買家、賣家和平台的資料與資金安全。

### 設計目標

1. **安全性優先**：實作多層次安全防護，包括身份驗證、授權控制、資料加密、輸入驗證和攻擊防護
2. **付款整合**：支援 6 種主流付款閘道（Stripe、PayPal、ECPay、NewebPay、LINE Pay、Apple Pay）
3. **資金安全**：實作第三方託管機制，保護交易雙方權益
4. **合規性**：符合 GDPR、PCI DSS 和台灣個資法要求
5. **高效能**：支援 1000+ 並發使用者，回應時間 < 3 秒
6. **可擴展性**：採用微服務架構，支援水平擴展

### 核心功能模組

- **身份驗證與授權模組**：使用者註冊、登入、角色權限管理
- **商品管理模組**：商品 CRUD、圖片上傳、庫存管理
- **訂單管理模組**：購物車、訂單建立、狀態追蹤
- **付款處理模組**：多閘道整合、交易驗證、退款處理
- **資金託管模組**：Escrow 帳戶管理、資金流轉
- **安全防護模組**：輸入驗證、CSRF 防護、速率限制、XSS/SQL 注入防護
- **稽核日誌模組**：操作記錄、安全事件追蹤
- **通知系統模組**：電子郵件通知、站內訊息

## 架構設計

### 整體架構

本系統採用**微服務架構**，將不同功能模組解耦為獨立服務，提供更好的可維護性和可擴展性。

```mermaid
graph TB
    subgraph "客戶端層"
        WebApp[Web 應用程式<br/>React + TypeScript]
        MobileApp[行動應用程式<br/>React Native]
    end
    
    subgraph "API 閘道層"
        APIGateway[API Gateway<br/>Kong / AWS API Gateway]
        RateLimiter[速率限制器]
        AuthMiddleware[身份驗證中介層]
    end
    
    subgraph "應用服務層"
        AuthService[身份驗證服務<br/>Node.js + Express]
        ProductService[商品服務<br/>Node.js + Express]
        OrderService[訂單服務<br/>Node.js + Express]
        PaymentService[付款服務<br/>Node.js + Express]
        NotificationService[通知服務<br/>Node.js + Express]
        AuditService[稽核日誌服務<br/>Node.js + Express]
    end
    
    subgraph "資料層"
        PostgreSQL[(PostgreSQL<br/>主資料庫)]
        Redis[(Redis<br/>快取 + Session)]
        MongoDB[(MongoDB<br/>稽核日誌)]
        S3[S3 / MinIO<br/>檔案儲存]
    end
    
    subgraph "外部服務"
        Stripe[Stripe]
        PayPal[PayPal]
        ECPay[ECPay 綠界]
        NewebPay[NewebPay 藍新]
        LINEPay[LINE Pay]
        ApplePay[Apple Pay]
        EmailService[Email 服務<br/>SendGrid / AWS SES]
    end
    
    subgraph "訊息佇列"
        RabbitMQ[RabbitMQ / AWS SQS]
    end
    
    WebApp --> APIGateway
    MobileApp --> APIGateway
    APIGateway --> RateLimiter
    RateLimiter --> AuthMiddleware
    AuthMiddleware --> AuthService
    AuthMiddleware --> ProductService
    AuthMiddleware --> OrderService
    AuthMiddleware --> PaymentService
    
    AuthService --> PostgreSQL
    AuthService --> Redis
    ProductService --> PostgreSQL
    ProductService --> Redis
    ProductService --> S3
    OrderService --> PostgreSQL
    OrderService --> Redis
    PaymentService --> PostgreSQL
    PaymentService --> RabbitMQ
    
    RabbitMQ --> NotificationService
    RabbitMQ --> AuditService
    RabbitMQ --> OrderService
    
    NotificationService --> EmailService
    AuditService --> MongoDB
    
    PaymentService --> Stripe
    PaymentService --> PayPal
    PaymentService --> ECPay
    PaymentService --> NewebPay
    PaymentService --> LINEPay
    PaymentService --> ApplePay
```

### 部署架構

採用容器化部署，使用 Kubernetes 進行編排管理。

```mermaid
graph TB
    subgraph "負載平衡層"
        LB[Load Balancer<br/>AWS ALB / Nginx]
    end
    
    subgraph "Kubernetes 叢集"
        subgraph "應用 Pod"
            AuthPod1[Auth Service Pod 1]
            AuthPod2[Auth Service Pod 2]
            ProductPod1[Product Service Pod 1]
            ProductPod2[Product Service Pod 2]
            OrderPod1[Order Service Pod 1]
            PaymentPod1[Payment Service Pod 1]
        end
        
        subgraph "資料庫 Pod"
            PostgreSQLPod[PostgreSQL StatefulSet]
            RedisPod[Redis StatefulSet]
            MongoDBPod[MongoDB StatefulSet]
        end
    end
    
    subgraph "監控與日誌"
        Prometheus[Prometheus<br/>監控]
        Grafana[Grafana<br/>視覺化]
        ELK[ELK Stack<br/>日誌分析]
    end
    
    LB --> AuthPod1
    LB --> AuthPod2
    LB --> ProductPod1
    LB --> ProductPod2
    LB --> OrderPod1
    LB --> PaymentPod1
    
    AuthPod1 --> PostgreSQLPod
    AuthPod2 --> PostgreSQLPod
    ProductPod1 --> PostgreSQLPod
    ProductPod2 --> PostgreSQLPod
    OrderPod1 --> PostgreSQLPod
    PaymentPod1 --> PostgreSQLPod
    
    AuthPod1 --> RedisPod
    ProductPod1 --> RedisPod
    
    AuthPod1 -.-> Prometheus
    ProductPod1 -.-> Prometheus
    OrderPod1 -.-> Prometheus
    PaymentPod1 -.-> Prometheus
    
    Prometheus --> Grafana
    
    AuthPod1 -.-> ELK
    ProductPod1 -.-> ELK
    OrderPod1 -.-> ELK
    PaymentPod1 -.-> ELK
```

### 技術棧選擇

#### 前端技術

- **Web 應用程式**：React 18 + TypeScript + Vite
- **狀態管理**：Redux Toolkit + RTK Query
- **UI 框架**：Material-UI (MUI) v5
- **表單處理**：React Hook Form + Zod 驗證
- **路由**：React Router v6
- **樣式**：Emotion (CSS-in-JS)

#### 後端技術

- **執行環境**：Node.js 20 LTS
- **Web 框架**：Express.js 4.x
- **語言**：TypeScript 5.x
- **API 文件**：OpenAPI 3.0 + Swagger UI
- **驗證**：Joi / Zod
- **ORM**：Prisma 5.x

#### 資料庫

- **主資料庫**：PostgreSQL 15（使用者、商品、訂單、交易）
- **快取**：Redis 7.x（Session、查詢快取、速率限制）
- **稽核日誌**：MongoDB 6.x（時間序列資料）
- **檔案儲存**：AWS S3 / MinIO（商品圖片、使用者上傳檔案）

#### 訊息佇列

- **訊息中介軟體**：RabbitMQ 3.x / AWS SQS
- **用途**：非同步通知、稽核日誌寫入、付款回調處理

#### 安全技術

- **身份驗證**：JWT (Access Token + Refresh Token)
- **密碼雜湊**：bcrypt (成本因子 12)
- **加密**：AES-256-GCM（資料加密）、TLS 1.3（傳輸加密）
- **金鑰管理**：AWS KMS / HashiCorp Vault
- **CSRF 防護**：csurf 中介層
- **速率限制**：express-rate-limit + Redis

#### DevOps 與監控

- **容器化**：Docker
- **編排**：Kubernetes (K8s)
- **CI/CD**：GitHub Actions / GitLab CI
- **監控**：Prometheus + Grafana
- **日誌**：ELK Stack (Elasticsearch + Logstash + Kibana)
- **錯誤追蹤**：Sentry
- **APM**：New Relic / Datadog

## 元件與介面

### 身份驗證服務 (Auth Service)

**職責**：
- 使用者註冊、登入、登出
- JWT Token 發放與驗證
- 密碼重設與電子郵件驗證
- Session 管理
- 角色與權限管理

**對外 API**：

```typescript
// POST /api/auth/register
interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  role: 'buyer' | 'seller';
}

interface RegisterResponse {
  userId: string;
  message: string; // "驗證郵件已發送"
}

// POST /api/auth/login
interface LoginRequest {
  email: string;
  password: string;
}

interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    name: string;
    role: string;
  };
}

// POST /api/auth/verify-email
interface VerifyEmailRequest {
  token: string;
}

// POST /api/auth/refresh
interface RefreshTokenRequest {
  refreshToken: string;
}

// POST /api/auth/logout
interface LogoutRequest {
  refreshToken: string;
}
```

**內部介面**：

```typescript
interface IAuthService {
  register(data: RegisterRequest): Promise<RegisterResponse>;
  login(email: string, password: string): Promise<LoginResponse>;
  verifyEmail(token: string): Promise<void>;
  refreshToken(refreshToken: string): Promise<{ accessToken: string }>;
  logout(refreshToken: string): Promise<void>;
  validateToken(token: string): Promise<TokenPayload>;
}

interface IPasswordHasher {
  hash(password: string): Promise<string>;
  verify(password: string, hash: string): Promise<boolean>;
}

interface ITokenManager {
  generateAccessToken(userId: string, role: string): string;
  generateRefreshToken(userId: string): string;
  verifyAccessToken(token: string): TokenPayload;
  verifyRefreshToken(token: string): TokenPayload;
}
```

### 商品服務 (Product Service)

**職責**：
- 商品 CRUD 操作
- 商品圖片上傳與管理
- 庫存管理
- 商品搜尋與篩選

**對外 API**：

```typescript
// POST /api/products
interface CreateProductRequest {
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  images: string[]; // S3 URLs
}

// GET /api/products
interface ListProductsQuery {
  page?: number;
  limit?: number;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  sortBy?: 'price' | 'createdAt' | 'popularity';
  sortOrder?: 'asc' | 'desc';
}

// GET /api/products/:id
interface ProductResponse {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  category: string;
  images: string[];
  sellerId: string;
  status: 'active' | 'inactive' | 'sold_out';
  createdAt: string;
  updatedAt: string;
}

// PUT /api/products/:id
interface UpdateProductRequest {
  name?: string;
  description?: string;
  price?: number;
  stock?: number;
  status?: 'active' | 'inactive' | 'sold_out';
}

// DELETE /api/products/:id
```

**內部介面**：

```typescript
interface IProductService {
  createProduct(sellerId: string, data: CreateProductRequest): Promise<ProductResponse>;
  getProduct(id: string): Promise<ProductResponse>;
  listProducts(query: ListProductsQuery): Promise<PaginatedResponse<ProductResponse>>;
  updateProduct(id: string, sellerId: string, data: UpdateProductRequest): Promise<ProductResponse>;
  deleteProduct(id: string, sellerId: string): Promise<void>;
  decrementStock(productId: string, quantity: number): Promise<void>;
  incrementStock(productId: string, quantity: number): Promise<void>;
}

interface IImageUploader {
  uploadImage(file: Buffer, filename: string): Promise<string>; // Returns S3 URL
  deleteImage(url: string): Promise<void>;
}
```

### 訂單服務 (Order Service)

**職責**：
- 訂單建立與管理
- 購物車功能
- 訂單狀態追蹤
- 庫存預留與釋放

**對外 API**：

```typescript
// POST /api/orders
interface CreateOrderRequest {
  items: Array<{
    productId: string;
    quantity: number;
  }>;
  shippingAddress: {
    recipientName: string;
    phone: string;
    address: string;
    city: string;
    postalCode: string;
  };
}

interface CreateOrderResponse {
  orderId: string;
  orderNumber: string;
  totalAmount: number;
  status: OrderStatus;
  createdAt: string;
}

// GET /api/orders/:id
interface OrderResponse {
  id: string;
  orderNumber: string;
  buyerId: string;
  items: Array<{
    productId: string;
    productName: string;
    quantity: number;
    price: number;
    subtotal: number;
  }>;
  totalAmount: number;
  shippingAddress: Address;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  createdAt: string;
  updatedAt: string;
}

type OrderStatus = 
  | 'pending_payment'
  | 'paid'
  | 'purchasing'
  | 'returning'
  | 'shipped_locally'
  | 'completed'
  | 'cancelled'
  | 'refunded'
  | 'out_of_stock';

type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded';

// PUT /api/orders/:id/status
interface UpdateOrderStatusRequest {
  status: OrderStatus;
}

// GET /api/orders
interface ListOrdersQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  buyerId?: string;
  sellerId?: string;
}
```

**內部介面**：

```typescript
interface IOrderService {
  createOrder(buyerId: string, data: CreateOrderRequest): Promise<CreateOrderResponse>;
  getOrder(orderId: string): Promise<OrderResponse>;
  listOrders(query: ListOrdersQuery): Promise<PaginatedResponse<OrderResponse>>;
  updateOrderStatus(orderId: string, status: OrderStatus): Promise<void>;
  cancelOrder(orderId: string): Promise<void>;
}

interface IInventoryManager {
  reserveStock(productId: string, quantity: number): Promise<void>;
  releaseStock(productId: string, quantity: number): Promise<void>;
  confirmStock(productId: string, quantity: number): Promise<void>;
}
```

### 付款服務 (Payment Service)

**職責**：
- 多付款閘道整合
- 付款交易處理
- 付款回調驗證
- 退款處理
- 資金託管管理

**對外 API**：

```typescript
// POST /api/payments/initiate
interface InitiatePaymentRequest {
  orderId: string;
  paymentMethod: PaymentMethod;
  returnUrl: string;
  cancelUrl: string;
}

type PaymentMethod = 
  | 'stripe'
  | 'paypal'
  | 'ecpay'
  | 'newebpay'
  | 'linepay'
  | 'applepay';

interface InitiatePaymentResponse {
  paymentId: string;
  redirectUrl?: string; // For redirect-based payments
  clientSecret?: string; // For Stripe
  paymentToken?: string; // For LINE Pay
}

// POST /api/payments/callback/:gateway
interface PaymentCallbackRequest {
  // Gateway-specific fields
  [key: string]: any;
}

// POST /api/payments/:id/refund
interface RefundRequest {
  reason: string;
  amount?: number; // Partial refund, omit for full refund
}

interface RefundResponse {
  refundId: string;
  amount: number;
  status: 'pending' | 'completed' | 'failed';
}

// GET /api/payments/:id
interface PaymentResponse {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  gatewayTransactionId?: string;
  createdAt: string;
  completedAt?: string;
}
```

**內部介面**：

```typescript
interface IPaymentService {
  initiatePayment(data: InitiatePaymentRequest): Promise<InitiatePaymentResponse>;
  handleCallback(gateway: PaymentMethod, data: PaymentCallbackRequest): Promise<void>;
  verifyCallback(gateway: PaymentMethod, data: any): Promise<boolean>;
  processRefund(paymentId: string, data: RefundRequest): Promise<RefundResponse>;
  getPayment(paymentId: string): Promise<PaymentResponse>;
}

interface IPaymentGateway {
  createPayment(amount: number, currency: string, metadata: any): Promise<GatewayPaymentResponse>;
  verifyCallback(data: any): Promise<boolean>;
  processRefund(transactionId: string, amount: number): Promise<GatewayRefundResponse>;
}

interface IEscrowManager {
  holdFunds(paymentId: string, amount: number): Promise<void>;
  releaseFunds(paymentId: string, recipientId: string): Promise<void>;
  refundFunds(paymentId: string, buyerId: string): Promise<void>;
  getEscrowBalance(paymentId: string): Promise<number>;
}
```

### 通知服務 (Notification Service)

**職責**：
- 電子郵件通知
- 站內訊息
- 通知模板管理

**內部介面**：

```typescript
interface INotificationService {
  sendEmail(to: string, template: EmailTemplate, data: any): Promise<void>;
  sendInAppNotification(userId: string, message: string): Promise<void>;
}

type EmailTemplate = 
  | 'email_verification'
  | 'password_reset'
  | 'order_confirmation'
  | 'order_status_update'
  | 'payment_success'
  | 'payment_failed'
  | 'security_alert';
```

### 稽核日誌服務 (Audit Service)

**職責**：
- 記錄所有重要操作
- 安全事件追蹤
- 日誌查詢與匯出

**內部介面**：

```typescript
interface IAuditService {
  logEvent(event: AuditEvent): Promise<void>;
  queryLogs(query: AuditQuery): Promise<AuditEvent[]>;
  exportLogs(query: AuditQuery): Promise<string>; // CSV file path
}

interface AuditEvent {
  timestamp: Date;
  userId?: string;
  ipAddress: string;
  eventType: AuditEventType;
  resource: string;
  action: string;
  result: 'success' | 'failure';
  metadata?: any;
}

type AuditEventType = 
  | 'authentication'
  | 'authorization'
  | 'data_access'
  | 'data_modification'
  | 'payment'
  | 'security_event';
```

## 資料模型

### 資料庫 Schema（PostgreSQL）

#### Users 表

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255) NOT NULL,
  role VARCHAR(50) NOT NULL CHECK (role IN ('buyer', 'seller', 'admin')),
  email_verified BOOLEAN DEFAULT FALSE,
  email_verification_token VARCHAR(255),
  email_verification_expires TIMESTAMP,
  password_reset_token VARCHAR(255),
  password_reset_expires TIMESTAMP,
  failed_login_attempts INTEGER DEFAULT 0,
  account_locked_until TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_role ON users(role);
```

#### Campaigns 表（行程檔期）

```sql
CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  country VARCHAR(100) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  order_cutoff_time TIMESTAMP NOT NULL,
  estimated_shipping_date DATE,
  status VARCHAR(50) DEFAULT 'active' CHECK (status IN ('active', 'closed', 'completed')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

#### Products 表

```sql
CREATE TABLE products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  campaign_id UUID REFERENCES campaigns(id),
  name VARCHAR(500) NOT NULL,
  description TEXT,
  price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category VARCHAR(100),
  status VARCHAR(50) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'sold_out')),
  images JSONB DEFAULT '[]',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  deleted_at TIMESTAMP
);

CREATE INDEX idx_products_seller ON products(seller_id);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_products_status ON products(status);
CREATE INDEX idx_products_price ON products(price);
CREATE INDEX idx_products_name_gin ON products USING gin(to_tsvector('english', name));
```

#### Orders 表

```sql
CREATE TABLE orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(50) UNIQUE NOT NULL,
  buyer_id UUID NOT NULL REFERENCES users(id),
  campaign_id UUID REFERENCES campaigns(id),
  items_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
  agent_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
  domestic_shipping_fee DECIMAL(10, 2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(10, 2) NOT NULL GENERATED ALWAYS AS (items_amount + agent_fee + domestic_shipping_fee) STORED,
  status VARCHAR(50) NOT NULL DEFAULT 'pending_payment' 
    CHECK (status IN ('pending_payment', 'paid', 'purchasing', 'returning', 'shipped_locally', 'completed', 'cancelled', 'refunded', 'out_of_stock')),
  payment_status VARCHAR(50) NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
  shipping_address JSONB NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  cancelled_at TIMESTAMP,
  completed_at TIMESTAMP
);

CREATE INDEX idx_orders_buyer ON orders(buyer_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_order_number ON orders(order_number);
CREATE INDEX idx_orders_created_at ON orders(created_at);
```

#### Order_Items 表

```sql
CREATE TABLE order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id),
  product_name VARCHAR(500) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
  subtotal DECIMAL(10, 2) NOT NULL CHECK (subtotal >= 0),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);
```

#### Payments 表

```sql
CREATE TABLE payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES orders(id),
  amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
  currency VARCHAR(3) NOT NULL DEFAULT 'TWD',
  payment_method VARCHAR(50) NOT NULL 
    CHECK (payment_method IN ('stripe', 'paypal', 'ecpay', 'newebpay', 'linepay', 'applepay')),
  status VARCHAR(50) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  gateway_transaction_id VARCHAR(255),
  gateway_response JSONB,
  escrow_status VARCHAR(50) DEFAULT 'held'
    CHECK (escrow_status IN ('held', 'released', 'refunded')),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP,
  refunded_at TIMESTAMP
);

CREATE INDEX idx_payments_order ON payments(order_id);
CREATE INDEX idx_payments_status ON payments(status);
CREATE INDEX idx_payments_gateway_transaction ON payments(gateway_transaction_id);
```

#### Refunds 表

```sql
CREATE TABLE refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES payments(id),
  amount DECIMAL(10, 2) NOT NULL CHECK (amount >= 0),
  reason TEXT NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'completed', 'failed')),
  gateway_refund_id VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP
);

CREATE INDEX idx_refunds_payment ON refunds(payment_id);
CREATE INDEX idx_refunds_status ON refunds(status);
```

#### Sessions 表（Redis）

```typescript
// Redis Key: session:{sessionId}
interface SessionData {
  userId: string;
  role: string;
  ipAddress: string;
  userAgent: string;
  createdAt: number;
  lastActivity: number;
  csrfToken: string;
}

// TTL: 30 minutes (1800 seconds)
```

#### Rate Limit 資料（Redis）

```typescript
// Redis Key: ratelimit:{ipAddress}:{endpoint}
interface RateLimitData {
  count: number;
  resetAt: number;
}

// TTL: 1 minute (60 seconds)
```

### 資料模型關聯圖

```mermaid
erDiagram
    USERS ||--o{ PRODUCTS : "sells"
    USERS ||--o{ ORDERS : "places"
    ORDERS ||--|{ ORDER_ITEMS : "contains"
    PRODUCTS ||--o{ ORDER_ITEMS : "included_in"
    ORDERS ||--o{ PAYMENTS : "paid_by"
    PAYMENTS ||--o{ REFUNDS : "has"
    
    USERS {
        uuid id PK
        string email UK
        string password_hash
        string name
        enum role
        boolean email_verified
        timestamp created_at
    }
    
    PRODUCTS {
        uuid id PK
        uuid seller_id FK
        string name
        text description
        decimal price
        integer stock
        string category
        enum status
        jsonb images
        timestamp created_at
    }
    
    ORDERS {
        uuid id PK
        string order_number UK
        uuid buyer_id FK
        decimal total_amount
        enum status
        enum payment_status
        jsonb shipping_address
        timestamp created_at
    }
    
    ORDER_ITEMS {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        string product_name
        integer quantity
        decimal price
        decimal subtotal
    }
    
    PAYMENTS {
        uuid id PK
        uuid order_id FK
        decimal amount
        string currency
        enum payment_method
        enum status
        string gateway_transaction_id
        jsonb gateway_response
        enum escrow_status
        timestamp created_at
    }
    
    REFUNDS {
        uuid id PK
        uuid payment_id FK
        decimal amount
        text reason
        enum status
        timestamp created_at
    }
```

### 資料加密策略

1. **密碼**：使用 bcrypt 雜湊（成本因子 12）
2. **個人資料**：使用 AES-256-GCM 加密儲存（姓名、地址、電話）
3. **付款資料**：不儲存完整信用卡號，僅儲存後四碼和閘道 Token
4. **Session**：使用加密的 JWT Token，儲存在 HttpOnly Cookie
5. **傳輸**：所有連線強制使用 HTTPS (TLS 1.3)


## 正確性屬性

*屬性（Property）是一個特徵或行為，應該在系統的所有有效執行中保持為真——本質上是關於系統應該做什麼的正式陳述。屬性作為人類可讀規格與機器可驗證正確性保證之間的橋樑。*

基於需求分析和 prework 評估，本系統的核心業務邏輯適合使用屬性測試（Property-Based Testing）來驗證正確性。以下屬性涵蓋了付款處理、訂單管理、輸入驗證和資金託管等關鍵功能。

### 屬性 1：付款資料往返保持等價性

*對於任何*有效的 Transaction 物件，將其格式化為 JSON 後再解析回物件，應該產生與原始物件等價的結果。

**驗證需求：需求 11.5**

**說明**：這是經典的序列化往返屬性。確保付款交易資料在序列化和反序列化過程中不會遺失或損壞資訊，這對於付款系統的資料完整性至關重要。

### 屬性 2：金額格式化保留精度

*對於任何*包含金額欄位的 Transaction 物件，格式化後的 JSON 中所有金額欄位應該保留兩位小數。

**驗證需求：需求 11.6**

**說明**：確保金額在格式化過程中保持正確的精度，避免因浮點數運算或格式化錯誤導致的金額誤差。

### 屬性 3：訂單狀態轉換的有效性

*對於任何*訂單，狀態轉換必須遵循有效的狀態機規則：
- `pending_payment` → `paid` | `cancelled`
- `paid` → `purchasing` | `refunded` | `out_of_stock`
- `purchasing` → `returning` | `refunded` | `out_of_stock`
- `returning` → `shipped_locally`
- `shipped_locally` → `completed` | `refunded`
- `completed`、`cancelled` 和 `out_of_stock` 為終止狀態

**驗證需求：需求 9.4, 9.5**

**說明**：確保訂單狀態轉換符合業務邏輯，防止無效的狀態轉換（如從 `completed` 轉換到 `pending_payment`）。

### 屬性 4：付款成功後訂單狀態更新

*對於任何*狀態為 `pending_payment` 的訂單，當付款成功事件發生時，訂單狀態應該更新為 `paid`。

**驗證需求：需求 9.5, 10.5**

**說明**：驗證付款成功事件正確觸發訂單狀態更新，確保付款和訂單狀態的一致性。

### 屬性 5：資金託管一致性

*對於任何*成功的付款，資金應該立即進入 Escrow 帳戶，且 Escrow 狀態為 `held`，直到訂單完成或退款。

**驗證需求：需求 13.1, 13.2**

**說明**：確保付款資金正確進入託管帳戶，保護買賣雙方的資金安全。

### 屬性 6：資金託管釋放條件

*對於任何*狀態為 `held` 的 Escrow 資金，只有在以下條件之一滿足時才能釋放：
- 買家確認收貨
- 出貨後 14 天自動確認
- 發生退款

**驗證需求：需求 13.3, 13.4, 13.5**

**說明**：確保資金釋放遵循業務規則，防止資金被不當釋放或扣留。

### 屬性 7：退款前置條件驗證

*對於任何*退款請求，只有當訂單狀態為 `paid` 或 `processing` 時才能被接受。

**驗證需求：需求 12.1**

**說明**：確保退款只能在有效的訂單狀態下進行，防止對已完成或已取消的訂單進行退款。

### 屬性 8：庫存檢查一致性

*對於任何*商品加入購物車的請求，當且僅當商品庫存數量大於或等於請求數量時，請求應該被接受。

**驗證需求：需求 9.1**

**說明**：確保庫存檢查邏輯正確，防止超賣情況發生。

### 屬性 9：訂單自動取消時效性

*對於任何*建立後 30 分鐘內未付款的訂單，系統應該自動將其狀態更新為 `cancelled` 並釋放預留庫存。

**驗證需求：需求 9.8**

**說明**：確保未付款訂單及時被取消，釋放庫存供其他買家購買。

### 屬性 10：電子郵件格式驗證

*對於任何*電子郵件輸入，驗證器應該接受符合 RFC 5322 標準的有效格式，拒絕無效格式。

**驗證需求：需求 1.1**

**說明**：確保電子郵件驗證邏輯正確處理各種有效和無效的電子郵件格式。

### 屬性 11：密碼複雜度驗證

*對於任何*密碼輸入，驗證器應該接受長度至少 12 個字元且包含大小寫字母、數字和特殊符號的密碼，拒絕不符合要求的密碼。

**驗證需求：需求 1.2**

**說明**：確保密碼複雜度要求被正確執行，提高帳戶安全性。

### 屬性 12：驗證 Token 時效性

*對於任何*電子郵件驗證 Token，當且僅當 Token 在生成後 24 小時內使用時，驗證應該成功。

**驗證需求：需求 1.4, 1.5**

**說明**：確保驗證 Token 的時效性檢查正確，防止過期 Token 被使用。

### 屬性 13：登入失敗鎖定機制

*對於任何*使用者帳戶，當連續登入失敗次數達到 5 次時，帳戶應該被鎖定 30 分鐘。

**驗證需求：需求 1.6**

**說明**：確保帳戶鎖定機制正確執行，防止暴力破解攻擊。

### 屬性 14：Session 安全屬性

*對於任何*成功登入，生成的 Session Cookie 必須包含 `HttpOnly`、`Secure` 和 `SameSite` 屬性。

**驗證需求：需求 1.7, 16.5**

**說明**：確保 Session Cookie 包含必要的安全屬性，防止 XSS 和 CSRF 攻擊。

### 屬性 15：Session 過期時效性

*對於任何*Session，當使用者閒置時間超過 30 分鐘時，Session 應該自動失效。

**驗證需求：需求 1.8**

**說明**：確保閒置 Session 及時過期，降低帳戶被未授權存取的風險。

### 屬性 16：資源存取授權檢查

*對於任何*使用者嘗試存取資源的請求，系統應該驗證使用者是否擁有該資源的存取權限，拒絕未授權的存取。

**驗證需求：需求 2.2, 2.3, 2.4**

**說明**：確保授權檢查正確執行，防止使用者存取不屬於自己的資源。

### 屬性 17：HTML 內容清理

*對於任何*包含 HTML 標籤的使用者輸入，清理後的輸出不應該包含可執行的 JavaScript 程式碼或危險的 HTML 標籤。

**驗證需求：需求 3.2, 3.6**

**說明**：確保 XSS 防護機制正確清理惡意內容，保護使用者免受跨站腳本攻擊。

### 屬性 18：檔案上傳驗證

*對於任何*檔案上傳請求，驗證器應該檢查檔案類型是否在允許清單中，且檔案大小不超過 5MB。

**驗證需求：需求 3.4**

**說明**：確保檔案上傳驗證正確執行，防止惡意檔案上傳和資源濫用。

### 屬性 19：URL 協定限制

*對於任何*URL 輸入，驗證器應該只接受 HTTP 和 HTTPS 協定，拒絕其他協定（如 `javascript:`、`data:`）。

**驗證需求：需求 3.5**

**說明**：確保 URL 驗證正確限制協定，防止協定注入攻擊。

### 屬性 20：付款回調驗證真實性

*對於任何*來自付款閘道的回調通知，系統應該驗證通知的簽名或 Token，只接受真實的通知。

**驗證需求：需求 10.4**

**說明**：確保付款回調驗證機制正確執行，防止偽造的付款通知。

### 屬性 21：稽核日誌完整性

*對於任何*重要操作（身份驗證、授權、付款、資料修改），系統應該記錄包含時間戳記、使用者 ID、操作類型、IP 位址和操作結果的稽核日誌。

**驗證需求：需求 14.1, 14.2, 14.3, 14.4, 14.5**

**說明**：確保所有重要操作都被正確記錄，提供完整的稽核追蹤。

### 屬性 22：訂單編號唯一性

*對於任何*新建立的訂單，生成的訂單編號必須是唯一的，不與系統中任何現有訂單編號重複。

**驗證需求：需求 9.3**

**說明**：確保訂單編號的唯一性，防止訂單混淆和資料衝突。

### 屬性 23：訂單總金額計算正確性

*對於任何*訂單，訂單總金額應該等於所有訂單項目的小計之和。

**驗證需求：需求 9.2**

**說明**：確保訂單金額計算正確，防止金額錯誤導致的財務問題。

### 屬性反思與合併

在分析上述屬性後，我們識別出以下可以合併的屬性：

- **屬性 3 和屬性 4** 可以合併為一個更全面的「訂單狀態轉換正確性」屬性，涵蓋所有有效轉換和觸發條件
- **屬性 10 和屬性 11** 都是輸入驗證屬性，但驗證不同的欄位，保持獨立更清晰
- **屬性 17、18、19** 都是輸入清理和驗證，但針對不同類型的輸入，保持獨立

經過反思，我們保留所有 23 個屬性，因為每個屬性都提供獨特的驗證價值，涵蓋不同的業務邏輯和安全要求。

## 錯誤處理

### 錯誤分類

系統錯誤分為以下類別：

1. **驗證錯誤（Validation Errors）**：使用者輸入不符合要求
2. **授權錯誤（Authorization Errors）**：使用者無權執行操作
3. **業務邏輯錯誤（Business Logic Errors）**：操作違反業務規則
4. **外部服務錯誤（External Service Errors）**：第三方服務調用失敗
5. **系統錯誤（System Errors）**：伺服器內部錯誤

### 錯誤回應格式

所有 API 錯誤回應遵循統一格式：

```typescript
interface ErrorResponse {
  error: {
    code: string;           // 錯誤代碼（如 "INVALID_EMAIL"）
    message: string;        // 使用者友善的錯誤訊息
    details?: any;          // 詳細錯誤資訊（僅在開發環境）
    timestamp: string;      // ISO 8601 時間戳記
    requestId: string;      // 請求追蹤 ID
  };
}
```

### HTTP 狀態碼對應

- **400 Bad Request**：驗證錯誤、格式錯誤
- **401 Unauthorized**：未認證或 Token 無效
- **403 Forbidden**：已認證但無權限
- **404 Not Found**：資源不存在
- **409 Conflict**：資源衝突（如重複的電子郵件）
- **422 Unprocessable Entity**：業務邏輯錯誤
- **429 Too Many Requests**：速率限制
- **500 Internal Server Error**：系統錯誤
- **502 Bad Gateway**：外部服務錯誤
- **503 Service Unavailable**：服務暫時無法使用

### 錯誤處理策略

1. **驗證錯誤**：
   - 返回具體的驗證錯誤訊息
   - 指出哪個欄位驗證失敗
   - 提供修正建議

2. **授權錯誤**：
   - 不洩露資源是否存在
   - 統一返回 403 Forbidden
   - 記錄到稽核日誌

3. **業務邏輯錯誤**：
   - 返回清楚的業務規則說明
   - 提供可能的解決方案
   - 記錄到應用日誌

4. **外部服務錯誤**：
   - 實作重試機制（指數退避）
   - 提供降級方案
   - 記錄詳細錯誤資訊供排查

5. **系統錯誤**：
   - 返回通用錯誤訊息（不洩露內部資訊）
   - 記錄完整堆疊追蹤到日誌
   - 觸發告警通知開發團隊

### 錯誤日誌記錄

```typescript
interface ErrorLog {
  level: 'error' | 'warn' | 'info';
  timestamp: Date;
  requestId: string;
  userId?: string;
  errorCode: string;
  errorMessage: string;
  stackTrace?: string;
  context: {
    service: string;
    endpoint: string;
    method: string;
    ipAddress: string;
    userAgent: string;
  };
}
```

### 安全考量

- **不洩露敏感資訊**：錯誤訊息不包含資料庫結構、檔案路徑、內部 IP 等
- **統一錯誤訊息**：相似的錯誤使用相同的訊息，避免資訊洩露
- **速率限制**：對錯誤請求也實施速率限制，防止探測攻擊
- **錯誤追蹤**：所有錯誤都有唯一的 requestId，便於追蹤和排查

## 測試策略

### 測試金字塔

本系統採用測試金字塔策略，包含以下測試層級：

```
        /\
       /  \      E2E 測試（5%）
      /____\
     /      \    整合測試（15%）
    /________\
   /          \  單元測試（80%）
  /__________  \
```

### 單元測試

**目標**：測試個別函式和類別的正確性

**工具**：Jest + TypeScript

**覆蓋率目標**：≥ 80%

**測試範圍**：
- 輸入驗證邏輯
- 業務邏輯函式
- 資料轉換和格式化
- 錯誤處理邏輯
- 工具函式

**範例**：

```typescript
describe('EmailValidator', () => {
  it('should accept valid email addresses', () => {
    expect(EmailValidator.validate('user@example.com')).toBe(true);
  });

  it('should reject invalid email addresses', () => {
    expect(EmailValidator.validate('invalid-email')).toBe(false);
  });
});
```

### 屬性測試（Property-Based Testing）

**目標**：驗證系統的通用屬性在大量隨機輸入下保持正確

**工具**：fast-check（JavaScript/TypeScript 的屬性測試庫）

**測試配置**：
- 每個屬性測試至少 100 次迭代
- 使用自定義生成器產生符合業務規則的測試資料
- 每個測試標註對應的設計文件屬性編號

**測試範圍**：
- 付款資料序列化/反序列化（屬性 1）
- 訂單狀態轉換（屬性 3, 4）
- 資金託管邏輯（屬性 5, 6）
- 輸入驗證（屬性 10, 11, 17, 18, 19）
- 安全機制（屬性 13, 14, 15）

**範例**：

```typescript
import * as fc from 'fast-check';

// Feature: secure-shopping-agent-platform, Property 1: 付款資料往返保持等價性
describe('Transaction serialization round-trip', () => {
  it('should preserve transaction data after format and parse', () => {
    fc.assert(
      fc.property(
        transactionArbitrary(), // 自定義生成器
        (transaction) => {
          const formatted = TransactionFormatter.format(transaction);
          const parsed = TransactionParser.parse(formatted);
          expect(parsed).toEqual(transaction);
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: secure-shopping-agent-platform, Property 8: 庫存檢查一致性
describe('Stock availability check', () => {
  it('should accept order only when stock is sufficient', () => {
    fc.assert(
      fc.property(
        fc.nat(1000), // stock
        fc.nat(1000), // quantity
        (stock, quantity) => {
          const result = InventoryManager.checkAvailability(stock, quantity);
          expect(result).toBe(stock >= quantity);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### 整合測試

**目標**：測試多個元件之間的互動和外部服務整合

**工具**：Jest + Supertest + Testcontainers

**測試範圍**：
- API 端點測試
- 資料庫操作測試
- 付款閘道整合測試（使用 sandbox 環境）
- 訊息佇列測試
- 快取測試

**範例**：

```typescript
describe('Order API Integration', () => {
  let app: Express;
  let db: Database;

  beforeAll(async () => {
    // 啟動測試資料庫容器
    db = await startTestDatabase();
    app = createApp(db);
  });

  it('should create order and reserve stock', async () => {
    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${testToken}`)
      .send({
        items: [{ productId: 'prod-123', quantity: 2 }],
        shippingAddress: testAddress
      });

    expect(response.status).toBe(201);
    expect(response.body.orderId).toBeDefined();

    // 驗證庫存被預留
    const product = await db.products.findById('prod-123');
    expect(product.stock).toBe(originalStock - 2);
  });
});
```

### E2E 測試

**目標**：測試完整的使用者流程

**工具**：Playwright / Cypress

**測試範圍**：
- 使用者註冊和登入流程
- 商品瀏覽和搜尋
- 完整的購買流程（加入購物車 → 結帳 → 付款 → 確認）
- 訂單追蹤
- 退款流程

**範例**：

```typescript
test('complete purchase flow', async ({ page }) => {
  // 登入
  await page.goto('/login');
  await page.fill('[name="email"]', 'buyer@example.com');
  await page.fill('[name="password"]', 'SecurePass123!');
  await page.click('button[type="submit"]');

  // 瀏覽商品
  await page.goto('/products');
  await page.click('text=測試商品');

  // 加入購物車
  await page.click('button:has-text("加入購物車")');

  // 結帳
  await page.goto('/cart');
  await page.click('button:has-text("結帳")');

  // 填寫收貨地址
  await page.fill('[name="recipientName"]', '測試買家');
  await page.fill('[name="address"]', '測試地址 123 號');

  // 選擇付款方式並完成付款
  await page.click('text=信用卡付款');
  await page.click('button:has-text("確認付款")');

  // 驗證訂單確認頁面
  await expect(page.locator('text=訂單已建立')).toBeVisible();
});
```

### 安全測試

**目標**：驗證系統的安全防護機制

**工具**：OWASP ZAP / Burp Suite

**測試範圍**：
- SQL 注入測試
- XSS 攻擊測試
- CSRF 攻擊測試
- 身份驗證繞過測試
- 授權繞過測試
- 速率限制測試
- Session 劫持測試

### 效能測試

**目標**：驗證系統在負載下的效能表現

**工具**：k6 / Artillery

**測試場景**：
- 1000 並發使用者瀏覽商品
- 100 並發使用者同時下單
- 付款閘道回調處理效能
- 資料庫查詢效能

**效能指標**：
- 回應時間 P95 < 3 秒
- 回應時間 P99 < 5 秒
- 錯誤率 < 0.1%
- 吞吐量 > 1000 req/s

### CI/CD 整合

**自動化測試流程**：

1. **Pull Request 階段**：
   - 執行所有單元測試
   - 執行程式碼覆蓋率檢查（≥ 80%）
   - 執行 Lint 和格式檢查
   - 執行安全掃描（依賴漏洞檢查）

2. **Merge 到主分支**：
   - 執行所有單元測試和屬性測試
   - 執行整合測試
   - 執行 E2E 測試（關鍵流程）
   - 建立 Docker 映像

3. **部署到 Staging**：
   - 執行完整的 E2E 測試套件
   - 執行效能測試
   - 執行安全掃描

4. **部署到 Production**：
   - 執行煙霧測試（Smoke Tests）
   - 監控關鍵指標
   - 準備回滾方案

---

**文件版本：** 1.0  
**建立日期：** 2025年  
**狀態：** 待審核
