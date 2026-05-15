import express from 'express';
import type { Express, Request, Response } from 'express';
import { NotificationService } from './services/notification.service.js';

const app: Express = express();
app.use(express.json());

const notificationService = new NotificationService();

// 健康檢查
app.get('/health', (_req, res) => res.status(200).json({ status: 'healthy', service: 'notification-service' }));

// 發送訂單通知 API (之後可改為監聽 RabbitMQ)
app.post('/api/notifications/order-success', async (req: Request, res: Response) => {
  try {
    const { email, orderNumber } = req.body;
    await notificationService.sendOrderConfirmation(email, orderNumber);
    res.status(200).json({ message: 'Notification sent' });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

const PORT = process.env.PORT || 3005;

app.listen(PORT, () => {
  console.log(`🚀 Notification Service listening on port ${PORT}`);
});
