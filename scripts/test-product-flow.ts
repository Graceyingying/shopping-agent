import axios from 'axios';

const AUTH_URL = 'http://localhost:3001/api/auth';
const PRODUCT_URL = 'http://localhost:3002/api';

async function runTest() {
  console.log('🚀 開始代購平台流程測試...');

  try {
    // 1. 註冊賣家
    const email = `seller_${Date.now()}@example.com`;
    console.log(`\n[1/5] 註冊新賣家: ${email}`);
    await axios.post(`${AUTH_URL}/register`, {
      email,
      password: 'Password123!',
      name: 'Test Seller',
      role: 'seller'
    });
    console.log('✅ 註冊成功');

    // 注意：實際環境需要驗證 Email，這裡我們假設資料庫已經手動啟用了，
    // 或者你的 Auth Service 在開發模式下會自動驗證。
    // 為了測試順利，我們直接嘗試登入。

    // 2. 登入取得 Token
    console.log('\n[2/5] 賣家登入...');
    const loginRes = await axios.post(`${AUTH_URL}/login`, {
      email,
      password: 'Password123!'
    });
    const token = loginRes.data.accessToken;
    console.log('✅ 登入成功，取得 Token');

    const headers = { Authorization: `Bearer ${token}` };

    // 3. 建立連線行程 (Campaign)
    console.log('\n[3/5] 建立日本代購行程...');
    const campaignRes = await axios.post(`${PRODUCT_URL}/campaigns`, {
      name: '2024 東京春季連線',
      country: 'Japan',
      startDate: new Date(Date.now() + 86400000).toISOString(),
      endDate: new Date(Date.now() + 86400000 * 7).toISOString(),
      orderCutoffTime: new Date(Date.now() + 86400000 * 5).toISOString()
    }, { headers });
    const campaignId = campaignRes.data.data.id;
    console.log(`✅ 行程建立成功: ${campaignId}`);

    // 4. 取得圖片上傳 URL (Pre-signed URL)
    console.log('\n[4/5] 申請圖片上傳連結...');
    const uploadRes = await axios.get(`${PRODUCT_URL}/products/upload-url?fileName=toyota.jpg`, { headers });
    const { uploadUrl, publicUrl } = uploadRes.data.data;
    console.log('✅ 取得上傳連結成功');
    console.log(`🔗 預期公開網址: ${publicUrl}`);

    // 5. 建立商品並綁定行程
    console.log('\n[5/5] 建立代購商品...');
    const productRes = await axios.post(`${PRODUCT_URL}/products`, {
      campaignId,
      name: '限定版皮卡丘公仔',
      description: '東京寶可夢中心限定，一人限購一隻',
      price: 1200,
      stock: 10,
      category: 'Toys',
      images: [publicUrl]
    }, { headers });
    console.log(`✅ 商品建立成功: ${productRes.data.data.id}`);

    console.log('\n🎉 所有流程測試完成！平台運作正常。');

  } catch (error: any) {
    console.error('\n❌ 測試失敗:');
    if (error.response) {
      console.error(`狀態碼: ${error.response.status}`);
      console.error('錯誤訊息:', JSON.stringify(error.response.data, null, 2));
    } else {
      console.error(error.message);
    }
  }
}

runTest();
