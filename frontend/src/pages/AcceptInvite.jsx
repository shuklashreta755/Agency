import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import FormField from '../components/FormField';
import { requiredEmail, password as passwordRule } from '../utils/validation';

function tokenError(value) {
  if (!String(value || '').trim()) return 'Enter the invitation token from your email.';
  return '';
}

export default function AcceptInvite() {
  const navigate = useNavigate();
  const { token = '' } = useParams();
  const [agentName, setAgentName] = useState('');
  const [step, setStep] = useState('token'); // 'token' | 'password'
  const [inviteToken, setInviteToken] = useState(token);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [tokenErr, setTokenErr] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const handleVerify = async (e) => {
    e.preventDefault();
    const tErr = tokenError(inviteToken);
    const eErr = requiredEmail(email);
    setTokenErr(tErr);
    setEmailError(eErr);
    setFormError('');
    if (tErr || eErr) return;
    setSaving(true);
    try {
      const { data } = await api.post('/auth/invite/verify', { token: inviteToken.trim(), email });
      setAgentName(data.data?.name || '');
      setStep('password');
    } catch (ex) {
      setFormError(ex.response?.data?.message || 'Could not verify this token and email.');
    } finally {
      setSaving(false);
    }
  };

  const handleSetPassword = async (e) => {
    e.preventDefault();
    const pErr = passwordRule(password);
    const cErr = !confirm ? 'Confirm your password.' : (confirm !== password ? 'Passwords do not match.' : '');
    setPasswordError(pErr);
    setConfirmError(cErr);
    setFormError('');
    if (pErr || cErr) return;
    setSaving(true);
    try {
      await api.post('/auth/invite/accept', { token: inviteToken.trim(), email, password });
      navigate('/login', { replace: true, state: { inviteAccepted: true } });
    } catch (ex) {
      setFormError(ex.response?.data?.message || 'Could not set password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <h1>Accept invitation</h1>
        {step === 'token' && (
          <>
            <p>Paste the invitation token from your email and confirm the same email your broker added. Token and email must both match.</p>
            {formError && <div className="auth-error">{formError}</div>}
            <form onSubmit={handleVerify} noValidate>
              <FormField label="Invitation token" required error={tokenErr} style={{ marginBottom: 14 }}>
                <input
                  value={inviteToken}
                  onChange={(e) => {
                    setInviteToken(e.target.value);
                    setTokenErr(tokenError(e.target.value));
                  }}
                  onBlur={() => setTokenErr(tokenError(inviteToken))}
                  autoFocus={!token}
                  autoComplete="off"
                  spellCheck={false}
                />
              </FormField>
              <FormField label="Email" required error={emailError} style={{ marginBottom: 20 }}>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setEmailError(requiredEmail(e.target.value));
                  }}
                  onBlur={() => setEmailError(requiredEmail(email))}
                  autoFocus={Boolean(token)}
                />
              </FormField>
              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={saving}>
                {saving ? 'Checking...' : 'Continue'}
              </button>
            </form>
          </>
        )}
        {step === 'password' && (
          <>
            <p>Hi{agentName ? ` ${agentName}` : ''}. Token and email match. Set a password to activate your account, then sign in with email and password.</p>
            {formError && <div className="auth-error">{formError}</div>}
            <form onSubmit={handleSetPassword} noValidate>
              <FormField label="Password" required error={passwordError} style={{ marginBottom: 14 }}>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError(passwordRule(e.target.value));
                  }}
                  onBlur={() => setPasswordError(passwordRule(password))}
                  autoFocus
                />
              </FormField>
              <FormField label="Confirm password" required error={confirmError} style={{ marginBottom: 20 }}>
                <input
                  type="password"
                  value={confirm}
                  onChange={(e) => {
                    setConfirm(e.target.value);
                    setConfirmError(e.target.value !== password ? 'Passwords do not match.' : '');
                  }}
                />
              </FormField>
              <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }} disabled={saving}>
                {saving ? 'Saving...' : 'Set password'}
              </button>
            </form>
          </>
        )}
        <p style={{ textAlign: 'center', marginTop: 16 }}>
          <Link to="/login" className="link-btn">Back to login</Link>
        </p>
      </div>
    </div>
  );
}
