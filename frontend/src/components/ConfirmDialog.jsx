import React from 'react';
import Modal from './Modal';
import Spinner from './Spinner';
import Icon from './Icon';

export default function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      size="sm"
      className="confirm-dialog"
      icon={tone === 'danger' ? 'alert-triangle' : 'help-circle'}
      footer={
        <>
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn--danger' : 'btn--primary'}`}
            onClick={onConfirm}
            disabled={loading}
          >
            {loading ? <Spinner size="sm" /> : <Icon name={tone === 'danger' ? 'trash' : 'check'} size={16} />}
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="confirm-message">{message || 'This action cannot be undone.'}</p>
    </Modal>
  );
}
