import React from 'react';
import './ReconnectModal.css';

export default function ReconnectModal({ sessionCode, onConfirm, onCancel }) {
  if (!sessionCode) return null;

  return (
    <div className="reconnect-modal-overlay">
      <div className="reconnect-modal-content">
        <div className="reconnect-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
          </svg>
        </div>

        <h2 className="reconnect-title">Active Game Detected!</h2>

        <p className="reconnect-text">
          An active game session was found. Would you like to reconnect?
        </p>

        <div className="reconnect-code-badge">
          {sessionCode}
        </div>

        <div className="reconnect-actions">
          <button className="reconnect-btn reconnect-btn-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button className="reconnect-btn reconnect-btn-confirm" onClick={onConfirm}>
            Reconnect
          </button>
        </div>
      </div>
    </div>
  );
}
