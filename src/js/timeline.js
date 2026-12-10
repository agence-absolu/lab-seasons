import { gsap } from 'gsap';
import { MOMENTS, coversMonth, periodToInset } from './moments.js';

/**
 * Frise des mois. Les mois restent fixes ; au changement de chapitre, les
 * deux segments glissent vers la ou les nouvelles périodes (position,
 * largeur, opacité — comme le Smart Animate du prototype).
 */
export function createTimeline(nav, { onMonth }) {
  const label = nav.querySelector('[data-timeline-label]');
  const months = [...nav.querySelectorAll('[data-month]')];
  const segments = [...nav.querySelectorAll('[data-segment]')];
  let current = null;

  function set(momentKey, { immediate = false } = {}) {
    if (momentKey === current) return;
    current = momentKey;

    const { label: text, periods } = MOMENTS[momentKey];
    label.textContent = text;

    months.forEach((button, month) => {
      const active = coversMonth(momentKey, month);
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });

    segments.forEach((segment, i) => {
      const period = periods[i];
      const duration = immediate ? 0 : 0.8;
      if (!period) {
        gsap.to(segment, { duration: duration / 2, opacity: 0, overwrite: true });
        return;
      }
      const { left, right } = periodToInset(period);
      gsap.to(segment, {
        duration,
        ease: 'expo.inOut',
        left: `${left}%`,
        opacity: 1,
        overwrite: true,
        right: `${right}%`,
      });
    });
  }

  const onClick = (event) => {
    const button = event.target.closest('[data-month]');
    if (button) onMonth(Number(button.dataset.month));
  };
  nav.addEventListener('click', onClick);

  return {
    set,
    destroy: () => nav.removeEventListener('click', onClick),
  };
}
