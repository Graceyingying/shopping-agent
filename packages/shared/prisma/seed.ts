/**
 * Prisma Seed Script
 * 用於建立測試資料
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 開始建立測試資料...');

  // 清除現有資料（開發環境）
  if (process.env.NODE_ENV === 'development') {
    console.log('🗑️  清除現有資料...');
    await prisma.refund.deleteMany();
    await prisma.payment.deleteMany();
    await prisma.orderItem.deleteMany();
    await prisma.order.deleteMany();
    await prisma.product.deleteMany();
    await prisma.campaign.deleteMany();
    await prisma.user.deleteMany();
  }

  // 建立測試使用者
  console.log('👤 建立測試使用者...');

  const passwordHash = await bcrypt.hash('X=s/tTy5350', 12);

  const buyer1 = await prisma.user.create({
    data: {
      email: 'buyer1@example.com',
      passwordHash,
      name: '測試買家一',
      role: 'buyer',
      emailVerified: true,
    },
  });

  const buyer2 = await prisma.user.create({
    data: {
      email: 'buyer2@example.com',
      passwordHash,
      name: '測試買家二',
      role: 'buyer',
      emailVerified: true,
    },
  });

  const seller1 = await prisma.user.create({
    data: {
      email: 'seller1@example.com',
      passwordHash,
      name: '測試賣家一',
      role: 'seller',
      emailVerified: true,
    },
  });

  const seller2 = await prisma.user.create({
    data: {
      email: 'seller2@example.com',
      passwordHash,
      name: '測試賣家二',
      role: 'seller',
      emailVerified: true,
    },
  });

  const admin = await prisma.user.create({
    data: {
      email: 'admin@example.com',
      passwordHash: passwordHash,
      name: '系統管理員',
      role: 'admin',
      emailVerified: true,
    },
  });

  console.log(`✅ 建立 ${5} 個測試使用者`);

  // 建立測試行程檔期
  console.log('📅 建立測試行程檔期...');

  const campaign1 = await prisma.campaign.create({
    data: {
      sellerId: seller1.id,
      name: '日本東京代購 - 2025年1月',
      country: '日本',
      startDate: new Date('2025-01-15'),
      endDate: new Date('2025-01-25'),
      orderCutoffTime: new Date('2025-01-10T23:59:59Z'),
      estimatedShippingDate: new Date('2025-02-01'),
      status: 'active',
    },
  });

  const campaign2 = await prisma.campaign.create({
    data: {
      sellerId: seller2.id,
      name: '韓國首爾代購 - 2025年2月',
      country: '韓國',
      startDate: new Date('2025-02-01'),
      endDate: new Date('2025-02-10'),
      orderCutoffTime: new Date('2025-01-28T23:59:59Z'),
      estimatedShippingDate: new Date('2025-02-15'),
      status: 'active',
    },
  });

  console.log(`✅ 建立 ${2} 個測試行程檔期`);

  // 建立測試商品
  console.log('📦 建立測試商品...');

  const products = await Promise.all([
    // 賣家一的商品
    prisma.product.create({
      data: {
        sellerId: seller1.id,
        campaignId: campaign1.id,
        name: '日本 SKII 神仙水 230ml',
        description: '日本原裝進口，保濕修護精華液',
        price: 5800,
        stock: 10,
        category: '美妝保養',
        status: 'active',
        images: JSON.parse(JSON.stringify([
          'https://example.com/images/skii-1.jpg',
          'https://example.com/images/skii-2.jpg',
        ])),
      },
    }),
    prisma.product.create({
      data: {
        sellerId: seller1.id,
        campaignId: campaign1.id,
        name: 'Nintendo Switch OLED 主機',
        description: '日本版 Nintendo Switch OLED 白色主機',
        price: 10500,
        stock: 5,
        category: '3C電子',
        status: 'active',
        images: JSON.parse(JSON.stringify([
          'https://example.com/images/switch-1.jpg',
        ])),
      },
    }),
    prisma.product.create({
      data: {
        sellerId: seller1.id,
        name: 'Uniqlo 發熱衣',
        description: 'Uniqlo HEATTECH 極暖發熱衣',
        price: 590,
        stock: 20,
        category: '服飾',
        status: 'active',
        images: JSON.parse(JSON.stringify([
          'https://example.com/images/uniqlo-1.jpg',
        ])),
      },
    }),
    // 賣家二的商品
    prisma.product.create({
      data: {
        sellerId: seller2.id,
        campaignId: campaign2.id,
        name: '韓國 Laneige 水酷肌因保濕精華',
        description: '韓國 Laneige 明星商品，深層保濕',
        price: 1280,
        stock: 15,
        category: '美妝保養',
        status: 'active',
        images: JSON.parse(JSON.stringify([
          'https://example.com/images/laneige-1.jpg',
        ])),
      },
    }),
    prisma.product.create({
      data: {
        sellerId: seller2.id,
        campaignId: campaign2.id,
        name: 'BTS 官方周邊商品',
        description: 'BTS 官方周邊 - 應援手燈',
        price: 2500,
        stock: 8,
        category: '娛樂周邊',
        status: 'active',
        images: JSON.parse(JSON.stringify([
          'https://example.com/images/bts-1.jpg',
        ])),
      },
    }),
    prisma.product.create({
      data: {
        sellerId: seller2.id,
        name: '韓國泡麵組合包',
        description: '韓國熱門泡麵 10 包組合',
        price: 450,
        stock: 30,
        category: '食品',
        status: 'active',
        images: JSON.parse(JSON.stringify([
          'https://example.com/images/ramen-1.jpg',
        ])),
      },
    }),
  ]);

  console.log(`✅ 建立 ${products.length} 個測試商品`);

  // 建立測試訂單
  console.log('🛒 建立測試訂單...');

  const order1 = await prisma.order.create({
    data: {
      orderNumber: 'ORD-2025-0001',
      buyerId: buyer1.id,
      campaignId: campaign1.id,
      itemsAmount: 5800,
      agentFee: 580,
      domesticShippingFee: 120,
      totalAmount: 6500,
      status: 'pending_payment',
      paymentStatus: 'pending',
      shippingAddress: JSON.parse(JSON.stringify({
        recipientName: '測試買家一',
        phone: '0912345678',
        address: '台北市信義區信義路五段7號',
        city: '台北市',
        postalCode: '110',
      })),
    },
  });

  await prisma.orderItem.create({
    data: {
      orderId: order1.id,
      productId: products[0].id,
      productName: products[0].name,
      quantity: 1,
      price: 5800,
      subtotal: 5800,
    },
  });

  const order2 = await prisma.order.create({
    data: {
      orderNumber: 'ORD-2025-0002',
      buyerId: buyer2.id,
      campaignId: campaign2.id,
      itemsAmount: 3780,
      agentFee: 378,
      domesticShippingFee: 120,
      totalAmount: 4278,
      status: 'paid',
      paymentStatus: 'completed',
      shippingAddress: JSON.parse(JSON.stringify({
        recipientName: '測試買家二',
        phone: '0923456789',
        address: '新北市板橋區文化路一段188號',
        city: '新北市',
        postalCode: '220',
      })),
    },
  });

  await prisma.orderItem.createMany({
    data: [
      {
        orderId: order2.id,
        productId: products[3].id,
        productName: products[3].name,
        quantity: 2,
        price: 1280,
        subtotal: 2560,
      },
      {
        orderId: order2.id,
        productId: products[4].id,
        productName: products[4].name,
        quantity: 1,
        price: 2500,
        subtotal: 2500,
      },
    ],
  });

  // 為已付款訂單建立付款記錄
  await prisma.payment.create({
    data: {
      orderId: order2.id,
      amount: 4278,
      currency: 'TWD',
      paymentMethod: 'stripe',
      status: 'completed',
      gatewayTransactionId: 'pi_test_123456789',
      gatewayResponse: JSON.parse(JSON.stringify({
        id: 'pi_test_123456789',
        status: 'succeeded',
        amount: 427800, // cents
      })),
      escrowStatus: 'held',
      completedAt: new Date(),
    },
  });

  console.log(`✅ 建立 ${2} 個測試訂單`);

  console.log('✨ 測試資料建立完成！');
  console.log('\n📊 資料摘要：');
  console.log(`   - 使用者: ${5} 個 (3 買家, 2 賣家, 1 管理員)`);
  console.log(`   - 行程檔期: ${2} 個`);
  console.log(`   - 商品: ${products.length} 個`);
  console.log(`   - 訂單: ${2} 個`);
  console.log('\n🔑 測試帳號密碼: X=s/tTy5350');
  console.log('   - buyer1@example.com (買家)');
  console.log('   - buyer2@example.com (買家)');
  console.log('   - seller1@example.com (賣家)');
  console.log('   - seller2@example.com (賣家)');
  console.log('   - admin@example.com (管理員)');
}

main()
  .catch((e) => {
    console.error('❌ 建立測試資料時發生錯誤:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
