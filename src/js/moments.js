// Moments de l'année, repris du composant Figma « Calendar / Navigation ».
// Chaque période est un intervalle de mois [début, fin], indexés de 0 à 11 ;
// un moment en compte deux au plus (deux segments indépendants dans la frise).
export const MOMENTS = {
  intro: { label: '', periods: [] },
  mimosa: { label: 'Le mimosa en fleur', periods: [[0, 2]] },
  primeurs: { label: 'Les pommes de terre nouvelles', periods: [[3, 5]] },
  septembre: { label: 'L’été n’est pas fini', periods: [[8, 8]] },
};

const MONTH_WIDTH = 100 / 12;
// Retrait du segment de part et d'autre de la période, comme dans la maquette.
const SEGMENT_INSET = 0.93;

/** Position d'une période sur le rail, en pourcentages (left / right). */
export function periodToInset([from, to]) {
  return {
    left: from * MONTH_WIDTH + SEGMENT_INSET,
    right: 100 - ((to + 1) * MONTH_WIDTH - SEGMENT_INSET),
  };
}

/** Le moment couvre-t-il ce mois ? */
export function coversMonth(momentKey, month) {
  return MOMENTS[momentKey].periods.some(([from, to]) => month >= from && month <= to);
}
