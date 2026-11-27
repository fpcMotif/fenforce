import type { Html } from '@effect/ui/html';

export const chevronDownIcon = <Msg>(h: Html.H<Msg>) =>
  h.svg
    .attrs({
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.75',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      width: '14',
      height: '14',
      'aria-hidden': 'true',
    })
    .children(h.path.attr('d', 'M4 6l4 4 4-4'));

export const checkIcon = <Msg>(h: Html.H<Msg>) =>
  h.svg
    .attrs({
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '2',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      width: '14',
      height: '14',
      'aria-hidden': 'true',
    })
    .children(h.path.attr('d', 'M3.5 8.5l3 3 6-7'));

export const closeIcon = <Msg>(h: Html.H<Msg>) =>
  h.svg
    .attrs({
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.75',
      'stroke-linecap': 'round',
      width: '14',
      height: '14',
      'aria-hidden': 'true',
    })
    .children(h.path.attr('d', 'M4 4l8 8'), h.path.attr('d', 'M12 4l-8 8'));

export const alertIcon = <Msg>(h: Html.H<Msg>) =>
  h.svg
    .attrs({
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': '1.75',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      width: '16',
      height: '16',
      'aria-hidden': 'true',
    })
    .children(
      h.path.attr('d', 'M8 2.5L14 13H2L8 2.5z'),
      h.path.attr('d', 'M8 6.5v3'),
      h.path.attr('d', 'M8 11.25h.01'),
    );
