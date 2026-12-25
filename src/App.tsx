import { useState, useEffect } from 'react'
import { COLORS, HEX, LIGHT, PATH, HOME_PATH, BASE_POS, SAFE, getValidMoves, doMove, pickBestAIMove } from './game/engine'
import type { Color, Token } from './game/engine'

export default function App() {
  const [playerCount, setPlayerCount] = useState(2)
  const [started, setStarted] = useState(false)
  const [players, setPlayers] = useState<Color[]>(['red', 'green'])
  const [tokens, setTokens] = useState<Record<Color, Token[]>>(() => {
    const o = {} as Record<Color, Token[]>
    COLORS.forEach(c => o[c] = [0,1,2,3].map(id => ({ id, pos: -1 })))
    return o
  })
  const [turn, setTurn] = useState(0)
  const [dice, setDice] = useState<number | null>(null)
  const [rolled, setRolled] = useState(false)
  const [winner, setWinner] = useState<Color | null>(null)
  const [log, setLog] = useState('You are RED - roll dice')
  const [thinking, setThinking] = useState(false)
  const [rolling, setRolling] = useState(false)
  const current = players[turn]
  const isAI = current !== 'red'

  const nextTurn = (extra: boolean) => {
    setRolled(false); setDice(null); setThinking(false)
    if (extra) { setLog(`${current} gets extra turn!`); return }
    setTurn(prev => (prev + 1) % players.length)
  }

  const playSound = (type: 'dice' | 'move' | 'capture' | 'win') => {
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)()
      const osc = ctx.createOscillator(); const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.value = type === 'capture' ? 520 : type === 'win' ? 880 : type === 'move' ? 320 : 200
      osc.type = 'sine'; gain.gain.value = 0.15
      osc.start(); osc.stop(ctx.currentTime + 0.15)
    } catch {}
  }

  const rollDice = () => {
    if (rolled || isAI || winner || rolling) return
    setRolling(true); playSound('dice')
    setTimeout(() => {
      setRolling(false)
      const d = Math.floor(Math.random() * 6) + 1
      setDice(d); setRolled(true)
      const valid = getValidMoves(tokens, current, d)
      if (valid.length === 0) {
        setLog(`You rolled ${d} - no valid move (blocked / shield / need 6)`)
        setTimeout(() => nextTurn(d === 6), 1100)
      } else setLog(`You rolled ${d} - tap a glowing token`)
    }, 500)
  }

  useEffect(() => {
    if (!started || !isAI || winner || thinking) return
    setThinking(true)
    const timer = setTimeout(() => {
      setRolling(true); playSound('dice')
      setTimeout(() => {
        setRolling(false)
        const d = Math.floor(Math.random() * 6) + 1
        setDice(d); setRolled(true)
        const valid = getValidMoves(tokens, current, d)
        if (valid.length === 0) {
          setLog(`${current} AI rolled ${d} - no move`)
          setTimeout(() => nextTurn(d === 6), 800)
          return
        }
        const best = pickBestAIMove(tokens, players, current, valid, d)
        const { next, newPos, captured } = doMove(tokens, players, current, best, d)
        if (captured) playSound('capture'); else playSound('move')
        setTokens(next)
        setLog(`${current} AI rolled ${d} and moved`)
        if (newPos === 105 && next[current].every(t => t.pos === 105)) { playSound('win'); setWinner(current); return }
        setTimeout(() => nextTurn(d === 6 || captured), 800)
      }, 500)
    }, 700)
    return () => clearTimeout(timer)
  }, [started, turn, thinking])

  const moveHuman = (token: Token) => {
    if (!rolled || !dice || isAI) return
    const valid = getValidMoves(tokens, current, dice)
    if (!valid.find(t => t.id === token.id)) return
    const { next, newPos, captured } = doMove(tokens, players, current, token, dice)
    if (captured) playSound('capture'); else playSound('move')
    setTokens(next)
    if (newPos === 105 && next[current].every(t => t.pos === 105)) { playSound('win'); setWinner(current); return }
    setLog(captured ? 'You captured! Extra turn' : 'You moved')
    setTimeout(() => nextTurn(dice === 6 || captured), 600)
  }

  const renderCell = (r: number, c: number) => {
    const isCenter = r >= 6 && r <= 8 && c >= 6 && c <= 8
    let bg = '#fff'
    if (r < 6 && c < 6) bg = LIGHT.red
    if (r < 6 && c > 8) bg = LIGHT.green
    if (r > 8 && c > 8) bg = LIGHT.yellow
    if (r > 8 && c < 6) bg = LIGHT.blue
    if (isCenter) bg = '#fbbf24'
    const pathIdx = PATH.findIndex(([pr, pc]) => pr === r && pc === c)
    if (pathIdx !== -1) { bg = '#f8fafc'; if (SAFE.includes(pathIdx)) bg = '#e2e8f0'; if (pathIdx === 0) bg = LIGHT.red; if (pathIdx === 13) bg = LIGHT.green; if (pathIdx === 26) bg = LIGHT.yellow; if (pathIdx === 39) bg = LIGHT.blue }
    Object.entries(HOME_PATH).forEach(([col, cells]) => { if (cells.some(([hr, hc]) => hr === r && hc === c)) bg = LIGHT[col as Color] })
    const tokensHere: { color: Color, token: Token }[] = []
    players.forEach(p => tokens[p].forEach(t => {
      let cell: [number, number] | null = null
      if (t.pos >= 0 && t.pos < 52) cell = PATH[t.pos]
      if (t.pos >= 100 && t.pos <= 105) cell = HOME_PATH[p][t.pos - 100]
      if (cell && cell[0] === r && cell[1] === c) tokensHere.push({ color: p, token: t })
      if (t.pos === -1) { const base = BASE_POS[p][t.id]; if (base[0] === r && base[1] === c) tokensHere.push({ color: p, token: t }) }
    }))
    const shieldOwner = (() => { for (const p of players) { if (tokens[p].filter(t => t.pos >= 0 && t.pos < 52 && PATH[t.pos][0] === r && PATH[t.pos][1] === c).length >= 2) return p } return null })()
    const validIds = rolled && dice && !isAI ? getValidMoves(tokens, current, dice).map(t => t.id) : []
    return (
      <div key={`${r}-${c}`} style={{ background: bg, border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', minHeight: 28 }}>
        {isCenter && r === 7 && c === 7 && <span style={{ fontSize: 9, fontWeight: 'bold', textAlign: 'center', lineHeight: 1.1 }}>CHRIS<br />LUDO<br />MASTER</span>}
        {shieldOwner && <span style={{ position: 'absolute', top: -2, right: 0, fontSize: 12, zIndex: 2 }}>🛡️</span>}
        {tokensHere.map(({ color, token }) => {
          const isValid = color === current && !isAI && validIds.includes(token.id)
          return <button key={`${color}-${token.id}`} onClick={() => color === current && moveHuman(token)} className={isValid ? 'token-valid' : ''} style={{ width: 20, height: 20, borderRadius: '50%', background: HEX[color], border: isValid ? '3px solid gold' : '1px solid #111', cursor: isValid ? 'pointer' : 'default', zIndex: 1, fontSize: 8, color: '#fff' }}>{token.id + 1}</button>
        })}
        {pathIdx !== -1 && SAFE.includes(pathIdx) && tokensHere.length === 0 && <span style={{ fontSize: 10 }}>⭐</span>}
      </div>
    )
  }

  if (!started) {
    return (
      <div style={{ maxWidth: 440, margin: '40px auto', textAlign: 'center', fontFamily: 'sans-serif', padding: 20 }}>
        <h1 style={{ fontSize: 34 }}>🎲 CHRIS LUDO MASTER</h1>
        <p>You are <b style={{ color: '#ef4444' }}>RED</b> vs AI</p>
        <p>How many total players?</p>
        {[2,3,4].map(n => (
          <button key={n} onClick={() => setPlayerCount(n)} style={{ padding: '12px 20px', margin: 5, background: playerCount === n ? '#111' : '#eee', color: playerCount === n ? '#fff' : '#000', border: 'none', borderRadius: 10 }}>{n} Players</button>
        ))}
        <br /><br />
        <button onClick={() => { setPlayers(COLORS.slice(0, playerCount)); setStarted(true) }} style={{ padding: '14px 30px', background: '#22c55e', color: '#fff', border: 'none', borderRadius: 12, fontSize: 16 }}>Start Game</button>
        <div style={{ marginTop: 20, fontSize: 13, color: '#444', textAlign: 'left', background: '#fff', padding: 14, borderRadius: 10, border: '1px solid #e2e8f0' }}>
          <b>Rules:</b><br />• Need 6 to leave base<br />• Cannot jump over your own token<br />• 2+ tokens on one cell = 🛡️ Shield - opponents cannot cross or capture<br />• Capture = extra turn, 6 = extra turn<br />• First to bring all 4 home wins
        </div>
      </div>
    )
  }

  return (
    <div style={{ maxWidth: 520, margin: '10px auto', fontFamily: 'sans-serif', textAlign: 'center', padding: 10 }}>
      <h2>🎲 CHRIS LUDO MASTER</h2>
      <div style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
        {players.map((p, i) => (
          <div key={p} style={{ padding: '8px 10px', borderRadius: 10, background: i === turn ? HEX[p] : '#eee', color: i === turn ? '#fff' : '#000', fontWeight: 'bold', fontSize: 13 }}>{p === 'red' ? 'YOU' : p + ' AI'} {i === turn ? '●' : ''}</div>
        ))}
      </div>
      <p style={{ minHeight: 20 }}>{log} {thinking ? '🤖 AI thinking...' : ''}</p>
      {winner && <h1 className="pop-in">🏆 {winner === 'red' ? 'YOU WIN! - CHRIS LUDO MASTER' : winner.toUpperCase() + ' AI WINS!'}</h1>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(15, 1fr)', width: '100%', aspectRatio: '1', border: '3px solid #111', borderRadius: 8, overflow: 'hidden', background: '#fff' }}>
        {Array.from({ length: 15 }).map((_, r) => Array.from({ length: 15 }).map((_, c) => renderCell(r, c)))}
      </div>
      <div onClick={rollDice} className={rolling ? 'dice-rolling' : ''} style={{ width: 80, height: 80, margin: '16px auto 0', background: isAI ? '#999' : '#111', color: '#fff', borderRadius: 16, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, cursor: isAI ? 'not-allowed' : 'pointer' }}>{dice ?? '🎲'}</div>
      <p style={{ fontSize: 13 }}>{isAI ? 'Wait for AI...' : 'Tap dice, then tap glowing token'}</p>
      <button onClick={() => window.location.reload()} style={{ padding: '10px 20px', borderRadius: 10 }}>Restart</button>
    </div>
  )
}