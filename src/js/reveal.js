import { gsap } from 'gsap';
import { highlight, sailBoat, titleIn, windowOpen } from './effects.js';
import { HERO_BAND } from './stage.js';

const FULL = 'inset(0% 0% 0% 0%)';
// Descente finale de la photo (en % de sa hauteur) : 220 u sur 870, pour
// garder la corniche et le voilier dans le bandeau.
const HERO_SHIFT = 25.3;

/**
 * Arrivée sur la page, lancée dès que la photo d'ouverture est décodée (sans
 * attendre les polices ni le scroll). Le visuel ne bouge pas, seul son masque
 * s'anime en reculant ; les branches entrent par les angles du cadre.
 * - Mode scène : masque du plein écran vers le bandeau de la maquette.
 * - Mode empilé : masque ouvert depuis le centre du bandeau.
 */
export function heroIntro(hero, { staged }) {
  const photo = hero.querySelector('[data-hero-photo]');
  const img = photo.querySelector('img');
  const plan = photo.querySelector('[data-hero-plan]');
  const boat = photo.querySelector('.Hero-bateau');
  const tl = gsap.timeline({ paused: true });

  // Le masque (sur le cadre, fixe) se resserre pendant que la caméra recule :
  // la photo dézoome et descend pour cadrer dans le bandeau la corniche, sa
  // tour et le voilier.
  tl.fromTo(
    photo,
    { clipPath: staged ? FULL : 'inset(50% 50% 50% 50%)' },
    { clipPath: staged ? HERO_BAND : FULL, duration: 1.8, ease: 'power3.inOut' },
    0,
  )
    .fromTo(plan, { scale: 1.3, yPercent: 0 }, {
      duration: 1.8,
      ease: 'power3.inOut',
      scale: 1,
      yPercent: staged ? HERO_SHIFT : 0,
    }, 0)
    // Les branches, au premier plan, entrent par les angles du cadre comme si
    // le recul de la caméra les y faisait apparaître : elles partent hors
    // champ, plus grandes, et glissent plus vite que la photo (parallaxe).
    // (Masquées au chargement par le CSS, elles redeviennent visibles ici.)
    .set(hero.querySelectorAll('.Hero-pin, .Hero-pinFlou'), { visibility: 'visible' }, 0)
    .fromTo(hero.querySelector('.Hero-pin'), { scale: 1.5, xPercent: -45, yPercent: -60 }, {
      duration: 1.8,
      ease: 'power3.inOut',
      scale: 1,
      xPercent: 0,
      yPercent: 0,
    }, 0)
    .fromTo(hero.querySelector('.Hero-pinFlou'), { scale: 1.6, xPercent: -50, yPercent: 60 }, {
      duration: 1.8,
      ease: 'power3.inOut',
      scale: 1,
      xPercent: 0,
      yPercent: 0,
    }, 0);

  // Le voilier prend le vent une fois le bandeau en place (cf. sailBoat ;
  // la scène le relance quand on revient sur l'ouverture).
  tl.add(sailBoat(boat, staged), 1.6);

  // Le lien « Découvrir les saisons » entre avec le titre (cf. heroTitle).
  gsap.set(hero.querySelector('.Hero-cta'), { autoAlpha: 0 });

  img.decode().catch(() => {}).then(() => tl.play());
  return tl;
}

/** Titre d'ouverture : à jouer une fois les polices chargées (découpage). */
export function heroTitle(hero) {
  const title = titleIn(hero.querySelector('h1'), 'rise');
  // Le lien prend la suite de « toute l'année », comme une lettre de plus :
  // il monte juste après la dernière (chaque lettre dure 1 s).
  const tl = gsap.timeline().add(title, 0);
  tl.fromTo(hero.querySelector('.Hero-cta'), { autoAlpha: 0, y: 20 }, {
    autoAlpha: 1, duration: 1, ease: 'expo.out', y: 0,
  }, Math.max(0, title.duration() - 1) + 0.05);
  return tl.timeScale(0.8);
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
  // Fenêtres des mois ouvertes à l'iris comme celles des chapitres, en
  // cascade ; masque retiré ensuite (son rayon, en pixels, ne suivrait pas
  // l'élargissement de la carte choisie).
  const windows = [...section.querySelectorAll('.Month-window')];
  const windowsIn = gsap.timeline();
  windows.forEach((win, i) => windowsIn.add(windowOpen(win, 'inset').timeScale(1 / 1.2), i * 0.06));
  windowsIn.set(windows, { clearProps: 'clipPath' });
  gsap.timeline({ scrollTrigger: trigger })
    .add(titleIn(section.querySelector('[data-title]')), 0)
    .from(section.querySelector('.Calendar-text'), { duration: 1, ease: 'expo.out', opacity: 0, x: 40 }, 0.3)
    .add(windowsIn, 0.2)
    .from(section.querySelectorAll('.Month-label'), { duration: 0.8, opacity: 0, stagger: 0.06, y: 12 }, 0.6);
}
