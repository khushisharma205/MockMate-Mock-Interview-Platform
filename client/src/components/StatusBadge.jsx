import React from 'react';

function StatusBadge({ status }) {
  const statusText = String(status || 'Unknown');
  const statusClass = statusText.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  return <span className={`status-badge status-${statusClass || 'unknown'}`}>{statusText}</span>;
}

export default StatusBadge;
