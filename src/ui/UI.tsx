import { useEffect, useMemo, useRef, useState } from 'react'
import { useStore } from '../lib/store'
import { SECTORS, SECTOR_BY_ID, getSeats, totalSeats, neighbor, type SectorId } from '../lib/stadium'
import {
  MATCHES, MATCH_BY_ID, TYPE_LABEL, availability, brl, isSectorOpen, minPrice, seatKey, soldMask, typesFor, unitPrice,
} from '../lib/commerce'
import { Minimap } from './Minimap'
import { asset } from '../lib/assets'

const nf = (n: number) => n.toLocaleString('pt-BR')

export function UI() {
  const mode = useStore((s) => s.mode)
  const panel = useStore((s) => s.panel)
  const introDone = useStore((s) => s.introDone)

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const st = useStore.getState()
      if (e.key === 'Escape') {
        if (st.panel) st.setPanel(null)
        else if (st.mode === 'seat') st.goSector(st.sectorId!)
        else if (st.mode === 'sector') st.goOverview()
      }
      if (st.mode === 'seat' && !st.panel) {
        if (e.key === 'ArrowLeft') st.stepSeat(-1)
        if (e.key === 'ArrowRight') st.stepSeat(1)
      }
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [])

  return (
    <div className="ui">
      <TopBar />
      {introDone && mode === 'overview' && <OverviewPanel />}
      {mode === 'sector' && <SectorPanel />}
      {mode === 'seat' && <SeatPanel />}
      {!introDone && <div className="intro-tag">Estádio Olímpico Nilton Santos · Engenhão</div>}
      <SeatTooltip />
      {panel === 'cart' && <CartDrawer />}
      {panel === 'checkout' && <Checkout />}
      {panel === 'success' && <Success />}
      {panel === 'admin' && <Admin />}
      {panel === 'matches' && <MatchPicker />}
    </div>
  )
}

// ---------------------------------------------------------------- barra superior
function TopBar() {
  const matchId = useStore((s) => s.matchId)
  const cart = useStore((s) => s.cart)
  const night = useStore((s) => s.night)
  const setNight = useStore((s) => s.setNight)
  const setPanel = useStore((s) => s.setPanel)
  const goOverview = useStore((s) => s.goOverview)
  const mode = useStore((s) => s.mode)
  const m = MATCH_BY_ID[matchId]
  return (
    <header className="top">
      <button className="brand" onClick={goOverview} aria-label="Início">
        <img src={asset('/escudo.png')} alt="Botafogo" className="crest" />
        <span><b>NILTON SANTOS</b><small>Ingressos 3D</small></span>
      </button>
      <button className="match" onClick={() => setPanel('matches')}>
        <span className="vs"><b>BOT</b><i>x</i><b>{m.awayShort}</b></span>
        <span className="meta">{m.comp} · {m.date} · {m.time}</span>
        <span className="chev">▾</span>
      </button>
      <div className="top-r">
        <button className="ico" onClick={() => setNight(!night)} title={night ? 'Jogo de dia' : 'Jogo à noite'} aria-label="Dia/Noite">
          {night ? '☀' : '☾'}
        </button>
        <button className="ico" onClick={() => setPanel('admin')} title="Painel do clube (demo)" aria-label="Painel do clube">⚙</button>
        <button className="cart-btn" onClick={() => setPanel('cart')}>
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h2.5l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8a1.5 1.5 0 0 0 1.4-1L20.5 8H6.2" /><circle cx="9.5" cy="19.5" r="1.3" /><circle cx="17" cy="19.5" r="1.3" /></svg>
          <span>Carrinho</span>
          {cart.length > 0 && <b>{cart.length}</b>}
        </button>
      </div>
      {mode === 'overview' && null}
    </header>
  )
}

// ---------------------------------------------------------------- visão geral
function useAvail() {
  const matchId = useStore((s) => s.matchId)
  const purchased = useStore((s) => s.purchased)
  return useMemo(() => {
    const m = MATCH_BY_ID[matchId]
    return Object.fromEntries(SECTORS.map((d) => [d.id, availability(m, d.id, purchased)])) as Record<SectorId, ReturnType<typeof availability>>
  }, [matchId, purchased])
}

function OverviewPanel() {
  const matchId = useStore((s) => s.matchId)
  const overrides = useStore((s) => s.overrides)
  const hover = useStore((s) => s.hoverSector)
  const setHover = useStore((s) => s.setHoverSector)
  const goSector = useStore((s) => s.goSector)
  const roofVisible = useStore((s) => s.roofVisible)
  const toggleRoof = useStore((s) => s.toggleRoof)
  const avail = useAvail()
  const m = MATCH_BY_ID[matchId]
  const order: SectorId[] = ['leste-sup', 'leste-inf', 'oeste-inf', 'oeste-sup-a', 'oeste-sup-b', 'norte', 'sul', 'camarote', 'tribuna']
  const total = useMemo(() => totalSeats(), [])
  return (
    <>
      <aside className="panel overview">
        <div className="ph">
          <h2>Escolha seu setor</h2>
          <p>Toque num setor do estádio ou na lista. Depois escolha a cadeira e veja a vista antes de comprar.</p>
        </div>
        <ul className="sectors">
          {order.map((id) => {
            const d = SECTOR_BY_ID[id]
            const a = avail[id]
            const open = isSectorOpen(m, id, overrides)
            const pct = Math.round((a.free / a.total) * 100)
            return (
              <li key={id}>
                <button
                  className={`srow${hover === id ? ' on' : ''}${open ? '' : ' closed'}`}
                  onClick={() => goSector(id)}
                  onPointerEnter={() => setHover(id)}
                  onPointerLeave={() => setHover(null)}
                  style={{ '--c': d.accent } as React.CSSProperties}
                >
                  <span className="badge">{d.short}</span>
                  <span className="info">
                    <b>{d.name}</b>
                    <small>{open ? `${nf(a.free)} livres · ${d.fan === 'visitante' ? 'torcida visitante' : d.fan === 'vip' ? 'área VIP' : 'torcida do Botafogo'}` : 'Bloqueado neste jogo'}</small>
                    <span className="meter"><i style={{ width: `${open ? pct : 0}%` }} /></span>
                  </span>
                  <span className="price"><small>a partir de</small><b>{brl(minPrice(id, m))}</b></span>
                </button>
              </li>
            )
          })}
        </ul>
        <div className="pf">
          <span>≈ {nf(Math.round(total / 100) * 100)} lugares · demo com dados fictícios</span>
        </div>
      </aside>
      <div className="hint hint-ov">Arraste para girar · role para aproximar</div>
      <button className="chip roof-btn" onClick={toggleRoof}>{roofVisible ? 'Ocultar cobertura' : 'Mostrar cobertura'}</button>
      <div className="mm-wrap"><Minimap interactive /></div>
    </>
  )
}

// ---------------------------------------------------------------- setor
function SectorPanel() {
  const sectorId = useStore((s) => s.sectorId)!
  const matchId = useStore((s) => s.matchId)
  const overrides = useStore((s) => s.overrides)
  const goOverview = useStore((s) => s.goOverview)
  const cart = useStore((s) => s.cart)
  const setPanel = useStore((s) => s.setPanel)
  const avail = useAvail()
  const d = SECTOR_BY_ID[sectorId]
  const m = MATCH_BY_ID[matchId]
  const open = isSectorOpen(m, sectorId, overrides)
  const a = avail[sectorId]
  const inSector = cart.filter((c) => c.sectorId === sectorId && c.matchId === matchId).length
  return (
    <>
      <button className="back" onClick={goOverview}>← Estádio</button>
      <aside className="panel sector" style={{ '--c': d.accent } as React.CSSProperties}>
        <div className="sec-h">
          <span className="badge big">{d.short}</span>
          <div>
            <h2>{d.name}</h2>
            <small>{d.fan === 'visitante' ? 'Torcida visitante' : d.fan === 'vip' ? 'Área VIP' : 'Torcida do Botafogo'}</small>
          </div>
        </div>
        <p className="blurb">{d.blurb}</p>
        <div className="stats">
          <div><small>Livres</small><b>{open ? nf(a.free) : '—'}</b></div>
          <div><small>Inteira</small><b>{brl(unitPrice(sectorId, 'inteira', m, getSeats()[sectorId].rows * 0.5))}</b></div>
          <div><small>Sócio</small><b>{d.price.socio != null ? brl(d.price.socio) : '—'}</b></div>
        </div>
        {!open ? (
          <div className="notice warn">Setor bloqueado neste jogo. Ele é liberado conforme a demanda — veja o painel do clube.</div>
        ) : (
          <>
            <div className="legend"><i className="free" /> Livre <i className="sold" /> Ocupada <i className="mine" /> No carrinho</div>
            <div className="notice">Toque numa cadeira <b>verde</b> para ver como é a vista dela.</div>
          </>
        )}
        {inSector > 0 && <button className="btn ghost" onClick={() => setPanel('cart')}>Ver carrinho ({cart.length})</button>}
        {d.estimated && <small className="est">Preço estimado (não consta no levantamento).</small>}
      </aside>
      <div className="hint">Arraste para girar · role para zoom</div>
    </>
  )
}

function SeatTooltip() {
  const hover = useStore((s) => s.hoverSeat)
  const sectorId = useStore((s) => s.sectorId)
  const matchId = useStore((s) => s.matchId)
  const purchased = useStore((s) => s.purchased)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const mv = (e: PointerEvent) => {
      if (ref.current) ref.current.style.transform = `translate(${e.clientX + 16}px, ${e.clientY + 16}px)`
    }
    window.addEventListener('pointermove', mv)
    return () => window.removeEventListener('pointermove', mv)
  }, [])
  if (!hover || !sectorId) return null
  const set = getSeats()[sectorId]
  const m = MATCH_BY_ID[matchId]
  const sold = soldMask(m, sectorId)[hover.idx] || purchased.has(seatKey(matchId, sectorId, hover.idx))
  return (
    <div ref={ref} className="tip">
      <b>Fila {set.row[hover.idx]} · Cadeira {set.num[hover.idx]}</b>
      <span>{sold ? 'Ocupada' : `${brl(unitPrice(sectorId, 'inteira', m, set.row[hover.idx]))} · clique para ver a vista`}</span>
    </div>
  )
}

// ---------------------------------------------------------------- cadeira (visão em primeira pessoa)
function SeatPanel() {
  const sectorId = useStore((s) => s.sectorId)!
  const idx = useStore((s) => s.focusIdx)!
  const matchId = useStore((s) => s.matchId)
  const cart = useStore((s) => s.cart)
  const ticketType = useStore((s) => s.ticketType)
  const setTicketType = useStore((s) => s.setTicketType)
  const addCurrent = useStore((s) => s.addCurrent)
  const stepSeat = useStore((s) => s.stepSeat)
  const goSector = useStore((s) => s.goSector)
  const setPanel = useStore((s) => s.setPanel)
  const purchased = useStore((s) => s.purchased)
  const set = getSeats()[sectorId]
  const d = SECTOR_BY_ID[sectorId]
  const m = MATCH_BY_ID[matchId]
  const row = set.row[idx]
  const types = typesFor(sectorId)
  const type = types.includes(ticketType) ? ticketType : 'inteira'
  const price = unitPrice(sectorId, type, m, row)
  const key = seatKey(matchId, sectorId, idx)
  const inCart = cart.some((c) => c.key === key)
  const mine = purchased.has(key)
  const upper = set.pos[idx * 3 + 1] > 14
  return (
    <>
      <button className="back" onClick={() => goSector(sectorId)}>← Voltar ao setor</button>
      <div className="seat-tag">Vista da sua cadeira</div>
      <div className="mm-wrap seat"><Minimap /></div>
      <section className="panel seat">
        <div className="seat-row">
          <div className="seat-id">
            <span className="badge" style={{ '--c': d.accent } as React.CSSProperties}>{d.short}</span>
            <div>
              <b>{d.name}</b>
              <small>Fila {row} · Cadeira {set.num[idx]} · {upper ? 'anel superior' : d.tags[0] === 'deck' ? 'nível intermediário' : 'anel inferior'}</small>
            </div>
          </div>
          <div className="seat-price"><small>{TYPE_LABEL[type]}</small><b>{brl(price)}</b></div>
        </div>
        {types.length > 1 && (
          <div className="seg">
            {types.map((t) => (
              <button key={t} className={t === type ? 'on' : ''} onClick={() => setTicketType(t)}>{TYPE_LABEL[t]}</button>
            ))}
          </div>
        )}
        {type === 'gratuito' && <small className="est">Gratuidade legal (até 12 anos, 60+ e PCD) exige reserva/retirada antecipada.</small>}
        <div className="seat-actions">
          <button className="ico big" onClick={() => stepSeat(-1)} aria-label="Cadeira anterior">‹</button>
          {mine ? (
            <button className="btn gold" disabled>Cadeira sua ✓</button>
          ) : (
            <button className={`btn ${inCart ? 'ghost' : 'gold'}`} onClick={addCurrent}>{inCart ? 'No carrinho · remover' : `Adicionar · ${brl(price)}`}</button>
          )}
          <button className="ico big" onClick={() => stepSeat(1)} aria-label="Próxima cadeira">›</button>
        </div>
        {cart.length > 0 && <button className="link" onClick={() => setPanel('cart')}>Ver carrinho ({cart.length}) e finalizar →</button>}
      </section>
      <div className="hint">Arraste para olhar em volta · role/pince para zoom · ← → trocam de cadeira</div>
    </>
  )
}

// ---------------------------------------------------------------- carrinho / checkout
function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="scrim" onClick={onClose}>
      <div className={`sheet${wide ? ' wide' : ''}`} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h"><h3>{title}</h3><button className="ico" onClick={onClose} aria-label="Fechar">✕</button></div>
        {children}
      </div>
    </div>
  )
}

function CartDrawer() {
  const cart = useStore((s) => s.cart)
  const setPanel = useStore((s) => s.setPanel)
  const remove = useStore((s) => s.removeFromCart)
  const setType = useStore((s) => s.setItemType)
  const matchId = useStore((s) => s.matchId)
  const goSeat = useStore((s) => s.goSeat)
  const m = MATCH_BY_ID[matchId]
  const total = cart.reduce((a, c) => a + c.price, 0)
  return (
    <Modal title="Seu carrinho" onClose={() => setPanel(null)}>
      <p className="muted">Botafogo x {m.away} · {m.comp} · {m.date} {m.time}</p>
      {cart.length === 0 ? (
        <div className="empty">Nenhuma cadeira ainda. Escolha um setor e toque numa cadeira para ver a vista.</div>
      ) : (
        <ul className="cart">
          {cart.map((c) => {
            const d = SECTOR_BY_ID[c.sectorId]
            return (
              <li key={c.key}>
                <span className="badge" style={{ '--c': d.accent } as React.CSSProperties}>{d.short}</span>
                <div className="ci">
                  <b>{d.name}</b>
                  <small>Fila {c.row} · Cadeira {c.num}</small>
                  <select value={c.type} onChange={(e) => setType(c.key, e.target.value as never)}>
                    {typesFor(c.sectorId).map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
                  </select>
                </div>
                <div className="cp">
                  <b>{brl(c.price)}</b>
                  <button className="link" onClick={() => { setPanel(null); goSeat(c.idx, c.sectorId) }}>ver vista</button>
                  <button className="link danger" onClick={() => remove(c.key)}>remover</button>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <div className="total"><span>Total</span><b>{brl(total)}</b></div>
      <button className="btn gold wide" disabled={!cart.length} onClick={() => setPanel('checkout')}>Finalizar compra</button>
    </Modal>
  )
}

function FakeQR({ seed, size = 168 }: { seed: string; size?: number }) {
  const N = 25
  const cells: React.ReactNode[] = []
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const rnd = () => ((h = Math.imul(h ^ (h >>> 15), 2246822519) ^ Math.imul(h ^ (h >>> 13), 3266489917)), ((h >>> 0) % 1000) / 1000)
  const finder = (x: number, y: number) => (x < 7 && y < 7) || (x >= N - 7 && y < 7) || (x < 7 && y >= N - 7)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let on = rnd() > 0.52
    if (finder(x, y)) {
      const lx = x % (N - 7 > x ? 7 : 1) , ly = y
      void lx; void ly
      const cx = x < 7 ? x : x - (N - 7), cy = y < 7 ? y : y - (N - 7)
      on = cx === 0 || cx === 6 || cy === 0 || cy === 6 || (cx >= 2 && cx <= 4 && cy >= 2 && cy <= 4)
    }
    if (on) cells.push(<rect key={x + '-' + y} x={x} y={y} width="1.02" height="1.02" />)
  }
  return <svg viewBox={`-1 -1 ${N + 2} ${N + 2}`} width={size} height={size} className="qr"><rect x="-1" y="-1" width={N + 2} height={N + 2} fill="#fff" />{cells}</svg>
}

function Checkout() {
  const cart = useStore((s) => s.cart)
  const setPanel = useStore((s) => s.setPanel)
  const pay = useStore((s) => s.pay)
  const [paying, setPaying] = useState(false)
  const [sec, setSec] = useState(600)
  const total = cart.reduce((a, c) => a + c.price, 0)
  useEffect(() => { const t = setInterval(() => setSec((s) => Math.max(0, s - 1)), 1000); return () => clearInterval(t) }, [])
  const code = useMemo(() => 'BOT' + Math.random().toString(36).slice(2, 10).toUpperCase(), [])
  return (
    <Modal title="Pagamento" onClose={() => setPanel('cart')} wide>
      <div className="pay">
        <div className="pay-qr">
          <FakeQR seed={code + total} />
          <small>Pix · simulação</small>
          <b className="timer">Reserva expira em {String(Math.floor(sec / 60)).padStart(2, '0')}:{String(sec % 60).padStart(2, '0')}</b>
        </div>
        <div className="pay-sum">
          <h4>Resumo</h4>
          <ul>
            {cart.map((c) => (
              <li key={c.key}><span>{SECTOR_BY_ID[c.sectorId].name} · F{c.row} C{c.num}</span><b>{brl(c.price)}</b></li>
            ))}
          </ul>
          <div className="total"><span>Total</span><b>{brl(total)}</b></div>
          <div className="notice">Demonstração: nenhum pagamento real é feito nem dado pessoal coletado.</div>
          <button className="btn gold wide" disabled={paying} onClick={() => { setPaying(true); setTimeout(pay, 1400) }}>
            {paying ? 'Confirmando pagamento…' : 'Simular pagamento aprovado'}
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Success() {
  const order = useStore((s) => s.lastOrder)
  const setPanel = useStore((s) => s.setPanel)
  const goSeat = useStore((s) => s.goSeat)
  const goOverview = useStore((s) => s.goOverview)
  const matchId = useStore((s) => s.matchId)
  const m = MATCH_BY_ID[matchId]
  return (
    <Modal title="Ingressos confirmados" onClose={() => { setPanel(null); goOverview() }} wide>
      <div className="tickets">
        {order.map((c) => {
          const d = SECTOR_BY_ID[c.sectorId]
          return (
            <div className="ticket" key={c.key} style={{ '--c': d.accent } as React.CSSProperties}>
              <div className="t-main">
                <img src={asset('/escudo.png')} className="crest sm" alt="" />
                <small>{m.comp} · {m.date} · {m.time}</small>
                <b className="t-vs">BOTAFOGO x {m.away.toUpperCase()}</b>
                <div className="t-grid">
                  <div><small>Setor</small><b>{d.name}</b></div>
                  <div><small>Fila</small><b>{c.row}</b></div>
                  <div><small>Cadeira</small><b>{c.num}</b></div>
                </div>
                <button className="link" onClick={() => { setPanel(null); goSeat(c.idx, c.sectorId) }}>Rever a vista da minha cadeira →</button>
              </div>
              <div className="t-qr"><FakeQR seed={c.key} size={104} /></div>
            </div>
          )
        })}
      </div>
    </Modal>
  )
}

function MatchPicker() {
  const matchId = useStore((s) => s.matchId)
  const setMatch = useStore((s) => s.setMatch)
  const setPanel = useStore((s) => s.setPanel)
  return (
    <Modal title="Escolha o jogo" onClose={() => setPanel(null)}>
      <p className="muted">Jogos fictícios para demonstração. A demanda muda preços e quais setores abrem.</p>
      <ul className="matches">
        {MATCHES.map((m) => (
          <li key={m.id}>
            <button className={m.id === matchId ? 'on' : ''} onClick={() => { setMatch(m.id); setPanel(null) }}>
              <span className="tag">{m.tag}</span>
              <b>Botafogo x {m.away}</b>
              <small>{m.comp} · {m.date} · {m.time}</small>
              <span className="mp">preço base ×{m.mult.toFixed(2)}</span>
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  )
}

function Admin() {
  const matchId = useStore((s) => s.matchId)
  const overrides = useStore((s) => s.overrides)
  const toggle = useStore((s) => s.toggleSector)
  const setPanel = useStore((s) => s.setPanel)
  const avail = useAvail()
  const m = MATCH_BY_ID[matchId]
  return (
    <Modal title="Painel do clube · demo" onClose={() => setPanel(null)}>
      <p className="muted">Libere ou bloqueie setores como na operação real (Norte e Oeste Superior costumam abrir por demanda). A mudança aparece na hora no estádio 3D.</p>
      <ul className="adm">
        {SECTORS.map((d) => {
          const open = isSectorOpen(m, d.id, overrides)
          const a = avail[d.id]
          return (
            <li key={d.id}>
              <span className="badge" style={{ '--c': d.accent } as React.CSSProperties}>{d.short}</span>
              <div className="ci"><b>{d.name}</b><small>{nf(a.total - a.free)} vendidos · {nf(a.free)} livres</small></div>
              <button className={`switch${open ? ' on' : ''}`} onClick={() => toggle(d.id, !open)} aria-pressed={open}><i /></button>
            </li>
          )
        })}
      </ul>
    </Modal>
  )
}
