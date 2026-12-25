import type { Stage } from './stage';

/** Keeps the panel above the keyboard, and the road above the panel. */
export function dock(panel: HTMLElement, stage: Stage) {
  const view = visualViewport!;
  const place = () => {
    // A panel too tall for what the keyboard leaves runs on under it
    const below = Math.max(0, Math.min(innerHeight - view.offsetTop - view.height, innerHeight - panel.offsetHeight));
    panel.style.bottom = `${below}px`;
    stage.cover = panel.offsetHeight && panel.offsetHeight + below;
    document.body.style.setProperty('--cover', `${stage.cover}px`);
    document.body.style.setProperty('--top', `${view.offsetTop}px`);
  };
  new ResizeObserver(place).observe(panel);
  view.addEventListener('resize', place);
  view.addEventListener('scroll', place);
}
