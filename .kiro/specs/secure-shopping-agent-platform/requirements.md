# 需求文件：安全代購網站平台

## 簡介

本文件定義安全代購網站平台（Secure Shopping Agent Platform）的功能與非功能需求。該平台是一個完整的電商系統，專為代購業務設計，提供商品展示、訂單管理、安全付款、以及全面的安全保護機制，確保買家、賣家和平台的資料與資金安全。

## 術語表

- **Platform（平台）**: 安全代購網站系統
- **User（使用者）**: 平台的任何使用者，包括買家、賣家和管理員
- **Buyer（買家）**: 在平台上購買商品的使用者
- **Seller（賣家/代購者）**: 在平台上提供代購服務的使用者
- **Product（商品）**: 可供購買的代購商品項目
- **Order（訂單）**: 買家提交的購買請求
- **Campaign（行程檔期）**: 代購者出國親自帶貨的專屬連線行程
- **Payment_Gateway（付款閘道）**: 第三方付款服務提供商（如 Stripe、PayPal、ECPay、NewebPay、LINE Pay、Apple Pay）
- **Transaction（交易）**: 涉及資金轉移的付款操作
- **Personal_Data（個人資料）**: 可識別個人身份的資訊（姓名、地址、電話、電子郵件等）
- **Authentication_System（身份驗證系統）**: 驗證使用者身份的系統元件
- **Authorization_System（授權系統）**: 控制使用者存取權限的系統元件
- **Audit_Log（稽核日誌）**: 記錄系統操作和安全事件的日誌
- **Session（會話）**: 使用者登入後的活動期間
- **HTTPS**: 安全超文本傳輸協定
- **Encryption（加密）**: 資料保護技術
- **SQL_Injection（SQL 注入）**: 常見的網站攻擊手法
- **XSS（跨站腳本攻擊）**: Cross-Site Scripting 攻擊
- **CSRF（跨站請求偽造）**: Cross-Site Request Forgery 攻擊
- **Rate_Limiter（速率限制器）**: 限制請求頻率的系統元件
- **Input_Validator（輸入驗證器）**: 驗證使用者輸入的系統元件
- **Payment_Processor（付款處理器）**: 處理付款交易的系統元件
- **Refund（退款）**: 將資金返還給買家的操作
- **Escrow（第三方託管）**: 暫時持有資金直到交易完成的機制

## 需求

### 需求 1：使用者身份驗證

**使用者故事：** 作為使用者，我希望能夠安全地註冊和登入平台，以便保護我的帳戶不被未授權存取。

#### 驗收標準

1. WHEN 使用者提交註冊表單，THE Authentication_System SHALL 驗證電子郵件格式的有效性
2. WHEN 使用者提交註冊表單，THE Authentication_System SHALL 要求密碼長度至少 12 個字元且包含大小寫字母、數字和特殊符號
3. WHEN 使用者成功註冊，THE Authentication_System SHALL 發送驗證電子郵件到使用者信箱
4. WHEN 使用者點擊驗證連結，THE Authentication_System SHALL 在 24 小時內啟用帳戶
5. IF 驗證連結超過 24 小時，THEN THE Authentication_System SHALL 拒絕啟用並要求重新發送驗證郵件
6. WHEN 使用者登入失敗超過 5 次，THE Authentication_System SHALL 鎖定帳戶 30 分鐘
7. WHEN 使用者成功登入，THE Authentication_System SHALL 建立加密的 Session 並設定 HttpOnly 和 Secure 標記
8. WHEN 使用者閒置超過 30 分鐘，THE Authentication_System SHALL 自動登出使用者

### 需求 2：授權與存取控制

**使用者故事：** 作為平台管理員，我希望能夠控制不同角色的存取權限，以便確保使用者只能執行其被授權的操作。

#### 驗收標準

1. THE Authorization_System SHALL 支援三種角色：買家、賣家和管理員
2. WHEN 使用者嘗試存取資源，THE Authorization_System SHALL 驗證使用者的角色權限
3. WHEN 買家嘗試存取其他買家的訂單，THE Authorization_System SHALL 拒絕存取
4. WHEN 賣家嘗試修改其他賣家的商品，THE Authorization_System SHALL 拒絕操作
5. WHEN 管理員執行敏感操作，THE Authorization_System SHALL 要求二次身份驗證
6. THE Authorization_System SHALL 記錄所有授權失敗事件到 Audit_Log

### 需求 3：輸入驗證與防護

**使用者故事：** 作為平台開發者，我希望系統能夠驗證和清理所有使用者輸入，以便防止注入攻擊和惡意輸入。

#### 驗收標準

1. WHEN 使用者提交任何表單資料，THE Input_Validator SHALL 驗證資料類型和格式
2. WHEN 使用者輸入包含 HTML 標籤，THE Input_Validator SHALL 清理或轉義所有 HTML 內容
3. WHEN 系統執行資料庫查詢，THE Platform SHALL 使用參數化查詢防止 SQL_Injection
4. WHEN 使用者上傳檔案，THE Input_Validator SHALL 驗證檔案類型、大小不超過 5MB 且掃描惡意內容
5. WHEN 使用者輸入 URL，THE Input_Validator SHALL 驗證 URL 格式並限制允許的協定為 HTTP 和 HTTPS
6. THE Input_Validator SHALL 拒絕包含 JavaScript 程式碼的輸入以防止 XSS

### 需求 4：CSRF 防護

**使用者故事：** 作為使用者，我希望平台能夠防止跨站請求偽造攻擊，以便保護我的帳戶不被惡意網站利用。

#### 驗收標準

1. WHEN 使用者載入包含表單的頁面，THE Platform SHALL 生成唯一的 CSRF Token
2. WHEN 使用者提交表單，THE Platform SHALL 驗證 CSRF Token 的有效性
3. IF CSRF Token 無效或缺失，THEN THE Platform SHALL 拒絕請求並返回 403 錯誤
4. THE Platform SHALL 為每個 Session 生成不同的 CSRF Token
5. WHEN Session 過期，THE Platform SHALL 使所有相關的 CSRF Token 失效

### 需求 5：速率限制與 DDoS 防護

**使用者故事：** 作為平台管理員，我希望系統能夠限制請求頻率，以便防止濫用和拒絕服務攻擊。

#### 驗收標準

1. WHEN 單一 IP 位址在 1 分鐘內發送超過 100 個請求，THE Rate_Limiter SHALL 暫時封鎖該 IP 10 分鐘
2. WHEN 使用者在 1 分鐘內嘗試登入超過 5 次，THE Rate_Limiter SHALL 延遲回應時間至 5 秒
3. WHEN 使用者在 1 小時內建立超過 10 個訂單，THE Rate_Limiter SHALL 要求額外驗證
4. THE Rate_Limiter SHALL 記錄所有被限制的請求到 Audit_Log
5. WHERE 使用者已通過身份驗證，THE Rate_Limiter SHALL 提高速率限制至每分鐘 200 個請求

### 需求 6：資料加密與傳輸安全

**使用者故事：** 作為使用者，我希望我的資料在傳輸和儲存時都被加密，以便防止資料洩露。

#### 驗收標準

1. THE Platform SHALL 強制所有連線使用 HTTPS 協定
2. WHEN 使用者透過 HTTP 存取，THE Platform SHALL 自動重新導向至 HTTPS
3. THE Platform SHALL 使用 TLS 1.3 或更高版本進行加密傳輸
4. WHEN 系統儲存密碼，THE Platform SHALL 使用 bcrypt 或 Argon2 進行雜湊處理，並使用至少 12 輪的成本因子
5. WHEN 系統儲存 Personal_Data，THE Platform SHALL 使用 AES-256 加密演算法
6. THE Platform SHALL 使用獨立的加密金鑰管理服務儲存加密金鑰
7. THE Platform SHALL 每 90 天輪換加密金鑰

### 需求 7：個人資料保護與隱私合規

**使用者故事：** 作為使用者，我希望平台能夠保護我的個人資料並遵守隱私法規，以便我能夠控制自己的資料。

#### 驗收標準

1. WHEN 使用者首次註冊，THE Platform SHALL 顯示隱私政策並要求明確同意
2. THE Platform SHALL 提供使用者存取其所有 Personal_Data 的功能
3. WHEN 使用者請求刪除帳戶，THE Platform SHALL 在 30 天內永久刪除所有 Personal_Data
4. THE Platform SHALL 僅收集完成服務所必需的 Personal_Data
5. THE Platform SHALL 記錄所有 Personal_Data 的存取和修改操作到 Audit_Log
6. WHEN 發生資料洩露事件，THE Platform SHALL 在 72 小時內通知受影響的使用者
7. THE Platform SHALL 提供使用者匯出其 Personal_Data 為 JSON 格式的功能
8. THE Platform SHALL 提供使用者撤回資料處理同意的功能

### 需求 8：商品管理

**使用者故事：** 作為賣家，我希望能夠新增、編輯和管理我的代購商品，以便買家能夠瀏覽和購買。

#### 驗收標準

1. WHEN 賣家新增 Product，THE Platform SHALL 要求提供商品名稱、描述、價格、庫存數量和至少一張圖片，並可選擇綁定特定的 Campaign
2. WHEN 賣家上傳商品圖片，THE Platform SHALL 驗證圖片格式為 JPEG、PNG 或 WebP 且大小不超過 5MB
3. WHEN 賣家設定商品價格，THE Platform SHALL 驗證價格為正數且最多兩位小數
4. THE Platform SHALL 允許賣家設定商品狀態為「上架」、「下架」或「售完」
5. WHEN 賣家修改 Product，THE Platform SHALL 記錄修改歷史到 Audit_Log
6. WHEN 買家瀏覽商品，THE Platform SHALL 僅顯示狀態為「上架」且庫存大於 0 的 Product

### 需求 9：訂單管理

**使用者故事：** 作為買家，我希望能夠建立和追蹤訂單，以便管理我的購買流程。

#### 驗收標準

1. WHEN 買家將 Product 加入購物車，THE Platform SHALL 驗證商品庫存是否充足
2. WHEN 買家提交 Order，THE Platform SHALL 建立包含商品清單、總金額、收貨地址和聯絡資訊的訂單記錄
3. WHEN Order 建立成功，THE Platform SHALL 生成唯一的訂單編號並發送確認電子郵件給買家
4. THE Platform SHALL 支援訂單狀態：「待付款」、「已付款」、「國外採購中」、「搭機帶回中」、「已國內出貨」、「已完成」、「已取消」、「缺貨取消」
5. WHEN 買家付款成功，THE Platform SHALL 透過訊息佇列同步更新訂單狀態為「已付款」並通知賣家
6. WHEN 賣家更新訂單狀態，THE Platform SHALL 發送通知電子郵件給買家
7. WHEN 買家查詢訂單，THE Platform SHALL 顯示訂單詳情和當前狀態
8. WHEN Order 建立後 30 分鐘內未付款，THE Platform SHALL 自動取消訂單並釋放庫存

### 需求 10：付款系統整合

**使用者故事：** 作為買家，我希望能夠使用安全的付款方式完成交易，以便保護我的資金安全。

#### 驗收標準

1. THE Platform SHALL 整合至少一個 Payment_Gateway（Stripe、PayPal、ECPay、NewebPay、LINE Pay 或 Apple Pay）
2. WHEN 買家選擇付款方式，THE Platform SHALL 重新導向至 Payment_Gateway 的安全付款頁面
3. THE Platform SHALL 不儲存買家的信用卡完整卡號或 CVV 碼
4. WHEN Payment_Gateway 回傳付款成功通知，THE Payment_Processor SHALL 驗證通知的真實性
5. WHEN 付款成功，THE Payment_Processor SHALL 更新 Order 狀態並記錄 Transaction 詳情
6. IF 付款失敗，THEN THE Payment_Processor SHALL 記錄失敗原因並通知買家
7. THE Payment_Processor SHALL 記錄所有 Transaction 到 Audit_Log
8. WHEN 買家完成付款，THE Platform SHALL 在 5 秒內顯示付款確認頁面
9. WHEN 買家使用 LINE Pay，THE Platform SHALL 支援 LINE Pay 的付款流程和回調驗證
10. WHEN 買家使用 Apple Pay，THE Platform SHALL 驗證裝置支援並使用 Apple Pay JS API 進行安全付款

### 需求 11：付款資料解析與驗證

**使用者故事：** 作為開發者，我希望系統能夠正確解析和驗證付款閘道的回應資料，以便確保交易資料的完整性。

#### 驗收標準

1. WHEN Payment_Gateway 回傳付款通知，THE Payment_Processor SHALL 解析通知資料為 Transaction 物件
2. WHEN Payment_Processor 解析付款通知，THE Payment_Processor SHALL 驗證必要欄位（訂單編號、金額、狀態、時間戳記）的存在性
3. IF 付款通知格式無效或缺少必要欄位，THEN THE Payment_Processor SHALL 返回描述性錯誤訊息
4. THE Platform SHALL 提供 Transaction_Formatter 將 Transaction 物件格式化為標準 JSON 格式
5. FOR ALL 有效的 Transaction 物件，解析後格式化再解析 SHALL 產生等價的物件（往返屬性）
6. WHEN Payment_Processor 格式化 Transaction，THE Transaction_Formatter SHALL 確保所有金額欄位保留兩位小數
7. WHEN Payment_Processor 解析包含特殊字元的付款通知，THE Payment_Processor SHALL 正確處理 Unicode 字元和跳脫序列

### 需求 12：退款處理

**使用者故事：** 作為買家，我希望在符合條件時能夠申請退款，以便在交易出現問題時保護我的權益。

#### 驗收標準

1. WHEN 買家申請 Refund，THE Platform SHALL 驗證訂單狀態為「已付款」或「處理中」
2. WHEN 買家申請 Refund，THE Platform SHALL 要求提供退款原因
3. WHEN 賣家批准 Refund，THE Payment_Processor SHALL 透過 Payment_Gateway 發起退款交易
4. WHEN 賣家在國外採購發現缺貨，THE Platform SHALL 允許賣家主動將商品或訂單標記為「缺貨取消」並自動發起全額退款
5. WHEN Refund 成功，THE Platform SHALL 更新訂單狀態為「已退款」或「缺貨取消」，並通知買家和賣家
6. THE Platform SHALL 在 7 個工作天內完成退款處理
7. THE Payment_Processor SHALL 記錄所有 Refund 操作到 Audit_Log

### 需求 13：資金託管機制

**使用者故事：** 作為買家和賣家，我希望平台能夠提供資金託管服務，以便確保交易雙方的權益。

#### 驗收標準

1. WHEN 買家完成付款，THE Platform SHALL 將資金保留在 Escrow 帳戶中
2. WHILE Order 狀態為「國外採購中」、「搭機帶回中」或「已國內出貨」，THE Platform SHALL 持有資金在 Escrow 帳戶
3. WHEN 買家確認收貨，THE Platform SHALL 在 24 小時內將資金從 Escrow 轉帳給賣家
4. IF 買家在出貨後 14 天內未確認收貨，THEN THE Platform SHALL 自動確認並釋放資金給賣家
5. WHEN 發生退款，THE Platform SHALL 從 Escrow 帳戶退款給買家
6. THE Platform SHALL 記錄所有 Escrow 資金移動到 Audit_Log

### 需求 14：稽核日誌與監控

**使用者故事：** 作為平台管理員，我希望系統能夠記錄所有重要操作和安全事件，以便進行稽核和問題追蹤。

#### 驗收標準

1. THE Platform SHALL 記錄所有使用者登入、登出和身份驗證失敗事件到 Audit_Log
2. THE Platform SHALL 記錄所有 Personal_Data 的存取、修改和刪除操作到 Audit_Log
3. THE Platform SHALL 記錄所有 Transaction 和 Refund 操作到 Audit_Log
4. THE Platform SHALL 記錄所有授權失敗和安全異常事件到 Audit_Log
5. WHEN 記錄 Audit_Log，THE Platform SHALL 包含時間戳記、使用者 ID、操作類型、IP 位址和操作結果
6. THE Platform SHALL 保留 Audit_Log 至少 2 年
7. THE Platform SHALL 提供管理員搜尋和匯出 Audit_Log 的功能
8. THE Audit_Log SHALL 使用唯讀儲存防止竄改

### 需求 15：錯誤處理與安全回應

**使用者故事：** 作為使用者，我希望系統在發生錯誤時能夠提供清楚的訊息，同時不洩露敏感資訊。

#### 驗收標準

1. WHEN 系統發生錯誤，THE Platform SHALL 返回使用者友善的錯誤訊息
2. THE Platform SHALL 不在錯誤訊息中洩露系統內部資訊（如資料庫結構、檔案路徑、堆疊追蹤）
3. WHEN 發生伺服器錯誤，THE Platform SHALL 記錄完整錯誤詳情到系統日誌
4. WHEN 使用者輸入無效，THE Platform SHALL 返回具體的驗證錯誤訊息
5. IF 發生資料庫連線錯誤，THEN THE Platform SHALL 返回通用錯誤訊息「服務暫時無法使用，請稍後再試」
6. THE Platform SHALL 為所有 API 回應設定適當的 HTTP 狀態碼

### 需求 16：會話管理安全

**使用者故事：** 作為使用者，我希望我的登入會話是安全的，以便防止會話劫持攻擊。

#### 驗收標準

1. WHEN 使用者登入，THE Platform SHALL 生成加密的 Session ID
2. THE Platform SHALL 使用至少 128 位元的隨機 Session ID
3. WHEN 使用者登出，THE Platform SHALL 立即使 Session 失效
4. WHEN 使用者變更密碼，THE Platform SHALL 使所有現有 Session 失效
5. THE Platform SHALL 在 Cookie 中設定 HttpOnly、Secure 和 SameSite 屬性
6. WHEN 偵測到 Session 異常（如 IP 位址突然變更），THE Platform SHALL 要求重新驗證身份
7. THE Platform SHALL 限制每個使用者同時最多 5 個活躍 Session

### 需求 17：商品搜尋與篩選

**使用者故事：** 作為買家，我希望能夠搜尋和篩選商品，以便快速找到我需要的代購商品。

#### 驗收標準

1. WHEN 買家輸入搜尋關鍵字，THE Platform SHALL 在商品名稱和描述中搜尋匹配項目
2. THE Platform SHALL 支援按價格範圍、類別和賣家篩選商品
3. WHEN 買家搜尋商品，THE Platform SHALL 在 2 秒內返回搜尋結果
4. THE Platform SHALL 支援搜尋結果按價格、新增日期或熱門度排序
5. WHEN 搜尋無結果，THE Platform SHALL 顯示建議的相關商品或搜尋提示

### 需求 18：通知系統

**使用者故事：** 作為使用者，我希望能夠收到重要事件的通知，以便及時了解訂單和帳戶狀態。

#### 驗收標準

1. WHEN Order 狀態變更，THE Platform SHALL 發送電子郵件通知給相關的買家和賣家
2. WHEN 付款成功或失敗，THE Platform SHALL 立即發送通知給買家
3. WHEN 使用者密碼被變更，THE Platform SHALL 發送安全警示電子郵件
4. WHEN 偵測到異常登入活動，THE Platform SHALL 發送安全警示給使用者
5. THE Platform SHALL 允許使用者設定通知偏好（電子郵件、站內訊息）
6. WHEN 發送電子郵件，THE Platform SHALL 使用 SPF、DKIM 和 DMARC 驗證防止郵件偽造

### 需求 19：效能與可擴展性

**使用者故事：** 作為平台管理員，我希望系統能夠處理大量並發使用者，以便在業務成長時保持良好效能。

#### 驗收標準

1. WHEN 系統處理商品列表請求，THE Platform SHALL 在 1 秒內返回回應
2. WHEN 系統處理訂單建立請求，THE Platform SHALL 在 3 秒內完成處理
3. THE Platform SHALL 支援至少 1000 個並發使用者
4. THE Platform SHALL 使用快取機制減少資料庫查詢次數
5. WHEN 資料庫查詢超過 5 秒，THE Platform SHALL 記錄慢查詢日誌
6. THE Platform SHALL 支援水平擴展以應對流量增長

### 需求 20：備份與災難復原

**使用者故事：** 作為平台管理員，我希望系統能夠定期備份資料並支援災難復原，以便在發生故障時快速恢復服務。

#### 驗收標準

1. THE Platform SHALL 每日自動備份所有資料庫資料
2. THE Platform SHALL 保留至少 30 天的備份資料
3. THE Platform SHALL 加密所有備份資料
4. THE Platform SHALL 每季度測試備份復原流程
5. WHEN 發生系統故障，THE Platform SHALL 在 4 小時內從備份復原服務
6. THE Platform SHALL 將備份儲存在與主系統不同的地理位置

## 非功能性需求

### 安全性

- 系統必須通過 OWASP Top 10 安全檢查
- 所有敏感資料必須加密儲存和傳輸
- 系統必須支援定期安全稽核和滲透測試

### 合規性

- 系統必須符合 GDPR（歐盟一般資料保護規範）要求
- 系統必須符合 PCI DSS（支付卡產業資料安全標準）Level 1 要求（如果直接處理信用卡資料）
- 系統必須符合台灣個人資料保護法要求

### 可用性

- 系統正常運行時間必須達到 99.9%（每月停機時間不超過 43 分鐘）
- 系統必須支援計劃性維護視窗

### 可維護性

- 程式碼必須包含完整的單元測試，測試覆蓋率至少 80%
- 系統必須提供完整的 API 文件
- 系統必須使用版本控制並遵循語意化版本規範

### 相容性

- 系統必須支援主流瀏覽器（Chrome、Firefox、Safari、Edge）的最新兩個版本
- 系統必須支援響應式設計，適配桌面和行動裝置
- 系統 API 必須遵循 RESTful 設計原則

### 可測試性

- 所有解析器和序列化器必須包含往返屬性測試
- 所有輸入驗證邏輯必須包含屬性測試，驗證不變性和邊界條件
- 所有付款處理邏輯必須包含模擬測試和整合測試

---

**文件版本：** 1.0  
**建立日期：** 2025年  
**狀態：** 初稿待審核
