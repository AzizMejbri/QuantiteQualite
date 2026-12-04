export const PLAYER_SPRITE = [
  '................',
  '.....hhhhhh.....',
  '....hhhhhhhh....',
  '....hssssssh....',
  '....hsesessh....',
  '....hssssssh....',
  '.....ssssss.....',
  '....cccccccc....',
  '...cccccccccc...',
  '...cc.cccc.cc...',
  '...cccccccccc...',
  '....cccccccc....',
  '....cc....cc....',
  '....ll....ll....',
  '....ll....ll....',
  '...bbbb..bbbb...',
] as const

export const PLAYER_PALETTE: Record<string, string> = {
  h: '#ef7d57',
  s: '#ffcd75',
  e: '#1a1c2c',
  c: '#73eff7',
  l: '#94b0c2',
  b: '#1a1c2c',
}

export const MASCOT_SPRITE = [
  '................',
  '.......aa.......',
  '.......aa.......',
  '......gggg......',
  '....gggggggg....',
  '...gggggggggg...',
  '..gggwwggwwggg..',
  '..gggwbggwbggg..',
  '..gggggggggggg..',
  '..gggggmmggggg..',
  '..gggggggggggg..',
  '...gggggggggg...',
  '....gg....gg....',
  '....gg....gg....',
  '.....gggggg.....',
  '................',
] as const

export const MASCOT_PALETTE: Record<string, string> = {
  a: '#ffcd75',
  g: '#a7f070',
  w: '#f4f4f4',
  b: '#1a1c2c',
  m: '#b13e53',
}
