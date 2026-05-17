// ─── ANSI Color Helpers (zero dependencies) ─────────────────────────────────
const E = '\x1b[';
const R = `${E}0m`;

export const c = {
  red:     s => `${E}91m${s}${R}`,
  green:   s => `${E}92m${s}${R}`,
  yellow:  s => `${E}93m${s}${R}`,
  blue:    s => `${E}94m${s}${R}`,
  magenta: s => `${E}95m${s}${R}`,
  cyan:    s => `${E}96m${s}${R}`,
  white:   s => `${E}97m${s}${R}`,
  gray:    s => `${E}90m${s}${R}`,
  bold:    s => `${E}1m${s}${R}`,
  dim:     s => `${E}2m${s}${R}`,
  italic:  s => `${E}3m${s}${R}`,
  under:   s => `${E}4m${s}${R}`,
  bgCyan:  s => `${E}46;30m${s}${R}`,
  bgGreen: s => `${E}42;30m${s}${R}`,
  bgRed:   s => `${E}41;97m${s}${R}`,
  bgYellow:s => `${E}43;30m${s}${R}`,
};

export const ICONS = {
  idle:    '○',
  busy:    '●',
  done:    '✔',
  fail:    '✖',
  queue:   '◇',
  arrow:   '→',
  spark:   '⚡',
  gear:    '⚙',
  box:     '□',
  check:   '■',
  wave:    '~',
  bar:     '│',
  dash:    '─',
};
