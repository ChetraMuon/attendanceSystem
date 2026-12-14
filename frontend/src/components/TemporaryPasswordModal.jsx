import React from 'react';
import Modal from './Modal';
import Icon from './Icon';
import { useToast } from '../context/ToastContext';

export default function TemporaryPasswordModal({ data, onClose }) {
  const toast = useToast();
  if (!data) return null;

  return (
    <Modal
      open={Boolean(data)}
      onClose={onClose}
      title="Temporary password generated"
      subtitle={data.name ? `Password reset for ${data.name}` : undefined}
      icon="key"
      size="sm"
      footer={
        <button type="button" className="btn btn--primary" onClick={onClose}>
          Done
        </button>
      }
    >
      <p className="confirm-message">
        Share this password securely with the account owner. It will not be shown again, and all active sessions for the account have been signed out.
      </p>
      <div className="temp-password">
        <code>{data.password}</code>
        <button
          type="button"
          className="btn btn--outline btn--sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(data.password);
              toast.success('Temporary password copied.');
            } catch {
              toast.warning('Copy failed. Select and copy the password manually.');
            }
          }}
        >
          <Icon name="clipboard" size={15} />
          Copy
        </button>
      </div>
    </Modal>
  );
}
