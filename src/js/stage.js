import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { BOAT_START, highlight, sail, sailBoat, titleIn, windowOpen } from './effects.js';
import { coversMonth } from './moments.js';
import { createTimeline } from './timeline.js';

// Durées en unités de timeline (le scroll les étire, cf. SCROLL_PER_UNIT).
const MOVE = 1.4; // passage d'un chapitre au suivant
const HOLD = 0.8; // temps de lecture d'un chapitre
const CLOSE = 0.8; // sortie de l'ouverture
const HERO_OVERLAP = 0.35; // part de la sortie jouée avant l'entrée de la section 2
const SCROLL_PER_UNIT = 0.85; // hauteur d'écran parcourue par unité
const SUMMER_BOAT = { from: 360, speed: 24, to: 1140 }; // en largeurs de bateau (%)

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
      // Logo et menu : encre propre au chapitre si précisée (printemps : texte
      // crème sur la terre, mais logo noir sur le ciel).
      header: (style.getPropertyValue('--scene-header') || style.getPropertyValue('--scene-ink')).trim(),
      // Frise des mois : de même (été : blanche sur les oyats et le sable).
      timeline: (style.getPropertyValue('--scene-timeline') || style.getPropertyValue('--scene-ink')).trim(),
    };
  });
  const layers = (scene) => scene.querySelectorAll('[data-depth]');

  // Fond et encre (logo, menu) animés sur deux éléments non épinglés : sur
  // l'élément épinglé, ScrollTrigger rétablit ses styles en ligne à chaque
  // recalcul et les couleurs repartaient à vide.
  const backdrop = stage.querySelector('.Stage-backdrop');
  const header = stage.querySelector('.Header');
  gsap.set(backdrop, { backgroundColor: colors[0].bg });
  // La frise des mois n'apparaît qu'à partir du troisième chapitre (mimosa) ;
  // elle prend, comme l'en-tête, l'encre du chapitre affiché.
  const nav = stage.querySelector('[data-timeline]');
  gsap.set(header, { color: colors[0].header });
  gsap.set(nav, { color: colors[0].timeline });
  gsap.set(nav, { autoAlpha: 0, yPercent: 100 });
  gsap.set(scenes.slice(1), { autoAlpha: 0 });
  // La deuxième section n'est masquée que par visibility (opacité laissée à
  // 1) : ses brins de lavande, forcés visibles, restent affichés pendant leur
  // sortie vers le bas même une fois la section masquée (cf. plus bas).
  gsap.set(scenes[1], { opacity: 1 });

  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  // Brins de lavande de la deuxième section (apparition unique).
  const flowers = stage.querySelectorAll('.Ile-lavandeFloue, .Ile-lavande');
  let flowersUp = false;
  let flowersAt = Infinity;
  let flowersOutAt = Infinity;
  let flowersLeaveAt = Infinity;
  // Instants où la frise bascule d'un chapitre au suivant (mi-transition).
  const switches = [];
  // Animations déclenchées (non scrubées) : jouées en dépassant leur instant,
  // rembobinées en repassant en deçà.
  const cues = [];
  const videos = [...stage.querySelectorAll('video[data-autoplay]')];
  // Voiliers d'un chapitre (été) : partent à l'arrivée de la section, revenus
  // à leur place quand on la quitte en remontant.
  const sailors = [];

  // 1. Sortie de l'ouverture : le bandeau, l'élément flou, la branche et le
  //    lien partent vers la gauche, chacun à sa vitesse (data-depth,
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
    // Le lien reste visible : il part vers la gauche avec le visuel, à sa
    // propre vitesse, plutôt que de s'effacer.
    .fromTo(hero.querySelector('.Hero-cta'), { x: 0 }, {
      duration: CLOSE,
      ease: 'power2.in',
      immediateRender: false,
      x: (i, el) => -vw() * depth(el),
    }, closeAt);

  // 2. Passages d'un chapitre au suivant.
  for (let to = 1; to < scenes.length; to += 1) {
    const from = to - 1;
    const scene = scenes[to];
    // La deuxième section entre avant la fin de la sortie de l'ouverture.
    const at = from === 0 ? closeAt + CLOSE * HERO_OVERLAP : tl.duration();

    if (from === 1) {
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
    // Sortie à gauche. La lavande de mer de la deuxième section n'y participe
    // pas : elle repart vers le bas, comme elle est venue (cf. plus bas).
    if (from > 0) {
      tl.to([...layers(scenes[from])].filter((el) => !el.matches('.Ile-lavande, .Ile-lavandeFloue')), {
        duration: MOVE,
        ease: 'power2.inOut',
        x: (i, el) => -vw() * depth(el),
      }, at);
    }
    if (from === 1) flowersLeaveAt = at;

    // Fond et encre (logo, menu) du chapitre suivant.
    tl.fromTo(backdrop, { backgroundColor: colors[from].bg }, {
      backgroundColor: colors[to].bg,
      duration: MOVE * 0.6,
      immediateRender: false,
    }, at + MOVE * 0.2)
      .fromTo(header, { color: colors[from].header }, {
        color: colors[to].header,
        duration: MOVE * 0.6,
        immediateRender: false,
      }, at + MOVE * 0.2)
      .fromTo(nav, { color: colors[from].timeline }, {
        color: colors[to].timeline,
        duration: MOVE * 0.6,
        immediateRender: false,
      }, at + MOVE * 0.2);

    tl.set(scene, { autoAlpha: 1 }, at);

    if (to === 1) {
      // Deuxième section : les photos ne glissent pas, leurs fenêtres
      // s'ouvrent l'une après l'autre (vague, dune, sel : ordre du HTML) et le titre se déplie. Les brins de
      // lavande, au premier plan, montent de bas en haut.
      // La vague (première) a une course plus courte : au scroll vers le haut,
      // elle se referme un peu plus vite que les autres.
      scene.querySelectorAll('[data-window]').forEach((figure, i) => {
        const length = i === 0 ? MOVE * 0.45 : MOVE * 0.6;
        tl.add(windowOpen(figure).timeScale(1 / length), at + MOVE * i * 0.2);
      });
      scene.querySelectorAll('[data-title]').forEach((title) => {
        tl.add(titleIn(title).timeScale(1 / (MOVE * 0.5)), at + MOVE * 0.3);
      });
      // Rangés sous l'écran et toujours visibles : hors champ, inutile de
      // les masquer, et la section peut disparaître sans les couper net.
      gsap.set(flowers, { visibility: 'visible', yPercent: 100 });
      // En même temps que la dune (2e fenêtre, ouverte de 0,2 à 0,8 × MOVE).
      flowersAt = at + MOVE * 0.2;
      flowersOutAt = at + MOVE; // section en place
    } else {
      // Entrée par la droite, mêmes profondeurs ; les fenêtres s'ouvrent à
      // l'iris pendant l'arrivée, puis le titre. Une fenêtre qui s'ouvre
      // depuis son coin (vidéo du mimosa) ne glisse pas : elle est déjà calée
      // en bas à gauche, seul son masque s'anime.
      // Les calques qui entrent par un bord (data-enter : oyats de l'été)
      // restent hors champ pendant la transition et arrivent ensuite.
      const sliding = [...layers(scene)].filter((el) => el.dataset.window !== 'corner' && !el.dataset.enter);
      tl.fromTo(sliding, { x: (i, el) => vw() * depth(el) }, {
        duration: MOVE,
        ease: 'power2.inOut',
        immediateRender: false,
        x: 0,
      }, at);
      scene.querySelectorAll('[data-window]').forEach((figure, i) => {
        tl.add(windowOpen(figure).timeScale(1 / (MOVE * 0.6)), at + MOVE * (0.3 + i * 0.12));
      });
      const entering = scene.querySelectorAll('[data-enter]');
      const offside = (i, el) => (el.dataset.enter === 'left' ? -100 : 100);
      gsap.set(entering, { xPercent: offside });
      tl.fromTo(entering, { xPercent: offside }, {
        duration: MOVE * 0.6,
        ease: 'power2.out',
        immediateRender: false,
        stagger: MOVE * 0.1,
        xPercent: 0,
      }, at + MOVE * 0.8);
      scene.querySelectorAll('[data-title]').forEach((title) => {
        tl.add(titleIn(title).timeScale(1 / (MOVE * 0.5)), at + MOVE * 0.5);
      });
    }

    tl.set(scenes[from], { autoAlpha: 0 }, at + MOVE);
    tl.addLabel(`scene-${to}`, at + MOVE);
    switches.push(at + MOVE / 2);

    // Le paragraphe s'éclaire mot à mot, hors du scrub : l'animation se joue
    // d’elle-même (1,6 s) aux trois quarts de l’arrivée de la section, cf. cues.
    scene.querySelectorAll('[data-highlight]').forEach((text) => {
      const words = highlight(text).pause();
      words.timeScale(words.duration() / 1.6);
      cues.push({ time: at + MOVE * 0.75, tween: words, on: false });
    });

    // Le voilier de l'été file vers l'arche et passe derrière elle, puis
    // derrière les cabanes (jusqu'à 1150 sur le canevas, 11,4 largeurs de sa
    // place dans le visuel). Même allure que celui de l'ouverture (≈ 14,3 u/s,
    // soit 24 % de sa largeur par seconde) ; il part 3,6 largeurs plus à
    // droite pour atteindre l'arche en une dizaine de secondes.
    scene.querySelectorAll('.Ete-bateau').forEach((boat) => {
      gsap.set(boat, { xPercent: SUMMER_BOAT.from });
      sailors.push({ boat, on: false, run: null, time: at + MOVE * 0.75 });
    });

    // Temps de lecture.
    const hold = at + MOVE;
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

  // Brins de lavande, hors du scrub : présents tant que l'on est dans la
  // deuxième section, ils montent du bas de l'écran et y repartent.
  // - en descendant : ils montent quand la dune a presque fini de s'ouvrir
  //   (flowersAt) et redescendent dès le passage au mimosa (flowersLeaveAt) ;
  // - en remontant : ils remontent en revenant du mimosa et redescendent dès
  //   que l'on quitte la section en place (flowersOutAt), sans attendre le
  //   retard du scrub.
  // Le scroll réel compte en plus de la timeline : les rendus de mesure de
  // ScrollTrigger (chargement, redimensionnement) font parfois passer la
  // timeline par ces instants sans que l'on y soit.
  const scrollAt = (time) => trigger.start + (time / tl.duration()) * (trigger.end - trigger.start);
  const moveFlowers = (up) => {
    flowersUp = up;
    gsap.to(flowers, up
      ? { duration: 1.4, ease: 'power3.out', overwrite: true, stagger: 0.15, yPercent: 0 }
      : { duration: 0.8, ease: 'power2.in', overwrite: true, yPercent: 100 });
  };
  // Voilier : remis au départ une fois l'ouverture sortie (le visuel a fini
  // sa course), relancé dès qu'on y revient.
  const boat = hero.querySelector('.Hero-bateau');
  const heroOutAt = closeAt + CLOSE;
  let heroOut = false;
  let sailing = null;

  tl.eventCallback('onUpdate', () => {
    const scroll = trigger.scroll();
    const out = tl.time() >= heroOutAt && scroll >= scrollAt(heroOutAt);
    if (out !== heroOut) {
      heroOut = out;
      gsap.killTweensOf(boat);
      sailing?.kill();
      sailing = null;
      if (out) gsap.set(boat, { rotation: 0, xPercent: BOAT_START });
      else sailing = sailBoat(boat, true);
    }
    const leave = scrollAt(flowersLeaveAt);
    const want = trigger.direction > 0
      ? tl.time() >= flowersAt && scroll >= scrollAt(flowersAt) && scroll < leave
      : scroll >= scrollAt(flowersOutAt) && scroll < leave;
    if (want !== flowersUp) moveFlowers(want);

    // Vidéos d'ambiance : lues seulement quand leur section est affichée.
    videos.forEach((video) => {
      const shown = video.closest('[data-scene]').style.visibility !== 'hidden';
      if (shown && video.paused) video.play().catch(() => {});
      else if (!shown && !video.paused) video.pause();
    });

    sailors.forEach((sailor) => {
      const on = scroll >= scrollAt(sailor.time) && (sailor.on || tl.time() >= sailor.time);
      if (on === sailor.on) return;
      sailor.on = on;
      sailor.run?.kill();
      sailor.run = on ? sail(sailor.boat, SUMMER_BOAT) : null;
      if (!on) gsap.set(sailor.boat, { rotation: 0, xPercent: SUMMER_BOAT.from });
    });

    cues.forEach((cue) => {
      const on = scroll >= scrollAt(cue.time) && (cue.on || tl.time() >= cue.time);
      if (on === cue.on) return;
      cue.on = on;
      if (on) cue.tween.timeScale(Math.abs(cue.tween.timeScale())).play();
      else cue.tween.reverse();
    });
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
    sailing?.kill();
    sailors.forEach((sailor) => sailor.run?.kill());
    gsap.killTweensOf(flowers);
    cues.forEach((cue) => cue.tween.progress(0).kill());
    videos.forEach((video) => video.pause());
    gsap.set(flowers, { clearProps: 'transform,visibility' });
    timeline.destroy();
    stage.removeEventListener('click', onGoto);
  };
}
