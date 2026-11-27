import { Html } from '@effect/ui/html';
import { Function as Fn, Layer } from 'effect';

export const NoopHtmlHost: Layer.Layer<Html.Host> = Layer.succeed(Html.Host, {
  focus: Fn.constVoid,
  blur: Fn.constVoid,
  scrollIntoView: Fn.constVoid,
  measure: () => ({
    x: 0,
    y: 0,
    width: 120,
    height: 36,
    top: 0,
    right: 120,
    bottom: 36,
    left: 0,
  }),
  select: Fn.constVoid,
  requestSubmit: () => false,
  showPicker: () => false,
});
