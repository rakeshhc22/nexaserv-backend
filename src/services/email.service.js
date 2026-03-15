const nodemailer = require('nodemailer');
const sgMail = require('@sendgrid/mail');
const { google } = require('googleapis');
const Business = require('../models/Business');
const AutomationLog = require('../models/AutomationLog');

if (process.env.SENDGRID_API_KEY) {
    sgMail.setApiKey(process.env.SENDGRID_API_KEY);
}

// ── Shared HTML builder ───────────────────────────────────────────────────────
const THEME = {
    green: { bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.2)', iconBg: 'rgba(16,185,129,0.15)', iconBorder: 'rgba(16,185,129,0.4)', icon: '#10b981', iconChar: '&#10003;', title: '#10b981', subtitle: 'rgba(16,185,129,0.7)' },
    cyan: { bg: 'rgba(0,224,255,0.05)', border: 'rgba(0,224,255,0.15)', iconBg: 'rgba(0,224,255,0.12)', iconBorder: 'rgba(0,224,255,0.3)', icon: '#00e0ff', iconChar: '&#9734;', title: '#00c8e8', subtitle: 'rgba(0,200,230,0.65)' },
    amber: { bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.2)', iconBg: 'rgba(245,158,11,0.15)', iconBorder: 'rgba(245,158,11,0.4)', icon: '#f59e0b', iconChar: '&#9888;', title: '#d97706', subtitle: 'rgba(217,119,6,0.65)' },
    red: { bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.2)', iconBg: 'rgba(239,68,68,0.15)', iconBorder: 'rgba(239,68,68,0.4)', icon: '#ef4444', iconChar: '!', title: '#dc2626', subtitle: 'rgba(220,38,38,0.65)' },
    purple: { bg: 'rgba(100,80,255,0.06)', border: 'rgba(100,80,255,0.2)', iconBg: 'rgba(100,80,255,0.15)', iconBorder: 'rgba(100,80,255,0.4)', icon: '#6450ff', iconChar: '&#9733;', title: '#5540ee', subtitle: 'rgba(85,64,238,0.65)' },
    blue: { bg: 'rgba(59,130,246,0.06)', border: 'rgba(59,130,246,0.2)', iconBg: 'rgba(59,130,246,0.15)', iconBorder: 'rgba(59,130,246,0.4)', icon: '#3b82f6', iconChar: '&#128274;', title: '#2563eb', subtitle: 'rgba(37,99,235,0.65)' },
};

const emailWrap = (theme, bannerTitle, bannerSubtitle, bodyHtml, footerNote) => `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:32px 16px;">
  <tr><td align="center">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">

    <!-- Brand header -->
    <tr><td style="background:linear-gradient(135deg,#050a14 0%,#0a1628 100%);padding:24px 36px;text-align:center;border-bottom:1px solid rgba(0,224,255,0.15);">
      <table cellpadding="0" cellspacing="0" style="margin:0 auto 6px;">
        <tr>
          <td style="width:32px;height:32px;border-radius:50%;background:#00e0ff;text-align:center;vertical-align:middle;font-weight:900;font-size:13px;color:#050a14;line-height:32px;">N</td>
          <td style="padding-left:9px;font-size:20px;font-weight:900;letter-spacing:-1px;color:#00e0ff;">NEXASERV</td>
        </tr>
      </table>
      <p style="color:rgba(0,224,255,0.45);font-size:10px;letter-spacing:2px;margin:0;text-transform:uppercase;">AI-Powered Business Platform</p>
    </td></tr>

    <!-- Coloured banner -->
    <tr><td style="background:${theme.bg};border-bottom:1px solid ${theme.border};padding:18px 36px;">
      <table cellpadding="0" cellspacing="0" width="100%"><tr>
        <td style="width:44px;vertical-align:middle;">
          <div style="width:38px;height:38px;border-radius:50%;background:${theme.iconBg};border:1.5px solid ${theme.iconBorder};text-align:center;line-height:38px;font-size:18px;color:${theme.icon};">${theme.iconChar}</div>
        </td>
        <td style="padding-left:14px;vertical-align:middle;">
          <p style="font-weight:800;font-size:15px;color:${theme.title};margin:0 0 3px;">${bannerTitle}</p>
          <p style="font-size:12px;color:${theme.subtitle};margin:0;">${bannerSubtitle}</p>
        </td>
      </tr></table>
    </td></tr>

    <!-- Body -->
    <tr><td style="padding:28px 36px;background:#ffffff;">${bodyHtml}</td></tr>

    <!-- Footer -->
    <tr><td style="background:#f8fafc;border-top:1px solid #e5e7eb;padding:18px 36px;text-align:center;">
      <p style="font-size:11px;color:#9ca3af;margin:0 0 4px;">${footerNote}</p>
      <p style="font-size:11px;color:#d1d5db;margin:0;">Powered by <strong style="color:#6b7280;">Nexaserv</strong> &mdash; AI-Powered Business Platform</p>
    </td></tr>

  </table>
  </td></tr>
</table>
</body></html>`;

// Reusable snippets
const greeting = (name) =>
    `<p style="font-size:15px;color:#374151;margin:0 0 14px;">Hi <strong>${name}</strong>,</p>`;

const signoff = (biz) =>
    `<p style="font-size:14px;color:#6b7280;margin:20px 0 0;">Best regards,<br><strong style="color:#374151;">The ${biz} Team</strong></p>`;

const detailsTable = (rows) => `
<table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;margin:20px 0;">
  <tr><td style="background:linear-gradient(135deg,#050a14,#0a1628);padding:10px 18px;">
    <p style="font-size:10px;font-weight:700;letter-spacing:2px;color:rgba(0,224,255,0.55);margin:0;text-transform:uppercase;">Details</p>
  </td></tr>
  <tr><td style="padding:0 18px;background:#f8fafc;">
    <table width="100%" cellpadding="0" cellspacing="0">
      ${rows.map((r, i) => `
      <tr>
        <td style="padding:9px 0;font-size:12px;color:#9ca3af;font-weight:600;width:38%;${i < rows.length - 1 ? 'border-bottom:1px solid #f1f5f9;' : ''}">${r.label}</td>
        <td style="padding:9px 0;font-size:13px;color:#111827;font-weight:700;${i < rows.length - 1 ? 'border-bottom:1px solid #f1f5f9;' : ''}">${r.value}</td>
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

const infoBox = (text, color = '#f59e0b', bg = 'rgba(245,158,11,0.08)', border = 'rgba(245,158,11,0.25)') =>
    `<table width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0;">
      <tr>
        <td style="width:4px;background:${color};border-radius:4px 0 0 4px;">&nbsp;</td>
        <td style="background:${bg};border:1px solid ${border};border-left:none;border-radius:0 8px 8px 0;padding:12px 16px;">
          <p style="font-size:13px;color:${color};font-weight:600;margin:0;">${text}</p>
        </td>
      </tr>
    </table>`;

// ── Gmail API sender ──────────────────────────────────────────────────────────
const sendViaGmailAPI = async (businessId, to, subject, html) => {
    try {
        const business = await Business.findById(businessId);
        if (!business?.integrations?.gmail?.accessToken) {
            throw new Error('Gmail not connected for this business');
        }

        const oauth2Client = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.GOOGLE_REDIRECT_URI
        );
        oauth2Client.setCredentials({
            access_token: business.integrations.gmail.accessToken,
            refresh_token: business.integrations.gmail.refreshToken,
        });

        const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
        const message = [`To: ${to}`, `Subject: ${subject}`, 'MIME-Version: 1.0', 'Content-Type: text/html; charset=utf-8', '', html].join('\n');
        const encodedMessage = Buffer.from(message).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

        const response = await gmail.users.messages.send({ userId: 'me', requestBody: { raw: encodedMessage } });
        return { success: true, messageId: response.data.id };
    } catch (error) {
        console.error('Gmail API send failed:', error.message);
        throw error;
    }
};

// ── SMTP transporter ──────────────────────────────────────────────────────────
const createTransporter = () => nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: process.env.SMTP_PORT || 587,
    secure: false,
    auth: {
        user: process.env.SMTP_USER || process.env.SMTP_FROM_EMAIL,
        pass: process.env.SMTP_PASS || process.env.SMTP_PASSWORD,
    },
    family: 4,
    connectionTimeout: 10000,
    socketTimeout: 10000,
    tls: { rejectUnauthorized: false },
});

// ── Template variable replacement ────────────────────────────────────────────
const replaceTemplateVariables = (template, variables) => {
    let result = template;
    for (const [key, value] of Object.entries(variables)) {
        result = result.replace(new RegExp(`{{${key}}}`, 'g'), value || '');
    }
    return result;
};

// ── Core send function ────────────────────────────────────────────────────────
const sendEmail = async ({ to, subject, html, businessId, trigger, contactId, attachments }) => {
    try {
        let messageId = null;

        if (process.env.SENDGRID_API_KEY) {
            const msg = {
                to,
                from: { email: process.env.SMTP_FROM_EMAIL, name: process.env.SMTP_FROM_NAME || 'Nexaserv' },
                subject,
                html,
            };
            if (attachments?.length) {
                msg.attachments = attachments.map(a => ({
                    content: a.content.toString('base64'),
                    filename: a.filename,
                    type: a.contentType,
                    disposition: 'attachment',
                }));
            }
            const response = await sgMail.send(msg);
            messageId = response[0]?.headers?.['x-message-id'] || 'sendgrid-api';
            console.log('✅ Email sent via SendGrid to:', to);
        } else {
            const transporter = createTransporter();
            const mailOptions = {
                from: `${process.env.SMTP_FROM_NAME || 'Nexaserv'} <${process.env.SMTP_FROM_EMAIL}>`,
                to, subject, html,
            };
            if (attachments?.length) mailOptions.attachments = attachments;
            const info = await transporter.sendMail(mailOptions);
            messageId = info.messageId;
            console.log('✅ Email sent via SMTP to:', to);
        }

        if (trigger && businessId) {
            try {
                await AutomationLog.create({
                    trigger, businessId, contactId,
                    firedAt: new Date(), type: 'email', success: true,
                    metadata: { messageId, to, subject },
                });
            } catch (e) { console.warn('⚠️ Failed to log automation:', e.message); }
        }

        return { success: true, messageId };
    } catch (error) {
        console.error('❌ Email send failed:', error.message);
        if (trigger && businessId) {
            try {
                await AutomationLog.create({
                    trigger, businessId, contactId,
                    firedAt: new Date(), type: 'email', success: false, error: error.message,
                });
            } catch (e) { console.warn('⚠️ Failed to log automation error:', e.message); }
        }
        return { success: false, error: error.message };
    }
};

// ── Email templates ───────────────────────────────────────────────────────────

const welcomeEmail = (contactName, businessName) => ({
    subject: `Welcome to ${businessName}!`,
    html: emailWrap(
        THEME.cyan,
        `Welcome to ${businessName}!`,
        "We're glad to have you with us",
        `${greeting(contactName)}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 12px;">
            Thank you for reaching out to us! We're excited to connect with you.
        </p>
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            Our team will review your message and get back to you shortly. In the meantime, feel free to explore our services or book an appointment.
        </p>
        ${signoff(businessName)}`,
        `This is an automated welcome message from ${businessName}. Please do not reply directly.`,
    ),
});

const bookingConfirmation = (booking, contact, business) => {
    const date = new Date(booking.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const rows = [
        { label: 'Service', value: booking.serviceType },
        { label: 'Date', value: date },
        { label: 'Time', value: booking.timeSlot },
        { label: 'Duration', value: `${booking.duration} minutes` },
    ];
    if (booking.location) rows.push({ label: 'Location', value: booking.location });

    return {
        subject: `Booking Confirmed - ${booking.serviceType}`,
        html: emailWrap(
            THEME.green,
            'Booking Confirmed!',
            'Your appointment has been successfully scheduled',
            `${greeting(contact.name)}
            <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
                Your booking has been confirmed. Here are your appointment details:
            </p>
            ${detailsTable(rows)}
            <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 10px;">
                We'll send you a reminder 24 hours before your appointment. If you need to reschedule or have any questions, please don't hesitate to reach out.
            </p>
            ${signoff(business.name)}`,
            `This is an automated confirmation from ${business.name}. Please do not reply directly.`,
        ),
    };
};

const bookingReminder = (booking, contact, business) => {
    const date = new Date(booking.date).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    const rows = [
        { label: 'Service', value: booking.serviceType },
        { label: 'Date', value: `Tomorrow, ${date}` },
        { label: 'Time', value: booking.timeSlot },
    ];
    if (booking.location) rows.push({ label: 'Location', value: booking.location });

    return {
        subject: `Reminder: Your appointment tomorrow at ${booking.timeSlot}`,
        html: emailWrap(
            THEME.amber,
            'Appointment Reminder',
            'You have an upcoming appointment tomorrow',
            `${greeting(contact.name)}
            <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
                This is a friendly reminder about your upcoming appointment:
            </p>
            ${detailsTable(rows)}
            ${infoBox('Please arrive a few minutes early. Contact us as soon as possible if you need to reschedule.')}
            ${signoff(business.name)}`,
            `This is an automated reminder from ${business.name}. Please do not reply directly.`,
        ),
    };
};

const formReminder = (form, contact, business, formLink) => ({
    subject: `Reminder: Please complete your ${form.title}`,
    html: emailWrap(
        THEME.cyan,
        'Action Required',
        'You have a pending form to complete',
        `${greeting(contact.name)}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            We noticed you haven't completed the following form yet:
        </p>
        ${detailsTable([{ label: 'Form', value: form.title }])}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            It will only take a few minutes to complete and helps us serve you better.
        </p>
        ${ctaButton('Complete Form &rarr;', formLink)}
        ${signoff(business.name)}`,
        `This is an automated reminder from ${business.name}. Please do not reply directly.`,
    ),
});

const inventoryAlert = (item, business) => ({
    subject: `Low Stock Alert - ${item.name}`,
    html: emailWrap(
        THEME.red,
        'Low Stock Alert',
        'An inventory item needs your attention',
        `<p style="font-size:15px;color:#374151;margin:0 0 14px;">Hi <strong>Team</strong>,</p>
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">
            The following inventory item has fallen below the minimum threshold:
        </p>
        ${detailsTable([
            { label: 'Item', value: item.name },
            { label: 'Current Stock', value: `${item.quantity} ${item.unit}` },
            { label: 'Threshold', value: `${item.threshold} ${item.unit}` },
        ])}
        ${infoBox('Please restock this item soon to avoid service disruptions.', '#ef4444', 'rgba(239,68,68,0.06)', 'rgba(239,68,68,0.2)')}
        ${item.vendorEmail ? `<p style="font-size:14px;color:#6b7280;margin:0 0 10px;">Vendor contact: <a href="mailto:${item.vendorEmail}" style="color:#3b82f6;">${item.vendorEmail}</a></p>` : ''}
        <p style="font-size:14px;color:#6b7280;margin:0;">Best regards,<br><strong style="color:#374151;">Nexaserv Inventory System</strong></p>`,
        `This is an automated stock alert from ${business.name}. Please do not reply directly.`,
    ),
});

const staffInvite = (inviterName, businessName, inviteUrl) => ({
    subject: `You've been invited to join ${businessName} on Nexaserv`,
    html: emailWrap(
        THEME.purple,
        'Team Invitation',
        `${inviterName} has invited you to join their team`,
        `<p style="font-size:15px;color:#374151;margin:0 0 14px;">Hello!</p>
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 12px;">
            <strong>${inviterName}</strong> has invited you to join <strong>${businessName}</strong> on Nexaserv — the AI-powered platform for managing leads, bookings, messaging, forms, and inventory all in one place.
        </p>
        ${ctaButton('Accept Invitation &rarr;', inviteUrl, '#6450ff')}
        ${infoBox('This invitation link will expire in 48 hours.', '#6450ff', 'rgba(100,80,255,0.06)', 'rgba(100,80,255,0.2)')}
        <p style="font-size:13px;color:#9ca3af;margin:0;">If you have questions, contact ${inviterName} directly.</p>`,
        `This invitation was sent by ${businessName} via Nexaserv. Please do not reply directly.`,
    ),
});

const passwordResetEmail = (name, resetUrl) => ({
    subject: 'Password Reset Request — Nexaserv',
    html: emailWrap(
        THEME.blue,
        'Password Reset Request',
        'We received a request to reset your password',
        `${greeting(name)}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 16px;">
            You requested to reset your password. Click the button below to create a new one:
        </p>
        ${ctaButton('Reset Password &rarr;', resetUrl, '#2563eb')}
        <p style="font-size:13px;color:#6b7280;margin:0 0 8px;">Or copy and paste this link into your browser:</p>
        <p style="font-size:12px;color:#3b82f6;word-break:break-all;margin:0 0 16px;">${resetUrl}</p>
        ${infoBox('This link will expire in 1 hour. If you did not request a password reset, please ignore this email — your account remains secure.', '#3b82f6', 'rgba(59,130,246,0.06)', 'rgba(59,130,246,0.2)')}
        <p style="font-size:14px;color:#6b7280;margin:0;">Best regards,<br><strong style="color:#374151;">The Nexaserv Team</strong></p>`,
        'This is an automated security email from Nexaserv. Please do not reply directly.',
    ),
});

// ── Exports ───────────────────────────────────────────────────────────────────
module.exports = {
    sendEmail,
    sendViaGmailAPI,
    welcomeEmail,
    bookingConfirmation,
    bookingReminder,
    formReminder,
    inventoryAlert,
    staffInvite,
    passwordResetEmail,
    replaceTemplateVariables,
};