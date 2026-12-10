import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import './styles/main.scss';
import { createMonths } from './js/months.js';
import { heroIntro, heroTitle, revealCalendar, revealOnScroll } from './js/reveal.js';
import { createStage } from './js/stage.js';

gsap.registerPlugin(ScrollTrigger, SplitText);

// Mode scène : grand écran en paysage, mouvement autorisé. Sinon, sections
// empilées (avec animations d'entrée, sauf mouvement réduit). La même requête
// est posée dans <head> pour fixer le mode avant le premier rendu.
const STAGED = '(min-width: 1024px) and (min-aspect-ratio: 13/10) and (prefers-reduced-motion: no-preference)';
const MOTION = '(prefers-reduced-motion: no-preference)';

const root = document.documentElement;
const stage = document.querySelector('[data-stage]');
const hero = stage.querySelector('.Scene--hero');
const calendar = document.querySelector('#calendrier');
const months = createMonths(calendar);
let lenis = null;

function scrollToCalendar() {
  if (lenis) lenis.scrollTo(calendar, { duration: 2 });
  else calendar.scrollIntoView();
  calendar.focus({ preventScroll: true });
}

// Mois sans chapitre dédié : on descend à la galerie, ouverte sur ce mois.
function showCalendarMonth(month) {
  months.set(month);
  scrollToCalendar();
}

// Liens vers le calendrier (lien d'évitement compris) : on y déplace aussi le focus.
document.addEventListener('click', (event) => {
  const link = event.target.closest('a[href="#calendrier"]');
  if (!link) return;
  event.preventDefault();
  scrollToCalendar();
});

// Vidéos d'ambiance : pas de lecture automatique si l'on préfère moins de
// mouvement (l'image d'attente reste affichée).
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('video[data-autoplay]').forEach((video) => {
    video.removeAttribute('autoplay');
    video.pause();
  });
}

// Les découpages de texte attendent les polices, sinon les lignes sont fausses.
const fontsReady = document.fonts.ready;
fontsReady.then(() => root.classList.remove('is-loading'));

gsap.matchMedia().add({ motion: MOTION, staged: STAGED }, (context) => {
  const { motion, staged } = context.conditions;
  root.classList.toggle('is-staged', staged);
  if (!motion) return undefined;

  // Défilement doux, synchronisé avec ScrollTrigger.
  lenis = new Lenis({ anchors: true, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (time) => lenis.raf(time * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);

  // Le visuel d'ouverture part sans attendre les polices. Scroll bloqué le
  // temps qu'il se mette en place : la timeline de la scène reprend son
  // masque là où l'intro le laisse.
  lenis.stop();
  const intro = heroIntro(hero, { staged });
  intro.call(() => lenis?.start(), null, 2.4);

  let cleanup = null;
  let reverted = false;
  fontsReady.then(() => context.add(() => {
    if (reverted) return;
    // Le titre entre pendant la mise en place du bandeau, au plus tôt à 1 s.
    const title = heroTitle(hero);
    if (intro.progress() < 1) intro.add(title, Math.max(intro.time() + 0.05, 1));

    cleanup = staged
      ? createStage(stage, { lenis, onCalendarMonth: showCalendarMonth })
      : (revealOnScroll(stage), null);
    revealCalendar(calendar);
  }));

  return () => {
    reverted = true;
    cleanup?.();
    gsap.ticker.remove(raf);
    lenis.destroy();
    lenis = null;
    root.classList.remove('is-staged');
  };
});
