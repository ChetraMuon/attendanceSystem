import React, { useState } from 'react';
import api, { getErrorMessage, getValidationErrors } from '../api/client';
import { useAppData } from '../context/AppDataContext';
import { useToast } from '../context/ToastContext';
import Modal from './Modal';
import Spinner from './Spinner';
import Icon from './Icon';
import { Field, TextInput } from './FormField';

export default function StaffPositionsModal({ open, onClose }) {
  const { reference, refreshReference } = useAppData();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');

    try {
      const response = await api.post('/staff-positions', { title: title.trim() });
      await refreshReference(true);
      setTitle('');
      toast.success(response.message || 'Staff position created.');
    } catch (requestError) {
      const validation = getValidationErrors(requestError);
      setError(validation.title || getErrorMessage(requestError));
      toast.error(getErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Department settings"
      title="Staff positions"
      subtitle="Create the position choices available to staff in your department."
      icon="briefcase"
      size="md"
      dismissible={!saving}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={saving}>Close</button>
          <button type="submit" form="staff-position-form" className="btn btn--primary" disabled={saving || !title.trim()}>
            {saving ? <Spinner size="sm" /> : <Icon name="plus" size={16} />}
            {saving ? 'Saving…' : 'Add position'}
          </button>
        </>
      }
    >
      <form id="staff-position-form" onSubmit={submit}>
        <Field label="Position name" required error={error} hint="Examples: Internship, Accountant, Field Technician.">
          <TextInput
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="e.g. Internship"
            maxLength={100}
            required
          />
        </Field>
      </form>

      <div className="detail-section-title">
        <h4>Current positions</h4>
        <span>{reference.staff_positions.length}</span>
      </div>
      {reference.staff_positions.length ? (
        <div className="chip-stack">
          {reference.staff_positions.map((position) => (
            <span className="code-chip" key={position.id}>{position.title}</span>
          ))}
        </div>
      ) : (
        <p className="cell-muted">No positions yet. Create the first position above.</p>
      )}
    </Modal>
  );
}
