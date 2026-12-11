/**
 * Galerie des douze mois : une carte active, élargie. Ouverte par défaut sur
 * le mois en cours ; survol à la souris, flèches, clic (tactile, clavier).
 */
export function createMonths(section) {
  const list = section.querySelector('[data-months]');
  const items = [...list.children];
  let active = -1;

  function set(index, { scroll = true } = {}) {
    active = (index + items.length) % items.length;
    items.forEach((item, i) => {
      const on = i === active;
      item.classList.toggle('is-active', on);
      item.querySelector('button').setAttribute('aria-pressed', String(on));
    });

    // Sur petit écran, la frise défile : on y ramène la carte active.
    if (scroll && list.scrollWidth > list.clientWidth) {
      const item = items[active];
      list.scrollTo({
        behavior: 'smooth',
        left: item.offsetLeft - (list.clientWidth - item.offsetWidth) / 2,
      });
    }
  }

  // À la souris, la carte s'ouvre au survol, après un court temps de pose :
  // traverser la frise ne fait pas battre toutes les cartes au passage.
  let hover = 0;
  items.forEach((item, i) => {
    const button = item.querySelector('button');
    button.addEventListener('click', () => set(i));
    button.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || i === active) return;
      clearTimeout(hover);
      hover = setTimeout(() => set(i, { scroll: false }), 100);
    });
    button.addEventListener('pointerleave', () => clearTimeout(hover));
  });
  section.querySelector('[data-months-prev]').addEventListener('click', () => set(active - 1));
  section.querySelector('[data-months-next]').addEventListener('click', () => set(active + 1));

  set(new Date().getMonth(), { scroll: false });

  return { set };
}
