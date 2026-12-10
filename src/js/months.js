/**
 * Galerie des douze mois : une carte active, élargie. Ouverte par défaut sur
 * le mois en cours ; flèches et clic pour naviguer.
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

  items.forEach((item, i) => item.querySelector('button').addEventListener('click', () => set(i)));
  section.querySelector('[data-months-prev]').addEventListener('click', () => set(active - 1));
  section.querySelector('[data-months-next]').addEventListener('click', () => set(active + 1));

  set(new Date().getMonth(), { scroll: false });

  return { set };
}
