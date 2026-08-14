/**
 * Upload & Validation Script
 */

let pendingValidRows = [];

document.addEventListener('DOMContentLoaded', () => {
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('file-input');

  if (dropzone && fileInput) {
    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files.length > 0) {
        handleFileUpload(e.dataTransfer.files[0]);
      }
    });

    fileInput.addEventListener('change', () => {
      if (fileInput.files.length > 0) {
        handleFileUpload(fileInput.files[0]);
      }
    });
  }
});

async function handleFileUpload(file) {
  const formData = new FormData();
  formData.append('file', file);

  showToast('Parsing and validating file records...', 'info');

  try {
    const response = await fetch('/api/interns/upload', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();

    if (!data.success) {
      showToast(data.message || 'Validation failed.', 'error');
      return;
    }

    pendingValidRows = data.validRows;

    renderValidationResult(data.summary, data.validRows, data.invalidRows);
    openModal('validation-modal');
  } catch (err) {
    showToast('Failed to upload file. Check network.', 'error');
  }
}

function renderValidationResult(summary, validRows, invalidRows) {
  document.getElementById('summary-total').textContent = summary.total;
  document.getElementById('summary-valid').textContent = summary.valid;
  document.getElementById('summary-invalid').textContent = summary.invalid;

  const btnConfirm = document.getElementById('btn-confirm-import');
  if (btnConfirm) {
    btnConfirm.disabled = validRows.length === 0;
    btnConfirm.textContent = `Import ${validRows.length} Valid Records`;
  }

  // Render Invalid Rows Table
  const invalidContainer = document.getElementById('invalid-rows-container');
  const invalidTbody = document.getElementById('invalid-rows-body');
  
  if (invalidRows.length > 0) {
    invalidContainer.style.display = 'block';
    invalidTbody.innerHTML = invalidRows.map(row => `
      <tr>
        <td>Row ${row.rowNumber}</td>
        <td>${row.name || '<em>Missing</em>'}</td>
        <td>${row.email || '<em>Missing</em>'}</td>
        <td>${row.course || '<em>Missing</em>'}</td>
        <td><span class="badge badge-failed">${row.errors.join(', ')}</span></td>
      </tr>
    `).join('');
  } else {
    invalidContainer.style.display = 'none';
  }

  // Render Valid Rows Preview Table
  const validTbody = document.getElementById('valid-rows-body');
  validTbody.innerHTML = validRows.slice(0, 10).map(row => `
    <tr>
      <td>${row.name}</td>
      <td>${row.email}</td>
      <td>${row.course}</td>
      <td>${row.startDate} - ${row.endDate}</td>
      <td><span class="badge badge-sent">Valid</span></td>
    </tr>
  `).join('');
}

async function confirmImport() {
  if (pendingValidRows.length === 0) return;

  const btnConfirm = document.getElementById('btn-confirm-import');
  btnConfirm.disabled = true;
  btnConfirm.textContent = 'Importing...';

  try {
    const response = await fetch('/api/interns/confirm-import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ validRows: pendingValidRows })
    });

    const data = await response.json();

    if (data.success) {
      showToast(data.message, 'success');
      closeModal('validation-modal');
      pendingValidRows = [];
      if (typeof loadInternsData === 'function') {
        loadInternsData();
      } else {
        setTimeout(() => window.location.href = '/interns', 1000);
      }
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Failed to confirm import.', 'error');
  } finally {
    btnConfirm.disabled = false;
  }
}
