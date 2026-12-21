import type { CSSProperties } from 'react';
import type { Border } from '../../wigmix-core';

// The look of a customizable box (error bubble, reference-product card). Customizations are RecursivePartial, so
// every field, including the parts of `border`, may be missing.
export interface BoxStyleConfig {
  backgroundColor?: string;
  backgroundColorDark?: string;
  fontColor?: string;
  fontColorDark?: string;
  border?: Partial<Border>;
}

export const buildBoxStyle = (config: BoxStyleConfig | undefined, darkMode: boolean): CSSProperties => {
  const backgroundColor = darkMode ? config?.backgroundColorDark : config?.backgroundColor;
  const color = darkMode ? config?.fontColorDark : config?.fontColor;
  const border = config?.border;
  // Dark mode falls back to the light color, and a missing width to 1px, instead of an invalid CSS value.
  const borderColor = darkMode ? border?.colorDark ?? border?.color : border?.color;
  return {
    ...(backgroundColor ? { backgroundColor } : {}),
    ...(color ? { color } : {}),
    ...(border ? {
      borderWidth: `${border.width ?? 1}px`,
      borderStyle: 'solid',
      ...(borderColor ? { borderColor } : {}),
      ...(border.radius !== undefined ? { borderRadius: `${border.radius}px` } : {}),
    } : {}),
  };
};
