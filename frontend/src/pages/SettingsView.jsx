import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import api from '../api/axios';
import { fetchMe } from '../store/authSlice';
import FormField from '../components/FormField';
import useFormValidation from '../hooks/useFormValidation';
import { personName, email, password as passwordRule } from '../utils/validation';

export default function SettingsView() {
  const dispatch = useDispatch();
  const { user } = useSelector((s) => s.auth);
  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [msg, setMsg] = useState('');
  const [saveError, setSaveError] = useState('');
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', password: '', confirm: '' });
  const [passwordMsg, setPasswordMsg] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const hasPassword = Boolean(user?.hasPassword);
  const v = useFormValidation(profile, {
    name: personName('Full name'),
    email,
  });

  const setField = (key, val) => {
    setProfile((p) => ({ ...p, [key]: val }));
    v.touch(key);
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaveError('');
    setMsg('');
    if (!v.validate()) return;
    try {
      await api.put('/settings/profile', profile);
      dispatch(fetchMe());
      setMsg('Profile updated successfully.');
      setTimeout(() => setMsg(''), 3000);
    } catch (err) {
      setSaveError(err.response?.data?.message || 'Could not save profile.');
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordMsg('');
    const pwdErr = passwordRule(passwordForm.password);
    if (pwdErr) { setPasswordError(pwdErr); return; }
    if (passwordForm.password !== passwordForm.confirm) {
      setPasswordError('Passwords do not match.');
      return;
    }
    if (hasPassword && !passwordForm.currentPassword) {
      setPasswordError('Current password is required.');
      return;
    }
    setSavingPassword(true);
    try {
      const { data } = await api.put('/settings/password', {
        currentPassword: passwordForm.currentPassword,
        password: passwordForm.password,
      });
      setPasswordForm({ currentPassword: '', password: '', confirm: '' });
      setPasswordMsg(data.message || 'Password saved.');
      dispatch(fetchMe());
      setTimeout(() => setPasswordMsg(''), 3000);
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Could not save password.');
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <>
      {msg && <div className="auth-error" style={{ background: 'var(--green-bg)', color: 'var(--green)' }}>{msg}</div>}
      {saveError && <div className="auth-error">{saveError}</div>}
      <div className="card">
        <div className="card-title" style={{ marginBottom: 18 }}>Profile Information</div>
        <form onSubmit={saveProfile} noValidate>
          <div className="form-grid">
            <FormField label="Full Name" required error={v.show('name')}>
              <input value={profile.name} onChange={(e) => setField('name', e.target.value)} onBlur={() => v.touch('name')} />
            </FormField>
            <FormField label="Phone Number">
              <input value={user?.phone} disabled />
            </FormField>
            <FormField label="Email Address (optional)" error={v.show('email')}>
              <input type="email" value={profile.email} onChange={(e) => setField('email', e.target.value)} onBlur={() => v.touch('email')} />
            </FormField>
            <FormField label="Role">
              <input value={user?.role === 'broker' ? 'Broker · Owner' : 'Agent · Sales'} disabled />
            </FormField>
          </div>
          <p className="cell-sub" style={{ marginTop: 10 }}>
            You can sign in with phone OTP or with email and password. Phone can't be changed here{user?.role === 'agent' ? ' — ask your broker to update it from the Agents page.' : '.'}
          </p>
          <div style={{ marginTop: 14 }}><button className="btn btn-primary">Save Changes</button></div>
        </form>
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <div className="card-title" style={{ marginBottom: 18 }}>{hasPassword ? 'Change Password' : 'Set Password'}</div>
        {passwordMsg && <div className="auth-error" style={{ background: 'var(--green-bg)', color: 'var(--green)' }}>{passwordMsg}</div>}
        {passwordError && <div className="auth-error">{passwordError}</div>}
        <form onSubmit={savePassword} noValidate>
          <div className="form-grid">
            {hasPassword && (
              <FormField label="Current password" required>
                <input
                  type="password"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, currentPassword: e.target.value }))}
                />
              </FormField>
            )}
            <FormField label="New password" required>
              <input
                type="password"
                value={passwordForm.password}
                onChange={(e) => setPasswordForm((f) => ({ ...f, password: e.target.value }))}
              />
            </FormField>
            <FormField label="Confirm password" required>
              <input
                type="password"
                value={passwordForm.confirm}
                onChange={(e) => setPasswordForm((f) => ({ ...f, confirm: e.target.value }))}
              />
            </FormField>
          </div>
          <div style={{ marginTop: 14 }}>
            <button className="btn btn-primary" disabled={savingPassword}>
              {savingPassword ? 'Saving...' : (hasPassword ? 'Update Password' : 'Set Password')}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
