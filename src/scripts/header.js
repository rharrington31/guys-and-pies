// Shrinks the logo as the page scrolls away from the top. The sizes are in global.css.
const header = document.querySelector('.site-header');
const fit = () => header.style.setProperty('--shrink', Math.min(1, Math.max(0, scrollY / 36)));
header.classList.add('shrinks');
addEventListener('scroll', fit, { passive: true });
fit();
