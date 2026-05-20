-- 建立 campaigns (行程) 資料表
CREATE TABLE campaigns (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  status TEXT,
  date TEXT,
  image TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 建立 products (商品) 資料表
CREATE TABLE products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  shippingInfo TEXT,
  campaignId TEXT,
  images JSONB DEFAULT '[]'::jsonb,
  sizes JSONB DEFAULT '[]'::jsonb,
  tags JSONB DEFAULT '[]'::jsonb,
  isBestSeller BOOLEAN DEFAULT false,
  status TEXT,
  price NUMERIC DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc'::text, NOW())
);

-- 由於我們目前不使用 RLS (Row Level Security)，請在 Supabase 後台關閉這兩張表的 RLS，或是執行以下開放權限（針對唯讀或由我們 API 存取）：
ALTER TABLE campaigns DISABLE ROW LEVEL SECURITY;
ALTER TABLE products DISABLE ROW LEVEL SECURITY;
