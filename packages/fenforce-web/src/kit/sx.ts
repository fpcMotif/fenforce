import * as stylex from '@stylexjs/stylex';

export type StyleInput = stylex.StyleXArray<
  null | undefined | boolean | stylex.CompiledStyles
>;

export const sx = (...styles: readonly StyleInput[]): string | false => {
  const { className } = stylex.props(...styles);

  return className !== undefined && className.length > 0 ? className : false;
};
