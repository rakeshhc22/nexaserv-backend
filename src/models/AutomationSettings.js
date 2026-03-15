const mongoose = require('mongoose');

// ── Shared email wrapper ──────────────────────────────────────────────────────
const emailWrap = (headerColor, headerTitle, headerSubtitle, body, footerNote) => `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:32px 16px;">
  <tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">

      <!-- Nexaserv brand header -->
      <tr><td style="background:linear-gradient(135deg,#050a14 0%,#0a1628 100%);padding:24px 36px;text-align:center;border-bottom:1px solid rgba(0,224,255,0.15);">
        <table cellpadding="0" cellspacing="0" style="margin:0 auto 6px;">
          <tr>
            <td style="width:32px;height:32px;border-radius:50%;background:#00e0ff;text-align:center;vertical-align:middle;font-weight:900;font-size:13px;color:#050a14;">N</td>
            <td style="padding-left:9px;font-size:20px;font-weight:900;letter-spacing:-1px;color:#00e0ff;">NEXASERV</td>
          </tr>
        </table>
        <p style="color:rgba(0,224,255,0.45);font-size:10px;letter-spacing:2px;margin:0;text-transform:uppercase;">AI-Powered Business Platform</p>
      </td></tr>

      <!-- Coloured status banner -->
      <tr><td style="background:${headerColor.bg};border-bottom:1px solid ${headerColor.border};padding:18px 36px;">
        <table cellpadding="0" cellspacing="0" width="100%"><tr>
          <td style="width:44px;vertical-align:middle;">
            <div style="width:38px;height:38px;border-radius:50%;background:${headerColor.iconBg};border:1.5px solid ${headerColor.iconBorder};text-align:center;line-height:38px;font-size:18px;color:${headerColor.icon};">${headerColor.iconChar}</div>
          </td>
          <td style="padding-left:14px;vertical-align:middle;">
            <p style="font-weight:800;font-size:15px;color:${headerColor.title};margin:0 0 3px;">${headerTitle}</p>
            <p style="font-size:12px;color:${headerColor.subtitle};margin:0;">${headerSubtitle}</p>
          </td>
        </tr></table>
      </td></tr>

      <!-- Body -->
      <tr><td style="padding:28px 36px;background:#ffffff;">${body}</td></tr>

      <!-- Footer -->
      <tr><td style="background:#f8fafc;border-top:1px solid #e5e7eb;padding:18px 36px;text-align:center;">
        <p style="font-size:11px;color:#9ca3af;margin:0 0 4px;">${footerNote}</p>
        <p style="font-size:11px;color:#d1d5db;margin:0;">Powered by <strong style="color:#6b7280;">Nexaserv</strong> — AI-Powered Business Platform</p>
      </td></tr>

    </table>
  </td></tr>
</table>
</body></html>`;

// ── Colour themes ─────────────────────────────────────────────────────────────
const THEME = {
    green: {
        bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.2)',
        iconBg: 'rgba(16,185,129,0.15)', iconBorder: 'rgba(16,185,129,0.4)',
        icon: '#10b981', iconChar: '✓',
        title: '#10b981', subtitle: 'rgba(16,185,129,0.7)',
    },
    cyan: {
        bg: 'rgba(0,224,255,0.05)', border: 'rgba(0,224,255,0.15)',
        iconBg: 'rgba(0,224,255,0.12)', iconBorder: 'rgba(0,224,255,0.3)',
        icon: '#00e0ff', iconChar: '&#9719;',
        title: '#00c8e8', subtitle: 'rgba(0,200,230,0.65)',
    },
    amber: {
        bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.2)',
        iconBg: 'rgba(245,158,11,0.15)', iconBorder: 'rgba(245,158,11,0.4)',
        icon: '#f59e0b', iconChar: '&#9888;',
        title: '#d97706', subtitle: 'rgba(217,119,6,0.65)',
    },
    red: {
        bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.2)',
        iconBg: 'rgba(239,68,68,0.15)', iconBorder: 'rgba(239,68,68,0.4)',
        icon: '#ef4444', iconChar: '!',
        title: '#dc2626', subtitle: 'rgba(220,38,38,0.65)',
    },
};

// ── Reusable HTML snippets ────────────────────────────────────────────────────
const greeting = (name) =>
    `<p style="font-size:15px;color:#374151;margin:0 0 14px;">Hi <strong>${name}</strong>,</p>`;

const signoff = (biz) =>
    `<p style="font-size:14px;color:#6b7280;margin:16px 0 0;">Best regards,<br><strong style="color:#374151;">${biz}</strong></p>`;

const detailsTable = (rows) => `
<table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;margin:20px 0;">
  <tr><td style="background:linear-gradient(135deg,#050a14,#0a1628);padding:10px 18px;">
    <p style="font-size:10px;font-weight:700;letter-spacing:2px;color:rgba(0,224,255,0.55);margin:0;text-transform:uppercase;">Details</p>
  </td></tr>
  <tr><td style="padding:0 18px;background:#f8fafc;">
    <table width="100%" cellpadding="0" cellspacing="0">
      ${rows.map((r, i) => `
      <tr style="${i < rows.length - 1 ? 'border-bottom:1px solid #f1f5f9;' : ''}">
        <td style="padding:9px 0;font-size:12px;color:#9ca3af;font-weight:600;width:38%;">${r.label}</td>
        <td style="padding:9px 0;font-size:13px;color:#111827;font-weight:700;">${r.value}</td>
      </tr>`).join('')}
    </table>
  </td></tr>
</table>`;

const ctaButton = (label, url, color = '#00c8e8') =>
    `<table cellpadding="0" cellspacing="0" style="margin:20px 0;">
      <tr><td style="background:${color};border-radius:10px;padding:12px 28px;text-align:center;">
        <a href="${url}" style="color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">${label}</a>
      </td></tr>
    </table>`;

// ── Templates ─────────────────────────────────────────────────────────────────
const TEMPLATES = {

    // 1 — Welcome
    NEW_CONTACT: emailWrap(
        THEME.cyan,
        'Welcome to {{businessName}}!',
        'We\'re glad to have you with us',
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            Thank you for reaching out to us! We're excited to connect with you.
            Our team will review your message and get back to you shortly.
        </p>
        ${signoff('{{businessName}}')}`,
        'This is an automated welcome message. Please do not reply directly to this email.',
    ),

    // 2 — Booking confirmed
    BOOKING_CREATED: emailWrap(
        THEME.green,
        'Booking Confirmed!',
        'Your appointment has been successfully scheduled',
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            Your booking has been confirmed. Here are your appointment details:
        </p>
        ${detailsTable([
            { label: 'Service', value: '{{serviceType}}' },
            { label: 'Date', value: '{{date}}' },
            { label: 'Time', value: '{{timeSlot}}' },
            { label: 'Business', value: '{{businessName}}' },
        ])}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            We look forward to seeing you! If you need to reschedule or cancel, please contact us in advance.
        </p>
        ${signoff('{{businessName}}')}`,
        'This is an automated confirmation. Please do not reply directly to this email.',
    ),

    // 3 — Booking reminder
    BOOKING_REMINDER: emailWrap(
        THEME.amber,
        'Appointment Reminder',
        'You have an upcoming appointment tomorrow',
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            This is a friendly reminder about your upcoming appointment:
        </p>
        ${detailsTable([
            { label: 'Service', value: '{{serviceType}}' },
            { label: 'Date', value: '{{date}}' },
            { label: 'Time', value: '{{timeSlot}}' },
            { label: 'Business', value: '{{businessName}}' },
        ])}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            See you soon! Please arrive a few minutes early.
        </p>
        ${signoff('{{businessName}}')}`,
        'This is an automated reminder. Please do not reply directly to this email.',
    ),

    // 4 — Form pending
    FORM_PENDING: emailWrap(
        THEME.cyan,
        'Action Required',
        'You have a pending form to complete',
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            We noticed you haven't completed the following form:
        </p>
        ${detailsTable([
            { label: 'Form', value: '{{formName}}' },
        ])}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            Please take a moment to fill it out at your earliest convenience.
        </p>
        ${ctaButton('Complete Form →', '{{formLink}}')}
        ${signoff('{{businessName}}')}`,
        'This is an automated reminder. Please do not reply directly to this email.',
    ),

    // 5 — Inventory low
    INVENTORY_LOW: emailWrap(
        THEME.red,
        'Low Stock Alert',
        'An item in your inventory needs attention',
        `<p style="font-size:15px;color:#374151;margin:0 0 14px;">Hi <strong>Team</strong>,</p>
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            The following inventory item has fallen below the minimum threshold:
        </p>
        ${detailsTable([
            { label: 'Item', value: '{{itemName}}' },
            { label: 'Current Stock', value: '{{currentStock}}' },
            { label: 'Threshold', value: '{{threshold}}' },
        ])}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            Please restock this item as soon as possible to avoid service disruptions.
        </p>
        ${signoff('{{businessName}}')}`,
        'This is an automated stock alert. Please do not reply directly to this email.',
    ),
};

// ── Schema ────────────────────────────────────────────────────────────────────
const automationSettingsSchema = new mongoose.Schema(
    {
        businessId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Business',
            required: true,
            unique: true,
        },
        automations: {
            NEW_CONTACT: {
                enabled: { type: Boolean, default: true },
                name: { type: String, default: 'Welcome Email' },
                description: { type: String, default: 'Send welcome email when a new contact is created' },
                emailSubject: { type: String, default: 'Welcome to {{businessName}}!' },
                emailTemplate: { type: String, default: TEMPLATES.NEW_CONTACT },
            },
            BOOKING_CREATED: {
                enabled: { type: Boolean, default: true },
                name: { type: String, default: 'Booking Confirmation' },
                description: { type: String, default: 'Send confirmation email when a booking is created' },
                emailSubject: { type: String, default: 'Booking Confirmed - {{serviceType}}' },
                emailTemplate: { type: String, default: TEMPLATES.BOOKING_CREATED },
            },
            BOOKING_REMINDER: {
                enabled: { type: Boolean, default: true },
                name: { type: String, default: 'Booking Reminder' },
                description: { type: String, default: 'Send reminder email 24 hours before appointment' },
                emailSubject: { type: String, default: 'Reminder: Your appointment tomorrow' },
                emailTemplate: { type: String, default: TEMPLATES.BOOKING_REMINDER },
            },
            FORM_PENDING: {
                enabled: { type: Boolean, default: true },
                name: { type: String, default: 'Form Reminder' },
                description: { type: String, default: 'Send reminder for pending form submissions' },
                emailSubject: { type: String, default: 'Complete your form - {{formName}}' },
                emailTemplate: { type: String, default: TEMPLATES.FORM_PENDING },
            },
            INVENTORY_LOW: {
                enabled: { type: Boolean, default: true },
                name: { type: String, default: 'Low Stock Alert' },
                description: { type: String, default: 'Notify when inventory falls below threshold' },
                emailSubject: { type: String, default: 'Low Stock Alert - {{itemName}}' },
                emailTemplate: { type: String, default: TEMPLATES.INVENTORY_LOW },
            },
        },
    },
    { timestamps: true }
);

automationSettingsSchema.index({ businessId: 1 });

module.exports = mongoose.model('AutomationSettings', automationSettingsSchema);