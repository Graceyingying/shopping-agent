import express from 'express';
import { MongoClient } from 'mongodb';
import * as dotenv from 'dotenv';

dotenv.config();

const app = express();
const port = process.env.PORT || 3006;
const mongoUrl = process.env.MONGODB_URL || 'mongodb://mongo:mongo_dev_password@mongodb:27017/audit_logs?authSource=admin';

app.use(express.json());

// 健康檢查
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'healthy',
    service: 'audit-service',
    timestamp: new Date().toISOString()
  });
});

// 取得所有稽核日誌 (管理員用)
app.get('/api/audit/logs', async (req, res) => {
  let client;
  try {
    client = new MongoClient(mongoUrl);
    await client.connect();
    const db = client.db();
    const logs = await db.collection('logs').find().sort({ timestamp: -1 }).limit(100).toArray();
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch logs' });
  } finally {
    if (client) await client.close();
  }
});

// 寫入日誌 (內部使用)
app.post('/api/audit/logs', async (req, res) => {
  let client;
  try {
    const { action, userId, details } = req.body;
    client = new MongoClient(mongoUrl);
    await client.connect();
    const db = client.db();
    const result = await db.collection('logs').insertOne({
      action,
      userId,
      details,
      timestamp: new Date()
    });
    res.status(201).json(result);
  } catch (error) {
    res.status(500).json({ error: 'Failed to save log' });
  } finally {
    if (client) await client.close();
  }
});

app.listen(port, () => {
  console.log(`🚀 Audit service listening on port ${port}`);
});
