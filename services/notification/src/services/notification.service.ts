import nodemailer from 'nodemailer';

export class NotificationService {
  private transporter: nodemailer.Transporter;

  constructor() {
    // 這裡使用開發用的虛擬 SMTP (例如 Mailtrap) 或真實服務
    this.transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.ethereal.email',
      port: Number(process.env.SMTP_PORT) || 587,
      auth: {
        user: process.env.SMTP_USER || 'mock_user',
        pass: process.env.SMTP_PASS || 'mock_pass',
      },
    });
  }

  async sendEmail(to: string, subject: string, html: string) {
    try {
      const info = await this.transporter.sendMail({
        from: '"HUANG WORLDWIDE" <noreply@huang.com>',
        to,
        subject,
        html,
      });
      console.log('✅ Email sent: %s', info.messageId);
      return info;
    } catch (error) {
      console.error('❌ Failed to send email:', error);
      throw error;
    }
  }

  // 訂單成功通知模板
  async sendOrderConfirmation(email: string, orderNumber: string) {
    const subject = `訂單確認 - ${orderNumber}`;
    const html = `
      <div style="font-family: sans-serif; padding: 20px; border: 1px solid #eee;">
        <h2 style="color: #000;">感謝您的訂購！</h2>
        <p>您的訂單 <strong>${orderNumber}</strong> 已成功成立。</p>
        <p>我們將在確認款項後立即為您處理代購行程。</p>
        <br/>
        <p>© 2024 HUANG WORLDWIDE</p>
      </div>
    `;
    return this.sendEmail(email, subject, html);
  }
}
