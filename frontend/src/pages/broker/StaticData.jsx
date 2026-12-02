import React, { useEffect, useState } from 'react';
import { Icons } from '../../components/icons';
import api from '../../api/axios';
import ConfirmDialog from '../../components/ConfirmDialog';
import FormField from '../../components/FormField';

const TABS = [
  {
    key: 'unit-type',
    label: 'Unit Types',
    blurb: 'These show in the Unit Type dropdown. Add, edit, and delete types here.',
    field: 'New unit type',
    placeholder: 'e.g. 5 BHK',
  },
  {
    key: 'unit-feature',
    label: 'Unit Features',
    blurb: 'These show as feature chips on a unit. Add, edit, and delete features here.',
    field: 'New feature',
    placeholder: 'e.g. Sea Facing',
  },
];

function cleanName(raw) {
  return String(raw || '').trim().replace(/\s+/g, ' ');
}

function findDuplicate(rows, name, ignoreId) {
  const target = cleanName(name).toLowerCase();
  return rows.find((row) => row.id !== ignoreId && cleanName(row.value).toLowerCase() === target);
}

export default function StaticData() {
  const [tab, setTab] = useState('unit-type');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [requestError, setRequestError] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editValue, setEditValue] = useState('');
  const [pendingDelete, setPendingDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const load = async (category = tab) => {
    setLoading(true);
    try {
      const { data } = await api.get('/static-data', { params: { category } });
      setRows(data.data || []);
    } catch (err) {
      setRequestError(err.response?.data?.message || 'Could not load static data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setValue('');
    setRequestError('');
    setEditingId(null);
    load(tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const handleAdd = async (e) => {
    e.preventDefault();
    const name = cleanName(value);
    if (!name) return;
    if (findDuplicate(rows, name)) return;
    setSaving(true);
    setRequestError('');
    try {
      await api.post('/static-data', { category: tab, value: name });
      setValue('');
      await load();
    } catch (err) {
      setRequestError(err.response?.data?.message || 'Could not add that value.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEdit = async (row) => {
    const name = cleanName(editValue);
    if (!name || name === row.value) {
      setEditingId(null);
      return;
    }
    if (findDuplicate(rows, name, row.id)) return;
    setRequestError('');
    try {
      await api.put(`/static-data/${row.id}`, { value: name });
      setEditingId(null);
      await load();
    } catch (err) {
      setRequestError(err.response?.data?.message || 'Could not save.');
    }
  };

  const runDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError('');
    try {
      await api.delete(`/static-data/${pendingDelete.id}`);
      setPendingDelete(null);
      await load();
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Could not delete.');
    } finally {
      setDeleting(false);
    }
  };

  const active = TABS.find((t) => t.key === tab) || TABS[0];
  const addDuplicate = findDuplicate(rows, value);
  const addError = addDuplicate
    ? `"${addDuplicate.value}" already exists.`
    : (editingId ? '' : requestError);
  const editDuplicate = editingId ? findDuplicate(rows, editValue, editingId) : null;
  const editError = editDuplicate
    ? `"${editDuplicate.value}" already exists.`
    : (editingId ? requestError : '');

  return (
    <>
      <div className="settings-tabs">
        {TABS.map((t) => (
          <div key={t.key} className={tab === t.key ? 'active' : ''} onClick={() => setTab(t.key)}>{t.label}</div>
        ))}
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-title" style={{ marginBottom: 6 }}>{active.label}</div>
        <p className="cell-sub" style={{ marginBottom: 14 }}>{active.blurb}</p>
        <form onSubmit={handleAdd} className="row-flex" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <FormField label={active.field} error={addError} style={{ flex: 1, minWidth: 220, marginBottom: 0 }}>
            <input
              value={value}
              maxLength={80}
              placeholder={active.placeholder}
              onChange={(e) => { setValue(e.target.value); setRequestError(''); }}
            />
          </FormField>
          <button className="btn btn-primary" disabled={saving || !value.trim() || !!addDuplicate} style={{ marginTop: 26 }}>
            {saving ? 'Adding...' : 'Add'}
          </button>
        </form>
      </div>

      <div className="card">
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Value</th>
                <th style={{ width: 160 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="cell-sub">{row.key}</td>
                  <td>
                    {editingId === row.id ? (
                      <FormField error={editError} style={{ marginBottom: 0, minWidth: 180 }}>
                        <input
                          value={editValue}
                          maxLength={80}
                          autoFocus
                          onChange={(e) => { setEditValue(e.target.value); setRequestError(''); }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') { e.preventDefault(); handleSaveEdit(row); }
                            if (e.key === 'Escape') { setEditingId(null); setRequestError(''); }
                          }}
                        />
                      </FormField>
                    ) : (
                      <span className="cell-main">{row.value}</span>
                    )}
                  </td>
                  <td>
                    {editingId === row.id ? (
                      <>
                        <span className="link-btn" onClick={() => handleSaveEdit(row)}>Save</span>
                        {' · '}<span className="link-btn" onClick={() => setEditingId(null)}>Cancel</span>
                      </>
                    ) : (
                      <>
                        <span className="icon-action" title="Edit" aria-label="Edit" onClick={() => { setEditingId(row.id); setEditValue(row.value); setRequestError(''); }}>{Icons.edit}</span>
                        <span
                          className="icon-action danger"
                          title="Delete"
                          aria-label="Delete"
                          onClick={() => { setDeleteError(''); setPendingDelete(row); }}
                        >{Icons.trash}</span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && rows.length === 0 && (
                <tr><td colSpan={3} style={{ textAlign: 'center', color: 'var(--text-600)' }}>Nothing here yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Delete value"
          message={`Delete “${pendingDelete.value}”?`}
          busy={deleting}
          error={deleteError}
          onConfirm={runDelete}
          onCancel={() => { if (!deleting) { setPendingDelete(null); setDeleteError(''); } }}
        />
      )}
    </>
  );
}
