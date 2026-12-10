import { gsap } from 'gsap';
import { highlight, titleIn, windowOpen } from './effects.js';
import { HERO_BAND } from './stage.js';

const FULL = 'inset(0% 0% 0% 0%)';

/**
 * Arrivée sur la page, lancée dès que la photo d'ouverture est décodée (sans
 * attendre les polices ni le scroll). Le visuel ne bouge pas, seul son masque
 * s'anime ; les branches apparaissent en fondu en cours de route.
 * - Mode scène : masque du plein écran vers le bandeau de la maquette.
 * - Mode empilé : masque ouvert depuis le centre du bandeau.
 */
export function heroIntro(hero, { staged }) {
  const img = hero.querySelector('[data-hero-photo] img');
  const tl = gsap.timeline({ paused: true });

  tl.fromTo(
    img,
    { clipPath: staged ? FULL : 'inset(50% 50% 50% 50%)' },
    { clipPath: staged ? HERO_BAND : FULL, duration: 1.8, ease: 'power3.inOut' },
    0,
  )
    // Les branches attendent que le masque ait bien entamé sa course.
    .fromTo(hero.querySelectorAll('.Hero-pin, .Hero-pinFlou'), { autoAlpha: 0 }, {
      autoAlpha: 1,
      duration: 1.4,
      ease: 'power1.out',
    }, 0.8)
    .from(hero.querySelectorAll('.ScrollHint, .Hero-cta'), {
      duration: 1,
      ease: 'expo.out',
      opacity: 0,
      stagger: 0.15,
      y: 20,
    }, 1.6);

  img.decode().catch(() => {}).then(() => tl.play());
  return tl;
}

/** Titre d'ouverture : à jouer une fois les polices chargées (découpage). */
export function heroTitle(hero) {
  return titleIn(hero.querySelector('h1'), 'rise').timeScale(0.8);
}

/**
 * Mode empilé : chaque chapitre se révèle à son entrée dans l'écran, avec
 * les mêmes effets que la scène.
 */
export function revealOnScroll(root) {
  root.querySelectorAll('[data-window]').forEach((figure) => {
    gsap.timeline({ scrollTrigger: { start: 'top 85%', trigger: figure } }).add(windowOpen(figure));
  });
  root.querySelectorAll('[data-title]').forEach((title) => {
    gsap.timeline({ scrollTrigger: { start: 'top 85%', trigger: title } }).add(titleIn(title));
  });
  root.querySelectorAll('[data-highlight]').forEach((text) => {
    gsap.timeline({
      scrollTrigger: { end: 'bottom 55%', scrub: true, start: 'top 85%', trigger: text },
    }).add(highlight(text));
  });
}

/**
 * Calendrier final (tous modes animés) : titre déplié, fenêtres des mois
 * ouvertes en cascade, comme des volets qui se lèvent.
 */
export function revealCalendar(section) {
  const trigger = { start: 'top 70%', trigger: section };
  gsap.timeline({ scrollTrigger: trigger })
    .add(titleIn(section.querySelector('[data-title]')), 0)
    .from(section.querySelector('.Calendar-text'), { duration: 1, ease: 'expo.out', opacity: 0, x: 40 }, 0.3)
    .fromTo(
      section.querySelectorAll('.Month-window'),
      { clipPath: 'inset(100% 0% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2, ease: 'expo.inOut', stagger: 0.06 },
      0.2,
    )
    .from(section.querySelectorAll('.Month-label'), { duration: 0.8, opacity: 0, stagger: 0.06, y: 12 }, 0.6);
}
