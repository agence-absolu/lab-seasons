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

// Les découpages de texte attendent les polices, sinon les lignes sont fausses.
const fontsReady = document.fonts.ready;
fontsReady.then(() => root.classList.remove('is-loading'));

// Vidéos d'ambiance (sections empilées) : lecture seulement à l'écran. En
// mode scène, c'est la scène qui s'en charge ; sans mouvement, elles restent
// sur leur image d'attente.
function playInView(root) {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(({ isIntersecting, target }) => {
      if (isIntersecting) target.play().catch(() => {});
      else target.pause();
    });
  });
  root.querySelectorAll('video[data-autoplay]').forEach((video) => observer.observe(video));
  return () => observer.disconnect();
}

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
    // Le titre entre pendant la mise en place du bandeau, au plus tôt à 1 s
    // (1,4 s en mode scène : il sort du bandeau, qui doit être presque formé).
    const title = heroTitle(hero, { staged });
    if (intro.progress() < 1) intro.add(title, Math.max(intro.time() + 0.05, staged ? 1.4 : 1));

    cleanup = staged
      ? createStage(stage, { lenis, onCalendarMonth: showCalendarMonth })
      : (revealOnScroll(stage), playInView(stage));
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
