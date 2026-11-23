/**
 * Direction of the next page transition, read by the view-transition CSS in index.css.
 * Call it in the onClick of a <Link viewTransition> just before navigating.
 */
export function setNavDirection(direction: 'forward' | 'back') {
  document.documentElement.dataset.navDirection = direction
}
