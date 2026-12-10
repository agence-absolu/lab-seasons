import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { highlight, titleIn, windowOpen } from './effects.js';
import { coversMonth } from './moments.js';
import { createTimeline } from './timeline.js';

// Durées en unités de timeline (le scroll les étire, cf. SCROLL_PER_UNIT).
const MOVE = 1.4; // passage d'un chapitre au suivant
const HOLD = 0.8; // temps de lecture d'un chapitre
const CLOSE = 0.8; // sortie de l'ouverture
const HERO_OVERLAP = 0.35; // part de la sortie jouée avant l'entrée de la section 2
const SCROLL_PER_UNIT = 0.85; // hauteur d'écran parcourue par unité

const depth = (el) => Number(el.dataset.depth) || 1;
const vw = () => window.innerWidth;

// Masque du visuel d'ouverture au repos : le bandeau de la maquette.
// Bandeau de la maquette : 308 → 618 u sur les 870 du canevas (positions
// du cadre 1672 × 941 ramenées à 1440, + 30 pour le centrage vertical).
export const HERO_BAND = 'inset(35.4% 3.75% 29% 3.75%)';

/**
 * Mode scène : la section est épinglée et les chapitres défilent
 * latéralement au scroll, chaque calque à sa propre vitesse (data-depth),
 * pendant que le fond et l'encre changent de couleur — le principe du
 * prototype Figma, en continu plutôt qu'au clavier.
 */
export function createStage(stage, { lenis, onCalendarMonth }) {
  const scenes = [...stage.querySelectorAll('[data-scene]')];
  const colors = scenes.map((scene) => {
    const style = getComputedStyle(scene);
    return {
      bg: style.getPropertyValue('--scene-bg').trim(),
      ink: style.getPropertyValue('--scene-ink').trim(),
    };
  });
  const layers = (scene) => scene.querySelectorAll('[data-depth]');

  // Fond et encre (logo, menu) animés sur deux éléments non épinglés : sur
  // l'élément épinglé, ScrollTrigger rétablit ses styles en ligne à chaque
  // recalcul et les couleurs repartaient à vide.
  const backdrop = stage.querySelector('.Stage-backdrop');
  const header = stage.querySelector('.Header');
  gsap.set(backdrop, { backgroundColor: colors[0].bg });
  gsap.set(header, { color: colors[0].ink });

  // La frise des mois n'apparaît qu'à partir du deuxième chapitre.
  const nav = stage.querySelector('[data-timeline]');
  gsap.set(nav, { autoAlpha: 0, yPercent: 100 });
  gsap.set(scenes.slice(1), { autoAlpha: 0 });

  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  // Brins de lavande de la deuxième section (apparition unique).
  const flowers = stage.querySelectorAll('.Ile-lavandeFloue, .Ile-lavande');
  let flowersShown = false;
  let flowersAt = Infinity;
  // Instants où la frise bascule d'un chapitre au suivant (mi-transition).
  const switches = [];

  // 1. Sortie de l'ouverture : le bandeau, l'élément flou et la branche
  //    partent vers la gauche, chacun à sa vitesse (data-depth,
  //    le premier plan plus vite), le titre s'en va par le haut et par le bas.
  const hero = scenes[0];
  const closeAt = HOLD / 2;
  tl.addLabel('scene-0', 0)
    // Le grand visuel part en premier, l'élément flou juste après ; la
    // branche part avec le visuel mais plus lentement.
    .fromTo([hero.querySelector('[data-hero-photo]'), hero.querySelector('.Hero-pinFlou')], { x: 0 }, {
      duration: CLOSE,
      ease: 'power2.in',
      immediateRender: false,
      stagger: CLOSE * 0.2,
      x: (i, el) => -vw() * depth(el),
    }, closeAt)
    .fromTo(hero.querySelector('.Hero-pin'), { x: 0 }, {
      duration: CLOSE * 1.6,
      ease: 'power2.in',
      immediateRender: false,
      x: (i, el) => -vw() * depth(el),
    }, closeAt)
    // Valeurs de départ explicites : l'intro anime encore ces éléments quand
    // ScrollTrigger calcule la timeline, il ne faut pas en hériter.
    .fromTo(hero.querySelector('[data-hero-line="1"]'), { yPercent: 0 }, {
      duration: CLOSE, ease: 'power2.in', immediateRender: false, yPercent: -260,
    }, closeAt)
    .fromTo(hero.querySelector('[data-hero-line="2"]'), { yPercent: 0 }, {
      duration: CLOSE, ease: 'power2.in', immediateRender: false, yPercent: 260,
    }, closeAt)
    .fromTo(hero.querySelectorAll('.ScrollHint, .Hero-cta'), { autoAlpha: 1 }, {
      autoAlpha: 0, duration: CLOSE * 0.5, immediateRender: false,
    }, closeAt);

  // 2. Passages d'un chapitre au suivant.
  for (let to = 1; to < scenes.length; to += 1) {
    const from = to - 1;
    const scene = scenes[to];
    // La deuxième section entre avant la fin de la sortie de l'ouverture.
    const at = from === 0 ? closeAt + CLOSE * HERO_OVERLAP : tl.duration();

    if (from === 0) {
      tl.fromTo(nav, { autoAlpha: 0, yPercent: 100 }, {
        autoAlpha: 1,
        duration: MOVE * 0.5,
        ease: 'power2.out',
        immediateRender: false,
        yPercent: 0,
      }, at + MOVE * 0.5);
    }

    // Sortie à gauche, chaque calque à sa vitesse (l'ouverture sort par
    // elle-même, cf. étape 1).
    if (from > 0) tl.to(layers(scenes[from]), {
      duration: MOVE,
      ease: 'power2.inOut',
      x: (i, el) => -vw() * depth(el),
    }, at);

    // Fond et encre (logo, menu) du chapitre suivant.
    tl.fromTo(backdrop, { backgroundColor: colors[from].bg }, {
      backgroundColor: colors[to].bg,
      duration: MOVE * 0.6,
      immediateRender: false,
    }, at + MOVE * 0.2)
      .fromTo(header, { color: colors[from].ink }, {
        color: colors[to].ink,
        duration: MOVE * 0.6,
        immediateRender: false,
      }, at + MOVE * 0.2);

    tl.set(scene, { autoAlpha: 1 }, at);

    if (to === 1) {
      // Deuxième section : les photos ne glissent pas, leurs fenêtres
      // s'ouvrent l'une après l'autre (vague, dune, sel : ordre du HTML) et le titre se déplie. Les brins de
      // lavande, au premier plan, montent de bas en haut.
      scene.querySelectorAll('[data-window]').forEach((figure, i) => {
        tl.add(windowOpen(figure).timeScale(1 / (MOVE * 0.6)), at + MOVE * i * 0.2);
      });
      scene.querySelectorAll('[data-title]').forEach((title) => {
        tl.add(titleIn(title).timeScale(1 / (MOVE * 0.5)), at + MOVE * 0.3);
      });
      // Hors du scrub : les brins montent une seule fois, au premier passage,
      // et restent en place si l'on remonte (cf. showFlowers).
      gsap.set(flowers, { yPercent: 100 });
      flowersAt = at + MOVE * 0.15;
    } else {
      // Entrée par la droite, mêmes profondeurs ; les fenêtres s'ouvrent à
      // l'iris pendant l'arrivée, puis le titre.
      tl.fromTo(layers(scene), { x: (i, el) => vw() * depth(el) }, {
        duration: MOVE,
        ease: 'power2.inOut',
        immediateRender: false,
        x: 0,
      }, at);
      scene.querySelectorAll('[data-window]').forEach((figure, i) => {
        tl.add(windowOpen(figure).timeScale(1 / (MOVE * 0.6)), at + MOVE * (0.3 + i * 0.12));
      });
      scene.querySelectorAll('[data-title]').forEach((title) => {
        tl.add(titleIn(title).timeScale(1 / (MOVE * 0.5)), at + MOVE * 0.5);
      });
    }

    tl.set(scenes[from], { autoAlpha: 0 }, at + MOVE);
    tl.addLabel(`scene-${to}`, at + MOVE);
    switches.push(at + MOVE / 2);

    // Temps de lecture : le paragraphe s'éclaire mot à mot.
    const hold = at + MOVE;
    scene.querySelectorAll('[data-highlight]').forEach((text) => {
      tl.add(highlight(text).timeScale(1 / (HOLD * 0.9)), hold);
    });
    tl.to({}, { duration: HOLD }, hold);
  }

  const trigger = ScrollTrigger.create({
    animation: tl,
    end: () => `+=${tl.duration() * window.innerHeight * SCROLL_PER_UNIT}`,
    invalidateOnRefresh: true,
    onUpdate: () => syncTimeline(),
    pin: true,
    scrub: 1,
    start: 'top top',
    trigger: stage,
  });

  // Montée des brins de lavande, une seule fois. Elle attend que la timeline
  // ait atteint son instant ET que le scroll réel l'ait dépassé : les rendus
  // de mesure de ScrollTrigger (chargement, redimensionnement) peuvent faire
  // passer la timeline par cet instant section invisible, et les brins
  // seraient alors déjà en place, d'un coup, à l'arrivée.
  tl.eventCallback('onUpdate', () => {
    if (flowersShown || tl.time() < flowersAt) return;
    const threshold = trigger.start + (flowersAt / tl.duration()) * (trigger.end - trigger.start);
    if (trigger.scroll() < threshold) return;
    flowersShown = true;
    gsap.fromTo(flowers, { yPercent: 100 }, { duration: 1.4, ease: 'power3.out', stagger: 0.15, yPercent: 0 });
  });

  // Frise des mois : chapitre courant, navigation au clic.
  const goTo = (index) => {
    lenis.scrollTo(trigger.labelToScroll(`scene-${index}`), { duration: 2 });
  };
  const timeline = createTimeline(nav, {
    onMonth: (month) => {
      const index = scenes.findIndex((scene) => coversMonth(scene.dataset.moment, month));
      if (index >= 0) goTo(index);
      else onCalendarMonth(month);
    },
  });

  function syncTimeline({ immediate = false } = {}) {
    const index = switches.filter((time) => tl.time() >= time).length;
    timeline.set(scenes[index].dataset.moment, { immediate });
  }
  syncTimeline({ immediate: true });

  // Liens internes vers un chapitre (« Découvrir les saisons »).
  const onGoto = (event) => {
    const link = event.target.closest('[data-goto]');
    if (!link) return;
    event.preventDefault();
    event.stopPropagation();
    goTo(Number(link.dataset.goto));
  };
  stage.addEventListener('click', onGoto);

  return () => {
    gsap.killTweensOf(flowers);
    gsap.set(flowers, { clearProps: 'transform' });
    timeline.destroy();
    stage.removeEventListener('click', onGoto);
  };
}
