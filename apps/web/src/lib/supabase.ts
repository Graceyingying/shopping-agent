import { createClient } from '@supabase/supabase-js';

// 這裡的環境變數會從 .env 或 Vercel 設定中讀取
const rawUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseUrl = rawUrl.replace(/\/rest\/v1\/?$/, '').replace(/\/$/, '');
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('缺少 Supabase 金鑰，請確定有正確設定 VITE_SUPABASE_URL 與 VITE_SUPABASE_ANON_KEY');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
