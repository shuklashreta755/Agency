const nodemailer = require('nodemailer');
const { invitePageUrl } = require('./password');

function smtpConfig() {
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = (process.env.SMTP_USER || '').trim();
  const rawPass = (process.env.SMTP_PASS || '').trim();

  const pass = host === 'smtp.gmail.com' ? rawPass.replace(/\s/g, '') : rawPass;
  const from = (process.env.MAIL_FROM || user || '').trim();
  return { host, port, user, pass, from, secure: port === 465 };
}

function isSmtpReady() {
  const { user, pass } = smtpConfig();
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
  const pageUrl = invitePageUrl(inviteToken);
  const subject = `${brokerName} invited you to PropelCRM`;
  const text = [
    `Hi ${agentName || ''},`,
    '',
    `${brokerName} added you as an agent on PropelCRM.`,
    'Open this private invitation link, confirm the same email your broker added, and set your password:',
    '',
    pageUrl,
    '',
    'If the link does not pre-fill it, enter this invitation token:',
    '',
    inviteToken,
    '',
    'This token expires in 7 days. If you did not expect this, you can ignore it.',
  ].join('\n');
  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;max-width:520px;color:#0f172a;line-height:1.5">
      <p style="font-size:18px;font-weight:700;margin:0 0 12px">You're invited to PropelCRM</p>
      <p style="margin:0 0 12px">Hi ${escapeHtml(agentName)}, ${escapeHtml(brokerName)} added you as an agent.</p>
      <p style="margin:0 0 14px">Open your private invitation link, confirm the same email your broker added, and set your password.</p>
      <p style="margin:0 0 18px">
        <a href="${escapeHtml(pageUrl)}" style="display:inline-block;padding:10px 16px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px;font-weight:600">Accept invitation</a>
      </p>
      <p style="margin:0 0 8px;font-size:12.5px;color:#5b6478">If the button does not pre-fill it, use this token:</p>
      <p style="margin:0 0 18px;padding:14px 16px;background:#f4f6fb;border:1px solid #dbe3f0;border-radius:10px;font-family:ui-monospace,Menlo,monospace;font-size:13px;word-break:break-all;letter-spacing:0.02em">${escapeHtml(inviteToken)}</p>
      <p style="margin:0;font-size:12.5px;color:#5b6478">The token only works with your email and expires in 7 days.</p>
    </div>
  `;
  return { brokerName, subject, text, html };
}

function createTransport() {
  const smtp = smtpConfig();
  return {
    smtp,
    transporter: nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
    }),
  };
}

async function sendViaSmtp({ broker, to, agentName, inviteToken }) {
  const { smtp, transporter } = createTransport();
  const { brokerName, subject, text, html } = inviteContent({ broker, agentName, inviteToken });
  await transporter.sendMail({
    from: smtp.from.includes('<') ? smtp.from : `"${brokerName} via PropelCRM" <${smtp.from}>`,
    to,
    subject,
    text,
    html,
  });
}

async function sendInviteEmail({ broker, to, agentName, inviteToken }) {
  if (!isSmtpReady()) {
    throw new Error(
      'Invite email is not configured on the server. Contact the administrator, or copy and share the invitation token manually.'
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
