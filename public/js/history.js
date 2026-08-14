/**
 * Email Audit History Script
 */

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('history-table-body')) {
    loadEmailHistory();
  }
});

async function loadEmailHistory() {
  const tbody = document.getElementById('history-table-body');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:30px;">Loading audit logs...</td></tr>`;

  try {
    const res = await fetch('/api/email/history');
    const data = await res.json();

    if (!data.success) {
      showToast(data.message, 'error');
      return;
    }

    renderHistoryTable(data.logs);
  } catch (err) {
    showToast('Failed to load email history.', 'error');
  }
}

function renderHistoryTable(logs) {
  const tbody = document.getElementById('history-table-body');

  if (!logs || logs.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding: 40px; color:#64748b;">No email audit logs recorded yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = logs.map(log => {
    const statusBadge = {
      'SUCCESS': '<span class="badge badge-sent">SUCCESS</span>',
      'SIMULATED': '<span class="badge badge-pending">[TEST_MODE] SIMULATED</span>',
      'FAILED': '<span class="badge badge-failed">FAILED</span>'
    }[log.status] || '<span class="badge">UNKNOWN</span>';

    const sentTime = new Date(log.sentAt).toLocaleString();

    return `
      <tr>
        <td><strong>${log.offerLetterNumber}</strong></td>
        <td>
          <div style="font-weight:600;">${log.internName}</div>
          <div style="font-size:12px; color:#64748b;">${log.recipientEmail}</div>
        </td>
        <td>${log.subject}</td>
        <td>${statusBadge}</td>
        <td><div style="font-size:13px;">${sentTime}</div></td>
        <td>
          ${log.errorMessage ? `<span style="color:#dc2626; font-size:12px;">${log.errorMessage}</span>` : '<span style="color:#059669; font-size:12px;">Dispatched Cleanly</span>'}
        </td>
      </tr>
    `;
  }).join('');
}
