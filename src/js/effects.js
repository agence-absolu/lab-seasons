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
  const { chars, masks, words } = split;
  // Le masque d'une ligne a la hauteur de son interligne : quand celui-ci est
  // plus serré que le corps (printemps : 98 pour 122), il coupait les
  // jambages (« p »). On le prolonge vers le bas sans décaler la ligne
  // suivante.
  masks.forEach((mask) => {
    mask.style.paddingBottom = '0.3em';
    mask.style.marginBottom = '-0.3em';
  });
  // Chaque variante part d'un état posé tout de suite, hors timeline : la
  // timeline de la scène, pilotée au scroll, ramenait sinon les lettres à
  // leur place finale tant que le titre n'avait pas commencé (titre visible
  // à l'arrivée de la section, puis masqué d'un coup pour entrer).
  const tl = gsap.timeline();
  const enter = (from, to) => {
    gsap.set(chars, from);
    return tl.fromTo(chars, from, { ...to, immediateRender: false });
  };

  switch (variant) {
    case 'rise':
      // 150 % : la lettre part sous le masque prolongé, jambages compris.
      // Masques ouverts une fois les lettres arrivées : ils rognaient l'ombre
      // portée du titre au bord de chaque ligne ; refermés dès qu'elles
      // repartent (retour en arrière dans la page).
      enter({ yPercent: 150 }, {
        duration: 1,
        ease: 'expo.out',
        // (SplitText pose overflow: clip en ligne : le vider supprimait le
        // muret derrière lequel les lettres montent.)
        onUpdate() {
          const overflow = this.progress() === 1 ? 'visible' : 'clip';
          masks.forEach((mask) => { mask.style.overflow = overflow; });
        },
        stagger: 0.025,
        yPercent: 0,
      });
      break;
    case 'fold':
      gsap.set(words, { perspective: 600 });
      gsap.set(chars, { transformOrigin: '50% 0%' });
      enter({ opacity: 0, rotationX: -100, yPercent: 30 }, {
        duration: 1,
        ease: 'power3.out',
        opacity: 1,
        rotationX: 0,
        stagger: 0.02,
        yPercent: 0,
      });
      break;
    case 'bloom':
      enter({ filter: 'blur(14px)', opacity: 0, scale: 1.6 }, {
        duration: 1,
        ease: 'power2.out',
        filter: 'blur(0px)',
        opacity: 1,
        scale: 1,
        stagger: { each: 0.035, from: 'random' },
        // Le flou retiré une fois les lettres écloses : même à 0, Safari
        // découpe l'ombre portée du titre au bord de chaque lettre.
        onComplete: () => chars.forEach((char) => { char.style.filter = ''; }),
      });
      break;
    case 'scatter': {
      // Tirages faits une fois : le départ posé et la timeline les partagent.
      const rotation = chars.map(() => gsap.utils.random(-25, 25));
      const yPercent = chars.map(() => gsap.utils.random(-90, 90));
      enter({ opacity: 0, rotation: (i) => rotation[i], yPercent: (i) => yPercent[i] }, {
        duration: 1,
        ease: 'power3.out',
        opacity: 1,
        rotation: 0,
        stagger: { each: 0.025, from: 'random' },
        yPercent: 0,
      });
      break;
    }
    default:
      enter({ opacity: 0 }, { duration: 1, opacity: 1, stagger: 0.02 });
  }

  return tl;
}

/**
 * Ouverture des fenêtres photo à l'iris, la forme finale respectée dès le
 * départ (jamais de cercle qui deviendrait rectangle) :
 * - inset : la fenêtre grandit depuis son centre, aux proportions de son
 *   cadre ; une arche garde son haut en demi-cercle à chaque instant ;
 * - corner : même principe, depuis le coin bas gauche ;
 * - inset-x : volets qui s'écartent à l'horizontale (bandeaux).
 * La photo reste immobile : seul le masque s'anime.
 */
function windowMask(figure, p, fromCorner = false, arch = false) {
  // Depuis le coin bas gauche : seuls les bords haut et droit bougent.
  const k = fromCorner ? 1 - p / 100 : 1 - (2 * p) / 100; // part ouverte
  const box = fromCorner ? `${p}% ${p}% 0% 0%` : `${p}%`;
  if (arch) {
    // Rayon = moitié de la largeur ouverte : demi-cercle au sommet.
    const r = (figure.offsetWidth * k) / 2;
    return `inset(${box} round ${r}px ${r}px 0 0)`;
  }
  if (figure.classList.contains('Window--corner')) {
    // Angle haut droit seul, rayon = plus petit côté ouvert.
    const r = Math.min(figure.offsetWidth, figure.offsetHeight) * k;
    return `inset(${box} round 0 ${r}px 0 0)`;
  }
  return `inset(${box})`;
}

export function windowOpen(figure, mode = figure.dataset.window) {
  if (mode === 'inset-x') {
    return gsap.timeline().fromTo(
      figure,
      { clipPath: 'inset(0% 50% 0% 50%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 1, ease: 'power3.inOut', immediateRender: true },
      0,
    );
  }

  // corner : la fenêtre grandit depuis son coin bas gauche.
  const fromCorner = mode === 'corner';
  // Arche : classe Window--arch, ou arrondi CSS en demi-cercle (mois du
  // calendrier).
  const arch = figure.classList.contains('Window--arch')
    || parseFloat(getComputedStyle(figure).borderTopLeftRadius) >= figure.offsetWidth / 2;
  const state = { p: fromCorner ? 100 : 50 };
  const render = () => { figure.style.clipPath = windowMask(figure, state.p, fromCorner, arch); };
  render();
  return gsap.timeline().to(state, { duration: 1, ease: 'power3.inOut', onUpdate: render, p: 0 }, 0);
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

/**
 * Le voilier de l'ouverture, tourné vers le large, glisse vers la droite
 * jusqu'à sortir du bandeau en tanguant à peine. Transformations seulement
 * (pas de « left ») : le mouvement reste fluide, au sous-pixel près.
 * Distances en largeurs de bateau : il part 2 largeurs en deçà de sa place
 * dans la photo et file au-delà du bord droit du bandeau (plein écran :
 * 87,5 % → 96,25 % du plan ; empilé : 78,6 % → 100 %), à vitesse constante.
 */
export const BOAT_START = -200;

export function sailBoat(boat, staged) {
  return sail(boat, { from: BOAT_START, to: staged ? 280 : 700 });
}

/**
 * Traversée d'un voilier, en largeurs de bateau (xPercent) : vitesse
 * constante (largeurs par seconde × 100) et tangage léger tout du long.
 */
export function sail(boat, { from = 0, to, speed = 20 }) {
  const duration = (to - from) / speed;
  return gsap.timeline()
    .fromTo(boat, { xPercent: from }, { duration, ease: 'none', xPercent: to }, 0)
    .fromTo(boat, { rotation: -0.8 }, {
      duration: 2.4,
      ease: 'sine.inOut',
      repeat: Math.ceil(duration / 2.4),
      rotation: 0.8,
      transformOrigin: '50% 100%',
      yoyo: true,
    }, 0);
}
