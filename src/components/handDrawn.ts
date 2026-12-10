// Hand-drawn shapes from DESIGN.md, shared by the parts drawn "in pen" on notes and forms.

/** A slightly wobbly square, for a step's box (18×18). */
export const BOX_PATH =
  'M2.2 2.6 C 6 2, 12 2.2, 15.8 2.4 C 16 7, 15.6 12, 15.7 15.6 C 11 16, 6 15.7, 2.4 15.8 C 2.1 11, 2.3 6.5, 2.2 2.6 Z';

/** An ink tick that overshoots the box's top-right corner (24×22). */
export const TICK_PATH = 'M3 12.5 C 5 14, 7 16.5, 8.5 19 C 11 13, 15.5 6.5, 22 1.5';

/** A loose oval that overshoots where it starts, circling the current choice (100×30, stretched). */
export const LOOP_PATH =
  'M2 10 C 6 8.6, 10 7, 14 6 C 35 0, 88 1, 96 12 C 102 23, 60 29, 28 27 C 6 25, -2 15, 9 8 C 12 6.2, 15 5.4, 19 4.6';

/** A small arrow pointing right, drawn in one stroke (12×12). */
export const ARROW_PATH = 'M4.2 2.2 C 6 3.8, 7.6 5, 9 6 C 7.5 7.1, 6 8.3, 4.4 9.8';

/** A rounder loop for a day on the date picker's calendar (36×28). */
export const DAY_LOOP_PATH = 'M7 6 C 13 1, 30 2, 32 12 C 34 22, 18 27, 9 23 C 2 20, 2 10, 10 5';

/** A slightly uneven cog with eight teeth, for Settings (24×24); its centre is a circle (r 3.2). */
export const COG_PATH =
  'M10.0 4.4 L10.3 1.7 L13.8 1.5 L14.0 4.6 L16.0 5.1 L18.1 3.4 L20.5 6.0 L18.8 8.0 L19.4 10.0 L22.4 10.3 L22.3 13.7 L19.5 14.0 L18.8 15.9 L20.7 18.2 L18.1 20.5 L15.9 18.7 L14.1 19.7 L13.8 22.6 L10.2 22.5 L10.0 19.6 L7.9 19.0 L6.0 20.5 L3.2 18.2 L5.2 15.9 L4.5 14.0 L1.7 13.7 L1.6 10.3 L4.2 9.9 L5.3 8.1 L3.3 5.8 L5.8 3.3 L8.1 5.2 Z';

/** Hand-drawn minus and plus, slightly wavy strokes (26×26). */
export const MINUS_PATH = 'M6.5 13.8 C 10 12.9, 15 13.5, 19.5 12.7';
export const PLUS_PATH = `${MINUS_PATH} M13.3 6.5 C 12.7 10, 13.4 15.5, 12.8 19.8`;
