/**
 * System Settings Script
 */

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('settings-form')) {
    loadSettings();
  }
});

async function loadSettings() {
  try {
    const res = await fetch('/api/settings');
    const data = await res.json();

    if (!data.success) {
      showToast(data.message, 'error');
      return;
    }

    const s = data.settings;
    document.getElementById('companyName').value = s.companyName || 'LTI';
    document.getElementById('ctoName').value = s.ctoName || 'TAMILARASU P';
    document.getElementById('ctoTitle').value = s.ctoTitle || 'CTO';
    document.getElementById('emailDelayMs').value = s.emailDelayMs || 1500;
    document.getElementById('testMode').checked = s.testMode === true;

    document.getElementById('smtpHost').value = s.smtpHost || '';
    document.getElementById('smtpPort').value = s.smtpPort || '';
    document.getElementById('smtpUser').value = s.smtpUser || '';

    const badge = document.getElementById('smtp-status-badge');
    if (badge) {
      if (s.smtpConfigured) {
        badge.className = 'badge badge-sent';
        badge.textContent = 'SMTP Configured';
      } else {
        badge.className = 'badge badge-failed';
        badge.textContent = 'SMTP Credentials Missing in .env';
      }
    }
  } catch (err) {
    showToast('Failed to load settings.', 'error');
  }
}

async function saveSettings(e) {
  e.preventDefault();

  const body = {
    companyName: document.getElementById('companyName').value,
    ctoName: document.getElementById('ctoName').value,
    ctoTitle: document.getElementById('ctoTitle').value,
    emailDelayMs: document.getElementById('emailDelayMs').value,
    testMode: document.getElementById('testMode').checked
  };

  try {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    const data = await res.json();
    if (data.success) {
      showToast('Settings saved successfully!', 'success');
      loadSettings();
    } else {
      showToast(data.message, 'error');
    }
  } catch (err) {
    showToast('Failed to save settings.', 'error');
  }
}
