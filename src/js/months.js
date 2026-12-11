/**
 * Galerie des douze mois : une carte active, élargie. Ouverte par défaut sur
 * le mois en cours ; flèches, clic (tactile, clavier).
 *
 * Grand écran : effet dock. Sous la souris, les cartes grossissent selon leur
 * distance au curseur (courbe en cloche), la plus proche jusqu'à la taille de
 * la carte ouverte ; la frise garde sa largeur. En quittant la frise, la
 * carte la plus proche du curseur reste ouverte.
 */

// Dimensions de maquette (cf. _calendar.scss) : carte ouverte, espace entre
// les cartes, largeur de la frise.
const OPEN = 261;
const GAP = 9;
const ROW = 1638;
// Étalement de la cloche, en cartes ; réactivité (constantes de temps, s).
const SPREAD = 1.2;
const FOLLOW = 0.09;
const SETTLE = 0.16;

export function createMonths(section) {
  const list = section.querySelector('[data-months]');
  const items = [...list.children];
  const count = items.length;
  const desktop = window.matchMedia('(min-width: 1024px)');
  let active = -1;

  // Ouvertures courantes et visées (0 à 1), une par carte.
  const open = new Array(count).fill(0);
  const target = new Array(count).fill(0);
  let pointer = null; // position du curseur, en cartes (0 = premier mois)
  let frame = 0;
  let last = 0;

  function aim() {
    for (let i = 0; i < count; i++) {
      target[i] = pointer === null
        ? Number(i === active)
        : Math.exp(-((i - pointer) ** 2) / (2 * SPREAD ** 2));
    }
  }

  // Largeurs : la carte la plus ouverte prend OPEN, les autres se partagent
  // le reste à proportion de leur ouverture, pour une frise de largeur fixe.
  function render() {
    const total = ROW - GAP * (count - 1);
    const sum = open.reduce((a, b) => a + b, 0);
    const base = (total - OPEN * sum) / (count - sum);
    items.forEach((item, i) => {
      item.style.setProperty('--o', open[i].toFixed(4));
      item.style.setProperty('--w', (base + (OPEN - base) * open[i]).toFixed(3));
    });
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const k = 1 - Math.exp(-dt / (pointer === null ? SETTLE : FOLLOW));
    let moving = false;
    for (let i = 0; i < count; i++) {
      const d = target[i] - open[i];
      open[i] = Math.abs(d) < 0.001 ? target[i] : open[i] + d * k;
      if (open[i] !== target[i]) moving = true;
    }
    render();
    frame = moving ? requestAnimationFrame(tick) : 0;
  }

  function animate() {
    aim();
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function snap() {
    for (let i = 0; i < count; i++) open[i] = Number(i === active);
    render();
  }

  function set(index, { scroll = true } = {}) {
    active = (index + count) % count;
    items.forEach((item, i) => {
      const on = i === active;
      item.classList.toggle('is-active', on);
      item.querySelector('button').setAttribute('aria-pressed', String(on));
    });
    if (desktop.matches) animate();

    // Sur petit écran, la frise défile : on y ramène la carte active.
    if (scroll && list.scrollWidth > list.clientWidth) {
      const item = items[active];
      list.scrollTo({
        behavior: 'smooth',
        left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2,
      });
    }
  }

  // Position du curseur rapportée à une frise régulière (et non aux cartes
  // déjà déformées) : la cloche suit la souris sans s'emballer.
  list.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse' || !desktop.matches) return;
    const box = list.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width;
    pointer = Math.min(Math.max(x * count - 0.5, 0), count - 1);
    animate();
  });
  list.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'mouse' || pointer === null) return;
    const nearest = Math.round(pointer);
    pointer = null;
    set(nearest, { scroll: false });
  });

  items.forEach((item, i) => item.querySelector('button').addEventListener('click', () => set(i)));
  section.querySelector('[data-months-prev]').addEventListener('click', () => set(active - 1));
  section.querySelector('[data-months-next]').addEventListener('click', () => set(active + 1));

  // Passage d'un format à l'autre : les variables en ligne ne valent qu'en
  // grand écran.
  desktop.addEventListener('change', () => {
    if (desktop.matches) snap();
    else items.forEach((item) => { item.style.removeProperty('--o'); item.style.removeProperty('--w'); });
  });

  set(new Date().getMonth(), { scroll: false });
  if (desktop.matches) snap();

  return { set };
}
