export type TermTheme = {
  id: string;
  name: string;
  short: string;
  dynamic?: boolean;
  bg: string;
  fg: string;
  cursor: string;
  selection: string;
  accent: string;
  colors: [string, string, string, string, string, string, string, string,
    string, string, string, string, string, string, string, string];
};

/** Popular terminal palettes. "charon" follows the app skin; the rest are fixed. */
export const TERM_THEMES: TermTheme[] = [
  {
    id: 'charon', name: 'Charon', short: 'Charon', dynamic: true,
    bg: '#0A0B0C', fg: '#C8CCD4', cursor: '#E6E9EE',
    selection: 'rgba(80,140,255,.30)', accent: '#4C8DFF',
    colors: ['#1A1D23', '#FF5F57', '#28C840', '#FEBC2E', '#4A9EFF', '#C678DD', '#56B6C2', '#D7DAE0',
      '#6B707A', '#FF7B72', '#4ADE80', '#FDE68A', '#79B8FF', '#D8B4FE', '#7DD3FC', '#F2F4F8'],
  },
  {
    id: 'solarized', name: 'Solarized Dark', short: 'Solarized',
    bg: '#002B36', fg: '#839496', cursor: '#93A1A1', selection: '#073642', accent: '#B58900',
    colors: ['#073642', '#DC322F', '#859900', '#B58900', '#268BD2', '#D33682', '#2AA198', '#EEE8D5',
      '#002B36', '#CB4B16', '#586E75', '#657B83', '#839496', '#6C71C4', '#93A1A1', '#FDF6E3'],
  },
  {
    id: 'dracula', name: 'Dracula', short: 'Dracula',
    bg: '#282A36', fg: '#F8F8F2', cursor: '#F8F8F2', selection: '#44475A', accent: '#BD93F9',
    colors: ['#21222C', '#FF5555', '#50FA7B', '#F1FA8C', '#BD93F9', '#FF79C6', '#8BE9FD', '#F8F8F2',
      '#6272A4', '#FF6E6E', '#69FF94', '#FFFFA5', '#D6ACFF', '#FF92DF', '#A4FFFF', '#FFFFFF'],
  },
  {
    id: 'nord', name: 'Nord', short: 'Nord',
    bg: '#2E3440', fg: '#D8DEE9', cursor: '#D8DEE9', selection: '#434C5E', accent: '#88C0D0',
    colors: ['#3B4252', '#BF616A', '#A3BE8C', '#EBCB8B', '#81A1C1', '#B48EAD', '#88C0D0', '#E5E9F0',
      '#4C566A', '#BF616A', '#A3BE8C', '#EBCB8B', '#81A1C1', '#B48EAD', '#8FBCBB', '#ECEFF4'],
  },
  {
    id: 'one-dark', name: 'One Dark', short: 'One Dark',
    bg: '#282C34', fg: '#ABB2BF', cursor: '#528BFF', selection: '#3E4451', accent: '#61AFEF',
    colors: ['#282C34', '#E06C75', '#98C379', '#E5C07B', '#61AFEF', '#C678DD', '#56B6C2', '#ABB2BF',
      '#5C6370', '#E06C75', '#98C379', '#E5C07B', '#61AFEF', '#C678DD', '#56B6C2', '#FFFFFF'],
  },
  {
    id: 'tokyo-night', name: 'Tokyo Night', short: 'Tokyo',
    bg: '#1A1B26', fg: '#C0CAF5', cursor: '#C0CAF5', selection: '#33467C', accent: '#7AA2F7',
    colors: ['#15161E', '#F7768E', '#9ECE6A', '#E0AF68', '#7AA2F7', '#BB9AF7', '#7DCFFF', '#A9B1D6',
      '#414868', '#F7768E', '#9ECE6A', '#E0AF68', '#7AA2F7', '#BB9AF7', '#7DCFFF', '#C0CAF5'],
  },
  {
    id: 'catppuccin', name: 'Catppuccin Mocha', short: 'Mocha',
    bg: '#1E1E2E', fg: '#CDD6F4', cursor: '#F5E0DC', selection: '#45475A', accent: '#CBA6F7',
    colors: ['#45475A', '#F38BA8', '#A6E3A1', '#F9E2AF', '#89B4FA', '#CBA6F7', '#94E2D5', '#BAC2DE',
      '#585B70', '#F38BA8', '#A6E3A1', '#F9E2AF', '#89B4FA', '#CBA6F7', '#94E2D5', '#A6ADC8'],
  },
  {
    id: 'github-dark', name: 'GitHub Dark', short: 'GitHub',
    bg: '#0D1117', fg: '#C9D1D9', cursor: '#C9D1D9', selection: '#264F78', accent: '#58A6FF',
    colors: ['#484F58', '#FF7B72', '#3FB950', '#D29922', '#58A6FF', '#BC8CFF', '#39C5CF', '#B1BAC4',
      '#6E7681', '#FFA198', '#56D364', '#E3B341', '#79C0FF', '#D2A8FF', '#56D4DD', '#F0F6FC'],
  },
  {
    id: 'gruvbox', name: 'Gruvbox Dark', short: 'Gruvbox',
    bg: '#282828', fg: '#EBDBB2', cursor: '#EBDBB2', selection: '#504945', accent: '#FE8019',
    colors: ['#282828', '#FB4934', '#B8BB26', '#FABD2F', '#83A598', '#D3869B', '#8EC07C', '#EBDBB2',
      '#928374', '#FB4934', '#B8BB26', '#FABD2F', '#83A598', '#D3869B', '#8EC07C', '#FBF1C7'],
  },
  {
    id: 'solarized-light', name: 'Solarized Light', short: 'Sol. Light',
    bg: '#FDF6E3', fg: '#657B83', cursor: '#586E75', selection: '#EEE8D5', accent: '#268BD2',
    colors: ['#073642', '#DC322F', '#859900', '#B58900', '#268BD2', '#D33682', '#2AA198', '#EEE8D5',
      '#002B36', '#CB4B16', '#586E75', '#657B83', '#839496', '#6C71C4', '#93A1A1', '#FDF6E3'],
  },
  {
    id: 'one-light', name: 'One Light', short: 'One Light',
    bg: '#FAFAFA', fg: '#383A42', cursor: '#526FFF', selection: '#E5E5E6', accent: '#4078F2',
    colors: ['#383A42', '#E45649', '#50A14F', '#C18401', '#0184BC', '#A626A4', '#0997B3', '#FAFAFA',
      '#4F525E', '#E06C75', '#98C379', '#E5C07B', '#61AFEF', '#C678DD', '#56B6C2', '#FFFFFF'],
  },
  {
    id: 'github-light', name: 'GitHub Light', short: 'GH Light',
    bg: '#FFFFFF', fg: '#24292F', cursor: '#0969DA', selection: '#B6D7FF', accent: '#0969DA',
    colors: ['#24292F', '#CF222E', '#116329', '#4D2D00', '#0969DA', '#8250DF', '#1B7C83', '#6E7781',
      '#57606A', '#A40E26', '#1A7F37', '#633C01', '#218BFF', '#A475F9', '#3192AA', '#8C959F'],
  },
  {
    id: 'catppuccin-latte', name: 'Catppuccin Latte', short: 'Latte',
    bg: '#EFF1F5', fg: '#4C4F69', cursor: '#DC8A78', selection: '#CCD0DA', accent: '#8839EF',
    colors: ['#5C5F77', '#D20F39', '#40A02B', '#DF8E1D', '#1E66F5', '#EA76CB', '#179299', '#ACB0BE',
      '#6C6F85', '#DE293E', '#49D17D', '#EEA02D', '#456EFF', '#FE85D8', '#2CB1B8', '#BCC0CC'],
  },
];

export const TERM_THEME_BY_ID: Record<string, TermTheme> = Object.fromEntries(
  TERM_THEMES.map((theme) => [theme.id, theme]),
);

export function getTermTheme(id: string | undefined): TermTheme | undefined {
  return TERM_THEME_BY_ID[id || 'charon'];
}
