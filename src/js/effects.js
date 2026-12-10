import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';

// Effets réutilisés par la scène (timeline scrubée) et par le mode empilé
// (déclenchés à l'entrée dans l'écran). Chaque fonction renvoie une timeline
// que l'appelant place où il veut.

/**
 * Titres, façon « On-Scroll Typography Animations » (Codrops). Une variante
 * par chapitre, choisie selon le sens du texte :
 * - rise : les lettres sortent du sol (printemps, titre d'ouverture) ;
 * - fold : les lettres se déplient comme une page (éditorial) ;
 * - bloom : les lettres éclosent du flou (mimosa) ;
 * - scatter : les lettres arrivent en désordre, comme une fin d'été qui traîne.
 */
export function titleIn(el, variant = el.dataset.title) {
  // Titres composés de lignes positionnées (spans) : chaque ligne est
  // découpée à part, puis enchaînée avec un léger décalage.
  const parts = el.querySelectorAll(':scope > span');
  if (!parts.length) return charsIn(el, variant);

  // Le titre garde un nom lisible d'un seul tenant ; les morceaux découpés
  // sont masqués aux technologies d'assistance.
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  const tl = gsap.timeline();
  parts.forEach((part, i) => tl.add(charsIn(part, variant, 'hidden'), i * 0.18));
  return tl;
}

function charsIn(el, variant, aria = 'auto') {
  const split = SplitText.create(el, {
    aria,
    // Les lignes ne servent qu'au masque de la variante « rise ».
    type: variant === 'rise' ? 'lines,words,chars' : 'words,chars',
    mask: variant === 'rise' ? 'lines' : undefined,
  });
  const { chars, words } = split;
  const tl = gsap.timeline();

  switch (variant) {
    case 'rise':
      tl.from(chars, { duration: 1, ease: 'expo.out', stagger: 0.025, yPercent: 110 });
      break;
    case 'fold':
      gsap.set(words, { perspective: 600 });
      tl.from(chars, {
        duration: 1,
        ease: 'power3.out',
        opacity: 0,
        rotationX: -100,
        stagger: 0.02,
        transformOrigin: '50% 0%',
        yPercent: 30,
      });
      break;
    case 'bloom':
      tl.from(chars, {
        duration: 1,
        ease: 'power2.out',
        filter: 'blur(14px)',
        opacity: 0,
        scale: 1.6,
        stagger: { each: 0.035, from: 'random' },
      });
      break;
    case 'scatter':
      tl.from(chars, {
        duration: 1,
        ease: 'power3.out',
        opacity: 0,
        rotation: () => gsap.utils.random(-25, 25),
        stagger: { each: 0.025, from: 'random' },
        yPercent: () => gsap.utils.random(-90, 90),
      });
      break;
    default:
      tl.from(chars, { duration: 1, opacity: 0, stagger: 0.02 });
  }

  return tl;
}

/**
 * Ouverture des fenêtres photo, toujours rectangulaire (pas de cercle qui
 * deviendrait rectangle) :
 * - inset : la fenêtre s'ouvre depuis son centre, dans les deux sens ;
 * - inset-x : volets qui s'écartent à l'horizontale (bandeaux).
 * Les arches gardent leur forme : leur arrondi (border-radius) découpe
 * l'ouverture.
 */
const WINDOW_FROM = {
  inset: 'inset(50% 50% 50% 50%)',
  'inset-x': 'inset(0% 50% 0% 50%)',
};
const WINDOW_TO = {
  inset: 'inset(0% 0% 0% 0%)',
  'inset-x': 'inset(0% 0% 0% 0%)',
};

// La photo reste immobile : seul le masque s'anime.
export function windowOpen(figure, mode = figure.dataset.window) {
  return gsap
    .timeline()
    .fromTo(
      figure,
      { clipPath: WINDOW_FROM[mode] },
      { clipPath: WINDOW_TO[mode], duration: 1, ease: 'power3.inOut', immediateRender: true },
      0,
    );
}

/**
 * Paragraphe qui s'éclaire mot à mot, façon « On-Scroll Text Highlight ».
 * Prévu pour être scrubé : la lecture suit le scroll.
 */
export function highlight(el) {
  const { words } = SplitText.create(el, { type: 'words' });
  return gsap
    .timeline()
    .fromTo(words, { opacity: 0.15 }, { duration: 1, ease: 'none', opacity: 1, stagger: 0.08 });
}
