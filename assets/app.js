export function toggleMenu(){
  const el = document.getElementById('mobileMenu');
  el.style.display = el.style.display === 'flex' ? 'none' : 'flex';
}
window.toggleMenu = toggleMenu;

const yearEl = document.getElementById('year');
if (yearEl) yearEl.textContent = new Date().getFullYear();
