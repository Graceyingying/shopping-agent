/**
 * Email Service
 *
 * Sends transactional emails via SMTP (Nodemailer).
 * Configure via environment variables — works with Mailtrap, Gmail,
 * SendGrid SMTP, AWS SES SMTP, or any standard SMTP server.
 *
 * Required env vars:
 *   SMTP_HOST     - SMTP server hostname  (default: smtp.mailtrap.io)
 *   SMTP_PORT     - SMTP port             (default: 587)
 *   SMTP_SECURE   - Use TLS               (default: false)
 *   SMTP_USER     - SMTP username
 *   SMTP_PASS     - SMTP password
 *   EMAIL_FROM    - Sender address        (default: noreply@shopping-platform.com)
 *   EMAIL_FROM_NAME - Sender display name (default: Shopping Platform)
 *   APP_BASE_URL  - Base URL for links    (default: http://localhost:3000)
 *
 * Requirement 1.3: Send verification email
 * Requirement 16.4: Send password reset email
 */

import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

// ─── Configuration ────────────────────────────────────────────────────────────

function getSmtpConfig() {
  return {
    host: process.env.SMTP_HOST || 'smtp.mailtrap.io',
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth:
      process.env.SMTP_USER && process.env.SMTP_PASS
        ? {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          }
        : undefined,
  };
}

const FROM_ADDRESS = process.env.EMAIL_FROM || 'noreply@shopping-platform.com';
const FROM_NAME = process.env.EMAIL_FROM_NAME || 'Shopping Platform';
const APP_BASE_URL = process.env.APP_BASE_URL || 'http://localhost:3000';

// ─── Singleton transporter ────────────────────────────────────────────────────

let _transporter: Transporter | null = null;

function getTransporter(): Transporter {
  if (!_transporter) {
    _transporter = nodemailer.createTransport(getSmtpConfig());
  }
  return _transporter;
}

/** Reset the transporter (useful in tests) */
export function resetTransporter(): void {
  _transporter = null;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Send email verification link to a newly registered user.
 *
 * Requirement 1.3: Send verification email after registration.
 *
 * @param to        - Recipient email address
 * @param name      - Recipient display name
 * @param token     - Verification token (plain text, not hashed)
 */
export async function sendVerificationEmail(
  to: string,
  name: string,
  token: string
): Promise<void> {
  const verifyUrl = `${APP_BASE_URL}/verify-email?token=${encodeURIComponent(token)}`;
  
  console.log(`\n[EMAIL_STUB] Verification Email for ${to}:`);
  console.log(`URL: ${verifyUrl}\n`);

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('[EMAIL_STUB] SMTP credentials missing, skipping real email send.');
    return;
  }

  await getTransporter().sendMail({
    from: `"${FROM_NAME}" <${FROM_ADDRESS}>`,
    to,
    subject: '請驗證您的電子郵件地址 | Verify your email address',
    text: [
      `您好 ${name}，`,
      '',
      '感謝您註冊安全代購平台。請點擊以下連結驗證您的電子郵件地址（連結 24 小時內有效）：',
      '',
      verifyUrl,
      '',
      '如果您沒有建立帳戶，請忽略此郵件。',
      '',
      '安全代購平台 團隊',
    ].join('\n'),
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h2>驗證您的電子郵件地址</h2>
        <p>您好 <strong>${escapeHtml(name)}</strong>，</p>
        <p>感謝您註冊安全代購平台。請點擊下方按鈕驗證您的電子郵件地址。</p>
        <p style="color:#666;font-size:0.9em">此連結將在 <strong>24 小時</strong>後失效。</p>
        <p style="text-align:center;margin:32px 0">
          <a href="${verifyUrl}"
             style="background:#1976d2;color:#fff;padding:12px 28px;border-radius:4px;text-decoration:none;font-size:1em">
            驗證電子郵件
          </a>
        </p>
        <p style="color:#999;font-size:0.85em">
          如果按鈕無法點擊，請複製以下連結到瀏覽器：<br>
          <a href="${verifyUrl}">${verifyUrl}</a>
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
        <p style="color:#999;font-size:0.8em">如果您沒有建立帳戶，請忽略此郵件。</p>
      </div>
    `,
  });
}

/**
 * Send password reset link.
 *
 * Requirement 16.4: Send password reset email with 1-hour expiry token.
 *
 * @param to        - Recipient email address
 * @param name      - Recipient display name
 * @param token     - Plain-text reset token (NOT the hashed version stored in DB)
 */
export async function sendPasswordResetEmail(
  to: string,
  name: string,
  token: string
): Promise<void> {
  const resetUrl = `${APP_BASE_URL}/reset-password?token=${encodeURIComponent(token)}`;

  console.log(`\n[EMAIL_STUB] Password Reset Email for ${to}:`);
  console.log(`URL: ${resetUrl}\n`);

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log('[EMAIL_STUB] SMTP credentials missing, skipping real email send.');
    return;
  }

  await getTransporter().sendMail({
    from: `"${FROM_NAME}" <${FROM_ADDRESS}>`,
    to,
    subject: '重設您的密碼 | Reset your password',
    text: [
      `您好 ${name}，`,
      '',
      '我們收到了重設您帳戶密碼的請求。請點擊以下連結重設密碼（連結 1 小時內有效）：',
      '',
      resetUrl,
      '',
      '如果您沒有請求重設密碼，請忽略此郵件，您的密碼不會被更改。',
      '',
      '安全代購平台 團隊',
    ].join('\n'),
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h2>重設您的密碼</h2>
        <p>您好 <strong>${escapeHtml(name)}</strong>，</p>
        <p>我們收到了重設您帳戶密碼的請求。請點擊下方按鈕重設密碼。</p>
        <p style="color:#d32f2f;font-size:0.9em">⚠️ 此連結將在 <strong>1 小時</strong>後失效。</p>
        <p style="text-align:center;margin:32px 0">
          <a href="${resetUrl}"
             style="background:#d32f2f;color:#fff;padding:12px 28px;border-radius:4px;text-decoration:none;font-size:1em">
            重設密碼
          </a>
        </p>
        <p style="color:#999;font-size:0.85em">
          如果按鈕無法點擊，請複製以下連結到瀏覽器：<br>
          <a href="${resetUrl}">${resetUrl}</a>
        </p>
        <hr style="border:none;border-top:1px solid #eee;margin:24px 0">
        <p style="color:#999;font-size:0.8em">
          如果您沒有請求重設密碼，請忽略此郵件，您的密碼不會被更改。
        </p>
      </div>
    `,
  });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
