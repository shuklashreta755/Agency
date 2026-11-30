const {
  hashPassword,
  verifyPassword,
  passwordError,
  normalizeEmail,
} = require('../utils/password');

// PUT /api/settings/profile
// Phone number is the login identity and is intentionally not editable here.
// Brokers can update an agent's phone from the Agents page if it ever needs to change.
async function updateProfile(req, res) {
  const { name, email, avatarUrl } = req.body;
  const nextEmail = email ? normalizeEmail(email) : null;
  if (email && !nextEmail) {
    return res.status(400).json({ message: 'Enter a valid email address.' });
  }
  await req.user.update({ name, email: nextEmail, avatarUrl });
  res.json({ data: req.user });
}

// PUT /api/settings/password  { currentPassword?, password }
async function updatePassword(req, res) {
  const email = normalizeEmail(req.user.email);
  if (!email) {
    return res.status(400).json({ message: 'Add an email to your profile before setting a password.' });
  }
  const pwdErr = passwordError(req.body.password);
  if (pwdErr) return res.status(400).json({ message: pwdErr });

  if (req.user.passwordHash) {
    if (!verifyPassword(req.body.currentPassword, req.user.passwordHash)) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }
  }

  await req.user.update({ passwordHash: hashPassword(req.body.password) });
  res.json({ message: 'Password saved. You can sign in with email and password.' });
}

// PUT /api/settings/smtp  (Broker only — Gmail/SMTP used to email agent invites)
async function updateSmtp(req, res) {
  if (req.user.role !== 'broker') {
    return res.status(403).json({ message: 'Only the broker can configure invite email.' });
  }
  const smtpUser = String(req.body.smtpUser || '').trim();
  let smtpPass = String(req.body.smtpPass || '').trim();
  const smtpHost = String(req.body.smtpHost || req.user.smtpHost || 'smtp.gmail.com').trim();
  const smtpPort = Number(req.body.smtpPort || req.user.smtpPort || 587);
  const smtpFrom = String(req.body.smtpFrom || smtpUser).trim();

  if (!smtpUser || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(smtpUser)) {
    return res.status(400).json({ message: 'Enter the Gmail address that will send invites.' });
  }
  if (!smtpPass) smtpPass = req.user.smtpPass || '';
  if (!smtpPass) {
    return res.status(400).json({ message: 'Enter the Gmail App Password.' });
  }

  await req.user.update({ smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom: smtpFrom || smtpUser });
  res.json({ data: req.user, message: 'Invite email settings saved. New agent invites will be emailed.' });
}

module.exports = { updateProfile, updatePassword, updateSmtp };
