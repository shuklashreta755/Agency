const nodemailer = require('nodemailer');
const { invitePageUrl } = require('./password');

function smtpConfig(broker) {
  const host = (broker?.smtpHost || process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(broker?.smtpPort || process.env.SMTP_PORT || 587);
  const user = (broker?.smtpUser || process.env.SMTP_USER || '').trim();
  const pass = (broker?.smtpPass || process.env.SMTP_PASS || '').trim();
  const from = (broker?.smtpFrom || process.env.MAIL_FROM || user || '').trim();
  return { host, port, user, pass, from, secure: port === 465 };
}

function isSmtpReady(broker) {
  const { user, pass } = smtpConfig(broker);
  return Boolean(user && pass);
}

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inviteContent({ broker, agentName, inviteToken }) {
  const brokerName = broker?.name || 'Your broker';
  const pageUrl = invitePageUrl();
  const subject = `${brokerName} invited you to PropelCRM`;
  const text = [
    `Hi ${agentName || ''},`,
    '',
    `${brokerName} added you as an agent on PropelCRM.`,
    'Do not use a shared URL. Enter this invitation token with the same email your broker added:',
    '',
    inviteToken,
    '',
    `Open PropelCRM → Accept invitation (${pageUrl}), paste the token, confirm your email, and set a password.`,
    '',
    'This token expires in 7 days. If you did not expect this, you can ignore it.',
  ].join('\n');
  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;color:#0f172a;line-height:1.5">
      <p style="font-size:18px;font-weight:700;margin:0 0 12px">You're invited to PropelCRM</p>
      <p style="margin:0 0 12px">Hi ${escapeHtml(agentName)}, ${escapeHtml(brokerName)} added you as an agent.</p>
      <p style="margin:0 0 14px">Enter this invitation token with the same email your broker added. A shared link is not enough — token and email must both match.</p>
      <p style="margin:0 0 18px;padding:14px 16px;background:#f4f6fb;border:1px solid #dbe3f0;border-radius:10px;font-family:ui-monospace,Menlo,monospace;font-size:13px;word-break:break-all;letter-spacing:0.02em">${escapeHtml(inviteToken)}</p>
      <p style="margin:0;font-size:12.5px;color:#5b6478">Open Accept invitation in PropelCRM, paste the token, then set a password. This token expires in 7 days.</p>
    </div>
  `;
  return { brokerName, subject, text, html };
}

async function sendViaSmtp({ broker, to, agentName, inviteToken }) {
  const smtp = smtpConfig(broker);
  const { brokerName, subject, text, html } = inviteContent({ broker, agentName, inviteToken });
  const transporter = nodemailer.createTransport({
    host: smtp.host,
    port: smtp.port,
    secure: smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
  });
  await transporter.sendMail({
    from: smtp.from.includes('<') ? smtp.from : `"${brokerName} via PropelCRM" <${smtp.from}>`,
    to,
    subject,
    text,
    html,
  });
}

async function sendInviteEmail({ broker, to, agentName, inviteToken }) {
  if (!isSmtpReady(broker)) {
    throw new Error(
      'Invite email is not configured. Add the sender Gmail address and Gmail App Password in Settings, or copy and share the invitation token manually.'
    );
  }
  await sendViaSmtp({ broker, to, agentName, inviteToken });
  return { emailSent: true, emailTest: false, emailPreviewUrl: null };
}

async function trySendInviteEmail(opts) {
  try {
    return { emailError: null, ...(await sendInviteEmail(opts)) };
  } catch (err) {
    console.error('Invite email failed:', err.message);
    return {
      emailSent: false,
      emailTest: false,
      emailPreviewUrl: null,
      emailError: err.message || 'Could not send the invite email.',
    };
  }
}

module.exports = { smtpConfig, isSmtpReady, sendInviteEmail, trySendInviteEmail };
