import { Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import type { Heartbeat, Monitor } from '../../generated/client.js';
import { STATUS } from '../common/constants.js';

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter | null;

  constructor() {
    const host = process.env.SMTP_HOST?.trim();
    if (!host) {
      this.transporter = null;
      return;
    }

    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER?.trim();
    const pass = process.env.SMTP_PASS;

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === 'true',
      auth: user ? { user, pass } : undefined,
    });
  }

  isConfigured(): boolean {
    return this.transporter !== null && !!process.env.SMTP_FROM?.trim();
  }

  shouldNotifyDown(previousStatus: number | null | undefined, currentStatus: number) {
    return (
      currentStatus === STATUS.DOWN && previousStatus !== STATUS.DOWN
    );
  }

  async sendDownAlert(monitor: Monitor, heartbeat: Heartbeat): Promise<void> {
    const recipient = monitor.alertEmail?.trim();
    if (!recipient) return;

    if (!this.isConfigured()) {
      this.logger.warn(
        `SMTP chưa cấu hình — bỏ qua cảnh báo DOWN cho monitor #${monitor.id}`,
      );
      return;
    }

    const target = this.formatMonitorTarget(monitor);
    const time = heartbeat.time.toISOString();
    const message = heartbeat.msg?.trim() || 'Không có thông tin lỗi';

    const subject = `[Mini Monitor] ${monitor.name} — DOWN`;
    const text = [
      `Monitor: ${monitor.name}`,
      `Trạng thái: DOWN`,
      `Thời gian: ${time}`,
      `Mục tiêu: ${target}`,
      `Chi tiết: ${message}`,
    ].join('\n');

    const html = `
      <h2 style="color:#e74c3c;">Monitor DOWN</h2>
      <p><strong>Monitor:</strong> ${this.escapeHtml(monitor.name)}</p>
      <p><strong>Trạng thái:</strong> DOWN</p>
      <p><strong>Thời gian:</strong> ${this.escapeHtml(time)}</p>
      <p><strong>Mục tiêu:</strong> ${this.escapeHtml(target)}</p>
      <p><strong>Chi tiết:</strong> ${this.escapeHtml(message)}</p>
    `;

    await this.transporter!.sendMail({
      from: process.env.SMTP_FROM,
      to: recipient,
      subject,
      text,
      html,
    });

    this.logger.log(
      `Đã gửi cảnh báo DOWN cho monitor #${monitor.id} tới ${recipient}`,
    );
  }

  private formatMonitorTarget(monitor: Monitor): string {
    if (monitor.type === 'postgres') {
      return monitor.databaseConnectionString ?? 'postgres';
    }
    return monitor.url ?? monitor.name;
  }

  private escapeHtml(value: string): string {
    return value
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;');
  }
}
