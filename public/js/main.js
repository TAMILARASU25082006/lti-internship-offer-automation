/**
 * Common Utility JS - Toast notifications, Modals, Auth session guard
 */

// Toast notification helper
function showToast(message, type = 'info') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span>${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
    <span>${message}</span>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Session Auth Guard
async function checkAuthSession() {
  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();
    if (!data.success) {
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    } else {
      const userEl = document.getElementById('current-username');
      if (userEl) userEl.textContent = data.user.username;
    }
  } catch (err) {
    if (window.location.pathname !== '/login') {
      window.location.href = '/login';
    }
  }
}

// Logout handler
async function handleLogout() {
  try {
    const res = await fetch('/api/auth/logout', { method: 'POST' });
    const data = await res.json();
    if (data.success) {
      window.location.href = '/login';
    }
  } catch (err) {
    showToast('Failed to log out.', 'error');
  }
}

// Modal Toggle Utility
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.add('active');
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) modal.classList.remove('active');
}

// Auto verify auth on non-login pages
if (window.location.pathname !== '/login') {
  document.addEventListener('DOMContentLoaded', checkAuthSession);
}
