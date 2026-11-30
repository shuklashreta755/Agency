const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const { User } = require('../models');
const { normalizePhone } = require('../utils/phone');
const firebaseAdmin = require('../config/firebaseAdmin');
const { logActivity } = require('../utils/activityLogger');
const {
  hashPassword,
  verifyPassword,
  passwordError,
  newInviteToken,
  hashInviteToken,
  inviteExpiresAt,
  normalizeEmail,
} = require('../utils/password');
const { trySendInviteEmail } = require('../utils/mailer');

function signToken(user) {
  return jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function sanitize(user) {
  return user.toJSON();
}

function issueSession(user, res) {
  return res.json({ user: sanitize(user), token: signToken(user) });
}

function issueInvite() {
  const token = newInviteToken();
  return {
    token,
    fields: {
      inviteTokenHash: hashInviteToken(token),
      inviteTokenExpires: inviteExpiresAt(),
      invitePending: true,
      inviteAcceptedAt: null,
      inviteClickedAt: null,
      accountStatus: 'invited',
    },
  };
}

async function findInvite(rawToken, rawEmail) {
  const token = String(rawToken || '').trim();
  const email = normalizeEmail(rawEmail);
  if (!token) return { error: 'Enter the invitation token from your email.', status: 400 };
  if (!email) return { error: 'Enter a valid email address.', status: 400 };
  const agent = await User.findOne({
    where: { inviteTokenHash: hashInviteToken(token), email, role: 'agent' },
  });
  if (!agent || !agent.invitePending) {
    return { error: 'This token and email do not match, or the invite was already used.', status: 404 };
  }
  if (agent.inviteTokenExpires && new Date(agent.inviteTokenExpires) < new Date()) {
    return { error: 'This invitation has expired. Ask your broker to send a new one.', status: 410 };
  }
  return { agent };
}

function accountStatusOf(user) {
  if (!user) return null;
  if (user.accountStatus) return user.accountStatus;
  return user.invitePending ? 'invited' : 'active';
}

// POST /api/auth/firebase-login  { idToken }
async function firebaseLogin(req, res) {
  try {
    if (!firebaseAdmin) {
      return res.status(500).json({ message: 'Firebase Admin is not configured on the server. See backend/.env.example.' });
    }
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ message: 'Missing Firebase ID token.' });

    let decoded;
    try {
      decoded = await firebaseAdmin.auth().verifyIdToken(idToken);
    } catch (err) {
      return res.status(401).json({ message: 'Invalid or expired verification. Please request a new OTP.' });
    }

    const phone = normalizePhone(decoded.phone_number);
    if (!phone) return res.status(400).json({ message: 'Could not read a valid phone number from the verification.' });

    const user = await User.findOne({ where: { phone, isActive: true } });
    if (!user || !user.isActive) {
      return res.status(404).json({ message: 'Account not found. Please contact the broker.' });
    }
    const accountStatus = accountStatusOf(user);
    if (accountStatus === 'invited') {
      return res.status(403).json({ message: 'Please accept your invitation and set a password first.' });
    }
    const patch = { status: 'online' };
    if (accountStatus === 'password_set' && user.role === 'agent') {
      patch.accountStatus = 'active';
      patch.mobileVerifiedAt = new Date();
    }
    await user.update(patch);
    return issueSession(user, res);
  } catch (err) {
    res.status(500).json({ message: 'Login failed.', error: err.message });
  }
}

// POST /api/auth/login  { email, password }
async function loginWithPassword(req, res) {
  try {
    const email = normalizeEmail(req.body.email);
    const password = req.body.password;
    if (!email) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (!password) return res.status(400).json({ message: 'Password is required.' });

    const user = await User.findOne({ where: { email, isActive: true } });
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ message: 'Incorrect email or password.' });
    }
    const accountStatus = accountStatusOf(user);
    if (accountStatus === 'invited') {
      return res.status(403).json({ message: 'Please accept your invitation and set a password first.' });
    }

    await user.update({
      status: 'online',
      // Backward compatibility for invitations accepted before email/password
      // activation became sufficient.
      ...(accountStatus === 'password_set' && { accountStatus: 'active' }),
    });
    return issueSession(user, res);
  } catch (err) {
    res.status(500).json({ message: 'Login failed.', error: err.message });
  }
}

// POST /api/auth/agents  (Broker creates an agent and issues an invite)
async function createAgent(req, res) {
  try {
    const { name, phone: rawPhone, email: rawEmail, address, joiningDate } = req.body;
    if (!name || !rawPhone) {
      return res.status(400).json({ message: 'Name and phone number are required.' });
    }
    const phone = normalizePhone(rawPhone);
    if (!phone) return res.status(400).json({ message: 'Please enter a valid phone number.' });
    const email = normalizeEmail(rawEmail);
    if (!email) return res.status(400).json({ message: 'A valid email is required so the agent can accept the invite.' });

    const existing = await User.findOne({ where: { [Op.or]: [{ phone }, { email }] } });
    if (existing) {
      return res.status(409).json({
        message: existing.phone === phone
          ? 'An account with this phone number already exists.'
          : 'An account with this email already exists.',
      });
    }

    const invite = issueInvite();
    const agent = await User.create({
      name, phone, email, role: 'agent', brokerId: req.user.id,
      address: address || null, joiningDate: joiningDate || null,
      ...invite.fields,
    });

    await logActivity({
      brokerId: req.user.id, userId: req.user.id,
      action: `Created a new agent account for ${name}`, relatedType: 'User', relatedId: agent.id,
    });

    const mail = await trySendInviteEmail({
      broker: req.user, to: email, agentName: name, inviteToken: invite.token,
    });
    console.log(`Agent invite for ${email}: sent=${mail.emailSent}`);
    res.status(201).json({ user: sanitize(agent), inviteToken: invite.token, ...mail });
  } catch (err) {
    res.status(500).json({ message: 'Failed to create agent.', error: err.message });
  }
}

// POST /api/auth/agents/:id/invite
async function resendInvite(req, res) {
  try {
    const agent = await User.findOne({
      where: { id: req.params.id, brokerId: req.user.id, role: 'agent' },
    });
    if (!agent) return res.status(404).json({ message: 'Agent not found.' });
    if (accountStatusOf(agent) !== 'invited') {
      return res.status(400).json({ message: 'This agent has already accepted their invitation.' });
    }
    if (!normalizeEmail(agent.email)) {
      return res.status(400).json({ message: 'Add a valid email to this agent before sending an invite.' });
    }

    const invite = issueInvite();
    await agent.update(invite.fields);
    const mail = await trySendInviteEmail({
      broker: req.user, to: agent.email, agentName: agent.name, inviteToken: invite.token,
    });
    console.log(`Agent invite for ${agent.email}: sent=${mail.emailSent}`);
    res.json({ user: sanitize(agent), inviteToken: invite.token, ...mail });
  } catch (err) {
    res.status(500).json({ message: 'Failed to send invite.', error: err.message });
  }
}

// POST /api/auth/invite/verify  { token, email }
async function verifyInviteEmail(req, res) {
  const found = await findInvite(req.body.token, req.body.email);
  if (found.error) return res.status(found.status).json({ message: found.error });
  if (!found.agent.inviteClickedAt) {
    await found.agent.update({ inviteClickedAt: new Date() });
  }
  res.json({ ok: true, data: { name: found.agent.name } });
}

// POST /api/auth/invite/accept  { token, email, password }
async function acceptInvite(req, res) {
  try {
    const found = await findInvite(req.body.token, req.body.email);
    if (found.error) return res.status(found.status).json({ message: found.error });
    const pwdErr = passwordError(req.body.password);
    if (pwdErr) return res.status(400).json({ message: pwdErr });

    await found.agent.update({
      passwordHash: hashPassword(req.body.password),
      inviteTokenHash: null,
      inviteTokenExpires: null,
      invitePending: false,
      inviteAcceptedAt: new Date(),
      accountStatus: 'active',
    });

    res.json({ message: 'Account verified. You can now sign in with your email and password.' });
  } catch (err) {
    res.status(500).json({ message: 'Could not accept invitation.', error: err.message });
  }
}

// GET /api/auth/me
async function me(req, res) {
  res.json({ user: sanitize(req.user) });
}

module.exports = {
  firebaseLogin,
  loginWithPassword,
  createAgent,
  resendInvite,
  verifyInviteEmail,
  acceptInvite,
  me,
};
