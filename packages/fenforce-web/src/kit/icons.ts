import type { View } from '@effect/ui';
import type { Html } from '@effect/ui/html';

const renderSvg = <Msg>(
  h: Html.H<Msg>,
  opts: { readonly size: string; readonly strokeWidth: string },
  ...children: readonly View.Input<Msg>[]
) =>
  h.svg
    .attrs({
      viewBox: '0 0 16 16',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': opts.strokeWidth,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      width: opts.size,
      height: opts.size,
      'aria-hidden': 'true',
    })
    .children(...children);

export const chevronDownIcon = <Msg>(h: Html.H<Msg>) =>
  renderSvg(
    h,
    { size: '14', strokeWidth: '1.75' },
    h.path.attr('d', 'M4 6l4 4 4-4'),
  );

export const checkIcon = <Msg>(h: Html.H<Msg>) =>
  renderSvg(
    h,
    { size: '14', strokeWidth: '2' },
    h.path.attr('d', 'M3.5 8.5l3 3 6-7'),
  );

export const closeIcon = <Msg>(h: Html.H<Msg>) =>
  renderSvg(
    h,
    { size: '14', strokeWidth: '1.75' },
    h.path.attr('d', 'M4 4l8 8'),
    h.path.attr('d', 'M12 4l-8 8'),
  );

export const alertIcon = <Msg>(h: Html.H<Msg>) =>
  renderSvg(
    h,
    { size: '16', strokeWidth: '1.75' },
    h.path.attr('d', 'M8 2.5L14 13H2L8 2.5z'),
    h.path.attr('d', 'M8 6.5v3'),
    h.path.attr('d', 'M8 11.25h.01'),
  );

export const searchIcon = <Msg>(h: Html.H<Msg>) =>
  renderSvg(
    h,
    { size: '14', strokeWidth: '1.75' },
    h.circle.attrs({ cx: '7', cy: '7', r: '4.5' }),
    h.path.attr('d', 'M10.5 10.5L14 14'),
  );

export const plusIcon = <Msg>(h: Html.H<Msg>) =>
  renderSvg(
    h,
    { size: '14', strokeWidth: '1.75' },
    h.path.attr('d', 'M8 3v10'),
    h.path.attr('d', 'M3 8h10'),
  );

export const trashIcon = <Msg>(h: Html.H<Msg>) =>
  renderSvg(
    h,
    { size: '14', strokeWidth: '1.75' },
    h.path.attr('d', 'M2.5 4h11'),
    h.path.attr('d', 'M6 4V2.5h4V4'),
    h.path.attr('d', 'M4.5 4l.75 9.5h5.5L11.5 4'),
  );

const renderSortIcon = <Msg>(h: Html.H<Msg>, arrowPath: string) =>
  renderSvg(
    h,
    { size: '14', strokeWidth: '1.75' },
    ...['M3 4h6', 'M3 8h4', 'M3 12h2', 'M11.5 4v8', arrowPath].map((d) =>
      h.path.attr('d', d),
    ),
  );

export const sortAscendingIcon = <Msg>(h: Html.H<Msg>) =>
  renderSortIcon(h, 'M9.5 6l2-2 2 2');

export const sortDescendingIcon = <Msg>(h: Html.H<Msg>) =>
  renderSortIcon(h, 'M9.5 10l2 2 2-2');
