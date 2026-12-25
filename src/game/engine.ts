export type Color = 'red' | 'green' | 'yellow' | 'blue'
export type Token = { id: number, pos: number }
export const COLORS: Color[] = ['red', 'green', 'yellow', 'blue']
export const START_POS: Record<Color, number> = { red: 0, green: 13, yellow: 26, blue: 39 }
export const SAFE = [0, 8, 13, 21, 26, 34, 39, 47]
export const HEX: Record<Color, string> = { red: '#ef4444', green: '#22c55e', yellow: '#eab308', blue: '#3b82f6' }
export const LIGHT: Record<Color, string> = { red: '#fee2e2', green: '#dcfce7', yellow: '#fef9c3', blue: '#dbeafe' }
export const PATH: [number, number][] = [
  [6,1],[6,2],[6,3],[6,4],[6,5],[5,6],[4,6],[3,6],[2,6],[1,6],[0,6],[0,7],[0,8],
  [1,8],[2,8],[3,8],[4,8],[5,8],[6,9],[6,10],[6,11],[6,12],[6,13],[6,14],[7,14],
  [8,14],[8,13],[8,12],[8,11],[8,10],[8,9],[9,8],[10,8],[11,8],[12,8],[13,8],[14,8],[14,7],[14,6],
  [13,6],[12,6],[11,6],[10,6],[9,6],[8,5],[8,4],[8,3],[8,2],[8,1],[8,0],[7,0],[6,0]
]
export const HOME_PATH: Record<Color, [number, number][]> = {
  red: [[7,1],[7,2],[7,3],[7,4],[7,5],[7,6]],
  green: [[1,7],[2,7],[3,7],[4,7],[5,7],[6,7]],
  yellow: [[7,13],[7,12],[7,11],[7,10],[7,9],[7,8]],
  blue: [[13,7],[12,7],[11,7],[10,7],[9,7],[8,7]],
}
export const BASE_POS: Record<Color, [number, number][]> = {
  red: [[2,2],[2,4],[4,2],[4,4]],
  green: [[2,10],[2,12],[4,10],[4,12]],
  yellow: [[10,10],[10,12],[12,10],[12,12]],
  blue: [[10,2],[10,4],[12,2],[12,4]],
}
export const getBlockades = (all: Record<Color, Token[]>) => {
  const blocks: { color: Color, pos: number }[] = []
  COLORS.forEach(c => {
    const counts: Record<number, number> = {}
    all[c].forEach(t => { if (t.pos >= 0 && t.pos < 52) counts[t.pos] = (counts[t.pos] || 0) + 1 })
    Object.keys(counts).forEach(k => { if (counts[Number(k)] >= 2) blocks.push({ color: c, pos: Number(k) }) })
  })
  return blocks
}
export const isBlockedByOwn = (all: Record<Color, Token[]>, color: Color, token: Token, d: number) => {
  if (token.pos === -1 || token.pos >= 100) return false
  const myOther = all[color].filter(t => t.id !== token.id).map(t => t.pos)
  for (let i = 1; i <= d; i++) { if (myOther.includes((token.pos + i) % 52)) return true }
  return false
}
export const isBlockedByShield = (all: Record<Color, Token[]>, color: Color, token: Token, d: number) => {
  const blocks = getBlockades(all).filter(b => b.color !== color)
  if (token.pos === -1) return blocks.some(b => b.pos === START_POS[color])
  if (token.pos >= 100) return false
  for (let i = 1; i <= d; i++) { if (blocks.some(b => b.pos === (token.pos + i) % 52)) return true }
  return false
}
export const getValidMoves = (all: Record<Color, Token[]>, color: Color, d: number) => {
  return all[color].filter(t => {
    if (t.pos === -1) return d === 6 && !isBlockedByShield(all, color, t, d)
    if (t.pos >= 100) return t.pos + d <= 105
    if (isBlockedByOwn(all, color, t, d)) return false
    if (isBlockedByShield(all, color, t, d)) return false
    return true
  })
}
export const doMove = (all: Record<Color, Token[]>, players: Color[], color: Color, token: Token, d: number) => {
  const next = JSON.parse(JSON.stringify(all)) as Record<Color, Token[]>
  const list = next[color]
  const idx = list.findIndex(t => t.id === token.id)
  let newPos = token.pos
  if (token.pos === -1) newPos = START_POS[color]
  else if (token.pos >= 100) newPos = token.pos + d
  else { const total = token.pos + d; newPos = total >= 52 ? 100 + (total - 52) : total }
  let captured = false
  if (newPos < 52 && !SAFE.includes(newPos)) {
    const blocks = getBlockades(all)
    if (!blocks.some(b => b.pos === newPos)) {
      players.forEach(p => {
        if (p === color) return
        next[p] = next[p].map(t => t.pos === newPos ? (captured = true, { ...t, pos: -1 }) : t)
      })
    }
  }
  list[idx] = { ...token, pos: newPos }
  next[color] = list
  return { next, newPos, captured }
}
export const pickBestAIMove = (all: Record<Color, Token[]>, players: Color[], color: Color, valid: Token[], d: number) => {
  let best = valid[0]; let bestScore = -999
  valid.forEach(t => {
    let score = t.pos
    const { newPos, captured } = doMove(all, players, color, t, d)
    if (captured) score += 50
    if (newPos === 105) score += 40
    if (SAFE.includes(newPos)) score += 20
    if (t.pos === -1) score += 30
    if (score > bestScore) { bestScore = score; best = t }
  })
  return best
}