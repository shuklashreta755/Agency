const { DataTypes } = require('sequelize');
const sequelize = require('../config/db');

const User = sequelize.define('User', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING, allowNull: false },
  // Phone OTP remains a login method; email+password is the other (after invite / set-password).
  phone: { type: DataTypes.STRING, allowNull: false, unique: true },
  email: { type: DataTypes.STRING, allowNull: true, unique: true, validate: { isEmail: true } },
  passwordHash: { type: DataTypes.STRING, allowNull: true, field: 'password_hash' },
  inviteTokenHash: { type: DataTypes.STRING, allowNull: true, field: 'invite_token_hash' },
  inviteTokenExpires: { type: DataTypes.DATE, allowNull: true, field: 'invite_token_expires' },
  inviteAcceptedAt: { type: DataTypes.DATE, allowNull: true, field: 'invite_accepted_at' },
  invitePending: { type: DataTypes.BOOLEAN, defaultValue: false, field: 'invite_pending' },
  // invited → password_set → active (mobile OTP). Brokers and existing agents are active.
  accountStatus: { type: DataTypes.STRING(32), allowNull: false, defaultValue: 'active', field: 'account_status' },
  inviteClickedAt: { type: DataTypes.DATE, allowNull: true, field: 'invite_clicked_at' },
  mobileVerifiedAt: { type: DataTypes.DATE, allowNull: true, field: 'mobile_verified_at' },
  role: { type: DataTypes.ENUM('broker', 'agent'), allowNull: false, defaultValue: 'agent' },
  // Self-reference: for an agent, brokerId points to the broker who created them
  brokerId: { type: DataTypes.UUID, allowNull: true, field: 'broker_id' },
  status: { type: DataTypes.ENUM('online', 'idle', 'offline'), defaultValue: 'offline' },
  // Single profile/avatar image — one user, one image. Uploaded separately
  // via POST /api/agents/:id/image (see controllers/agentController.js
  // uploadImage), same nested-upload pattern as a Project's cover image.
  avatarUrl: { type: DataTypes.STRING },
  address: { type: DataTypes.STRING, allowNull: true },
  joiningDate: { type: DataTypes.DATEONLY, allowNull: true, field: 'joining_date' },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  smtpHost: { type: DataTypes.STRING, allowNull: true, field: 'smtp_host' },
  smtpPort: { type: DataTypes.INTEGER, allowNull: true, field: 'smtp_port' },
  smtpUser: { type: DataTypes.STRING, allowNull: true, field: 'smtp_user' },
  smtpPass: { type: DataTypes.STRING, allowNull: true, field: 'smtp_pass' },
  smtpFrom: { type: DataTypes.STRING, allowNull: true, field: 'smtp_from' },
}, {
  tableName: 'users',
});

User.prototype.toJSON = function toJSON() {
  const values = { ...this.get() };
  values.hasPassword = Boolean(values.passwordHash);
  values.hasSmtp = Boolean(values.smtpUser && values.smtpPass);
  delete values.passwordHash;
  delete values.inviteTokenHash;
  delete values.smtpPass;
  return values;
};

module.exports = User;
