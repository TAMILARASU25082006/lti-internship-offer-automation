/**
 * Interns List & Action Handler Script
 */

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('interns-table-body')) {
    loadInternsData();
  }
});

let currentFilterStatus = '';
let searchKeyword = '';

async function loadInternsData() {
  const tbody = document.getElementById('interns-table-body');
  if (!tbody) return;

  tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 30px;">Loading intern records...</td></tr>`;

  try {
    const url = `/api/interns?status=${encodeURIComponent(currentFilterStatus)}&search=${encodeURIComponent(searchKeyword)}`;
    const response = await fetch(url);
    const data = await response.json();

    if (!data.success) {
      showToast(data.message, 'error');
      return;
    }

    // Update Statistics Counters
    updateStatsUI(data.stats);

    // Render Table Rows
    renderInternsTable(data.interns);
  } catch (err) {
    showToast('Failed to load interns data.', 'error');
  }
}

function updateStatsUI(stats) {
  if (!stats) return;
  const setEl = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };

  setEl('stat-total', stats.totalInterns);
  setEl('stat-generated', stats.lettersGenerated);
  setEl('stat-sent', stats.emailsSent);
  setEl('stat-pending', stats.emailsPending);
  setEl('stat-failed', stats.emailsFailed);
}

function renderInternsTable(interns) {
  const tbody = document.getElementById('interns-table-body');

  if (!interns || interns.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding: 40px; color: #64748b;">No intern records found. Upload an Excel file to get started.</td></tr>`;
    return;
  }

  tbody.innerHTML = interns.map(i => {
    const statusBadgeClass = {
      'PENDING': 'badge-pending',
      'GENERATED': 'badge-generated',
      'SENT': 'badge-sent',
      'FAILED': 'badge-failed'
    }[i.emailStatus] || 'badge-pending';

    const pdfAvailable = !!i.letterPath;

    return `
      <tr>
        <td>
          <strong>${i.offerLetterNumber}</strong>
        </td>
        <td>
          <div style="font-weight: 600;">${i.name}</div>
          <div style="font-size: 12px; color: #64748b;">${i.email}</div>
        </td>
        <td>${i.course}</td>
        <td>
          <div style="font-size: 13px;">${i.startDate}</div>
          <div style="font-size: 11px; color: #64748b;">to ${i.endDate}</div>
        </td>
        <td>
          <span class="badge ${statusBadgeClass}">${i.emailStatus}</span>
          ${i.emailError ? `<div style="font-size: 11px; color: #dc2626; margin-top:2px;">${i.emailError}</div>` : ''}
        </td>
        <td>
          ${pdfAvailable 
            ? `<button type="button" class="btn btn-secondary btn-sm" onclick="previewLetter('${i._id}')">👁 Preview</button>
               <a href="/api/letters/${i._id}/download" class="btn btn-secondary btn-sm" target="_blank">📥 PDF</a>`
            : `<button type="button" class="btn btn-primary btn-sm" onclick="generatePdf('${i._id}')">⚡ Generate PDF</button>`
          }
        </td>
        <td>
          <div style="display:flex; gap: 6px;">
            ${i.emailStatus === 'SENT' 
              ? `<button type="button" class="btn btn-secondary btn-sm" onclick="sendSingleEmail('${i._id}', true)">🔄 Resend</button>`
              : `<button type="button" class="btn btn-success btn-sm" onclick="sendSingleEmail('${i._id}', false)">📧 Send Email</button>`
            }
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteIntern('${i._id}')">🗑</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

// Single PDF Generation
async function generatePdf(id) {
  showToast('Generating PDF Offer Letter...', 'info');
  try {
    const res = await fetch(`/api/letters/generate/${id}`, { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadInternsData();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Failed to generate PDF.', 'error');
  }
}

// Batch PDF Generation
async function generateAllPdfs() {
  showToast('Generating PDFs for all pending interns...', 'info');
  try {
    const res = await fetch('/api/letters/generate-all', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadInternsData();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Batch PDF generation failed.', 'error');
  }
}

// Preview Letter HTML Modal
function previewLetter(id) {
  const iframe = document.getElementById('preview-iframe');
  if (iframe) {
    iframe.src = `/api/letters/${id}/preview`;
    openModal('preview-modal');
  }
}

// Send Single Email
async function sendSingleEmail(id, forceResend = false) {
  if (forceResend && !confirm('Are you sure you want to resend this offer letter email?')) {
    return;
  }

  showToast('Dispatching offer letter email...', 'info');
  try {
    const res = await fetch(`/api/email/send/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ forceResend })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadInternsData();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Failed to send email.', 'error');
  }
}

// Send All Pending Emails with Confirmation
async function sendAllPendingEmails() {
  if (!confirm('Confirmation: Are you sure you want to send offer letter emails to ALL pending interns? Emails will be dispatched sequentially with rate limits.')) {
    return;
  }

  showToast('Starting batch email dispatch...', 'info');
  const btn = document.getElementById('btn-send-all');
  if (btn) btn.disabled = true;

  try {
    const res = await fetch('/api/email/send-all', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadInternsData();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Batch email send failed.', 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
}

// Delete Record
async function deleteIntern(id) {
  if (!confirm('Are you sure you want to delete this intern record?')) return;

  try {
    const res = await fetch(`/api/interns/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.success) {
      showToast(data.message, 'success');
      loadInternsData();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Failed to delete intern.', 'error');
  }
}

// Search and Filter handlers
function applyFilter(status) {
  currentFilterStatus = status;
  loadInternsData();
}

function handleSearch(val) {
  searchKeyword = val;
  loadInternsData();
}
