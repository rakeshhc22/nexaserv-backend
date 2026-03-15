/**
 * One-time migration: updates all existing businesses' email templates
 * to the new Nexaserv branded HTML templates.
 *
 * Run once with:  node backend/scripts/migrateEmailTemplates.js
 * Then delete this file — you won't need it again.
 */

require('dotenv').config({ path: require('path').join(__dirname, '../../.env') });
const mongoose = require('mongoose');
const AutomationSettings = require('../src/models/AutomationSettings');

// ── Same builder from AutomationSettings.js ──────────────────────────────────
const THEME = {
    green: { bg: 'rgba(16,185,129,0.06)', border: 'rgba(16,185,129,0.2)', iconBg: 'rgba(16,185,129,0.15)', iconBorder: 'rgba(16,185,129,0.4)', icon: '#10b981', iconChar: '&#10003;', title: '#10b981', subtitle: 'rgba(16,185,129,0.7)' },
    cyan: { bg: 'rgba(0,224,255,0.05)', border: 'rgba(0,224,255,0.15)', iconBg: 'rgba(0,224,255,0.12)', iconBorder: 'rgba(0,224,255,0.3)', icon: '#00e0ff', iconChar: '&#9734;', title: '#00c8e8', subtitle: 'rgba(0,200,230,0.65)' },
    amber: { bg: 'rgba(245,158,11,0.06)', border: 'rgba(245,158,11,0.2)', iconBg: 'rgba(245,158,11,0.15)', iconBorder: 'rgba(245,158,11,0.4)', icon: '#f59e0b', iconChar: '&#9888;', title: '#d97706', subtitle: 'rgba(217,119,6,0.65)' },
    red: { bg: 'rgba(239,68,68,0.06)', border: 'rgba(239,68,68,0.2)', iconBg: 'rgba(239,68,68,0.15)', iconBorder: 'rgba(239,68,68,0.4)', icon: '#ef4444', iconChar: '!', title: '#dc2626', subtitle: 'rgba(220,38,38,0.65)' },
};

const emailWrap = (theme, bannerTitle, bannerSubtitle, bodyHtml, footerNote) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f0f4f8;font-family:Arial,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0" style="background:#f0f4f8;padding:32px 16px;">
  <tr><td align="center">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:16px;overflow:hidden;">
    <tr><td style="background:linear-gradient(135deg,#050a14 0%,#0a1628 100%);padding:24px 36px;text-align:center;border-bottom:1px solid rgba(0,224,255,0.15);">
      <table cellpadding="0" cellspacing="0" style="margin:0 auto 6px;"><tr>
        <td style="width:32px;height:32px;border-radius:50%;background:#00e0ff;text-align:center;vertical-align:middle;font-weight:900;font-size:13px;color:#050a14;line-height:32px;">N</td>
        <td style="padding-left:9px;font-size:20px;font-weight:900;letter-spacing:-1px;color:#00e0ff;">NEXASERV</td>
      </tr></table>
      <p style="color:rgba(0,224,255,0.45);font-size:10px;letter-spacing:2px;margin:0;text-transform:uppercase;">AI-Powered Business Platform</p>
    </td></tr>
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
    <tr><td style="padding:28px 36px;background:#ffffff;">${bodyHtml}</td></tr>
    <tr><td style="background:#f8fafc;border-top:1px solid #e5e7eb;padding:18px 36px;text-align:center;">
      <p style="font-size:11px;color:#9ca3af;margin:0 0 4px;">${footerNote}</p>
      <p style="font-size:11px;color:#d1d5db;margin:0;">Powered by <strong style="color:#6b7280;">Nexaserv</strong></p>
    </td></tr>
  </table>
  </td></tr>
</table></body></html>`;

const greeting = (n) => `<p style="font-size:15px;color:#374151;margin:0 0 14px;">Hi <strong>${n}</strong>,</p>`;
const signoff = (b) => `<p style="font-size:14px;color:#6b7280;margin:20px 0 0;">Best regards,<br><strong style="color:#374151;">The ${b} Team</strong></p>`;

const detailsTable = (rows) => `
<table width="100%" cellpadding="0" cellspacing="0" style="border-radius:12px;overflow:hidden;border:1px solid #e5e7eb;margin:20px 0;">
  <tr><td style="background:linear-gradient(135deg,#050a14,#0a1628);padding:10px 18px;">
    <p style="font-size:10px;font-weight:700;letter-spacing:2px;color:rgba(0,224,255,0.55);margin:0;text-transform:uppercase;">Details</p>
  </td></tr>
  <tr><td style="padding:0 18px;background:#f8fafc;">
    <table width="100%" cellpadding="0" cellspacing="0">
      ${rows.map((r, i) => `<tr>
        <td style="padding:9px 0;font-size:12px;color:#9ca3af;font-weight:600;width:38%;${i < rows.length - 1 ? 'border-bottom:1px solid #f1f5f9;' : ''}">${r.label}</td>
        <td style="padding:9px 0;font-size:13px;color:#111827;font-weight:700;${i < rows.length - 1 ? 'border-bottom:1px solid #f1f5f9;' : ''}">${r.value}</td>
      </tr>`).join('')}
    </table>
  </td></tr>
</table>`;

const ctaButton = (label, url, color = '#00c8e8') =>
    `<table cellpadding="0" cellspacing="0" style="margin:20px 0;"><tr>
      <td style="background:${color};border-radius:10px;padding:12px 28px;text-align:center;">
        <a href="${url}" style="color:#ffffff;font-weight:700;font-size:14px;text-decoration:none;">${label}</a>
      </td></tr></table>`;

// ── New templates ─────────────────────────────────────────────────────────────
const NEW_TEMPLATES = {
    NEW_CONTACT: emailWrap(
        THEME.cyan,
        'Welcome to {{businessName}}!',
        "We're glad to have you with us",
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            Thank you for reaching out! Our team will get back to you shortly.
        </p>
        ${signoff('{{businessName}}')}`,
        'This is an automated message. Please do not reply directly.',
    ),

    BOOKING_CREATED: emailWrap(
        THEME.green,
        'Booking Confirmed!',
        'Your appointment has been successfully scheduled',
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">Your booking is confirmed:</p>
        ${detailsTable([
            { label: 'Service', value: '{{serviceType}}' },
            { label: 'Date', value: '{{date}}' },
            { label: 'Time', value: '{{timeSlot}}' },
            { label: 'Business', value: '{{businessName}}' },
        ])}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            We look forward to seeing you! Contact us if you need to reschedule.
        </p>
        ${signoff('{{businessName}}')}`,
        'This is an automated confirmation. Please do not reply directly.',
    ),

    BOOKING_REMINDER: emailWrap(
        THEME.amber,
        'Appointment Reminder',
        'You have an upcoming appointment tomorrow',
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">Reminder about your upcoming appointment:</p>
        ${detailsTable([
            { label: 'Service', value: '{{serviceType}}' },
            { label: 'Date', value: '{{date}}' },
            { label: 'Time', value: '{{timeSlot}}' },
            { label: 'Business', value: '{{businessName}}' },
        ])}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0;">
            Please arrive a few minutes early. Contact us if you need to reschedule.
        </p>
        ${signoff('{{businessName}}')}`,
        'This is an automated reminder. Please do not reply directly.',
    ),

    FORM_PENDING: emailWrap(
        THEME.cyan,
        'Action Required',
        'You have a pending form to complete',
        `${greeting('{{contactName}}')}
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">Please complete the following form:</p>
        ${detailsTable([{ label: 'Form', value: '{{formName}}' }])}
        ${ctaButton('Complete Form &rarr;', '{{formLink}}')}
        ${signoff('{{businessName}}')}`,
        'This is an automated reminder. Please do not reply directly.',
    ),

    INVENTORY_LOW: emailWrap(
        THEME.red,
        'Low Stock Alert',
        'An inventory item needs your attention',
        `<p style="font-size:15px;color:#374151;margin:0 0 14px;">Hi <strong>Team</strong>,</p>
        <p style="font-size:14px;color:#6b7280;line-height:1.7;margin:0 0 4px;">The following item is running low:</p>
        ${detailsTable([
            { label: 'Item', value: '{{itemName}}' },
            { label: 'Current Stock', value: '{{currentStock}}' },
            { label: 'Threshold', value: '{{threshold}}' },
        ])}
        <p style="font-size:14px;color:#ef4444;font-weight:600;margin:0;">Please restock soon to avoid disruptions.</p>`,
        'This is an automated stock alert. Please do not reply directly.',
    ),
};

// ── Migration ─────────────────────────────────────────────────────────────────
const migrate = async () => {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI);
    console.log('✅ Connected\n');

    const all = await AutomationSettings.find({});
    console.log(`📋 Found ${all.length} business automation record(s) to update\n`);

    let updated = 0;
    let skipped = 0;

    for (const record of all) {
        const updates = {};

        for (const [key, template] of Object.entries(NEW_TEMPLATES)) {
            const current = record.automations?.[key]?.emailTemplate || '';

            // Only update if it's still the old plain-text template (no DOCTYPE)
            if (!current.includes('<!DOCTYPE html>')) {
                updates[`automations.${key}.emailTemplate`] = template;
            }
        }

        if (Object.keys(updates).length > 0) {
            await AutomationSettings.findByIdAndUpdate(record._id, { $set: updates });
            console.log(`  ✅ Updated business: ${record.businessId}`);
            updated++;
        } else {
            console.log(`  ⏭  Skipped  business: ${record.businessId} (already up to date)`);
            skipped++;
        }
    }

    console.log(`\n────────────────────────────────`);
    console.log(`✅ Updated : ${updated} record(s)`);
    console.log(`⏭  Skipped : ${skipped} record(s)`);
    console.log(`────────────────────────────────`);
    console.log('\n🎉 Migration complete! You can now delete this script.\n');

    await mongoose.disconnect();
    process.exit(0);
};

migrate().catch(err => {
    console.error('❌ Migration failed:', err.message);
    process.exit(1);
});