import { create } from 'zustand'
import { MATCHES, seatKey, typesFor, unitPrice, MATCH_BY_ID, soldMask, type TicketType } from './commerce'
import { getSeats, type SectorId } from './stadium'

export type Mode = 'overview' | 'sector' | 'seat'
export type Panel = null | 'cart' | 'checkout' | 'success' | 'admin' | 'matches'

export interface CartItem {
  key: string
  matchId: string
  sectorId: SectorId
  idx: number
  row: number
  num: number
  type: TicketType
  price: number
}

interface S {
  mode: Mode
  sectorId: SectorId | null
  focusIdx: number | null
  hoverSector: SectorId | null
  hoverSeat: { idx: number; x: number; y: number } | null
  matchId: string
  night: boolean
  roofVisible: boolean
  quality: 'high' | 'low'
  overrides: Partial<Record<SectorId, boolean>>
  purchased: Set<string>
  cart: CartItem[]
  lastOrder: CartItem[]
  panel: Panel
  introDone: boolean
  ticketType: TicketType

  goOverview: () => void
  goSector: (id: SectorId) => void
  goSeat: (idx: number, sectorId?: SectorId) => void
  stepSeat: (dir: 1 | -1) => void
  setHoverSector: (id: SectorId | null) => void
  setHoverSeat: (h: S['hoverSeat']) => void
  setMatch: (id: string) => void
  setNight: (v: boolean) => void
  toggleRoof: () => void
  setPanel: (p: Panel) => void
  setTicketType: (t: TicketType) => void
  toggleSector: (id: SectorId, open: boolean) => void
  addCurrent: () => void
  removeFromCart: (key: string) => void
  setItemType: (key: string, t: TicketType) => void
  pay: () => void
  finishIntro: () => void
}

const isMobile = typeof window !== 'undefined' && (window.matchMedia?.('(pointer:coarse)').matches || window.innerWidth < 720)

export const useStore = create<S>((set, get) => ({
  mode: 'overview', sectorId: null, focusIdx: null, hoverSector: null, hoverSeat: null,
  matchId: MATCHES[0].id, night: false, roofVisible: false, quality: isMobile ? 'low' : 'high',
  overrides: {}, purchased: new Set(), cart: [], lastOrder: [], panel: null, introDone: false, ticketType: 'inteira',

  goOverview: () => set({ mode: 'overview', sectorId: null, focusIdx: null, hoverSeat: null, hoverSector: null }),
  goSector: (id) => set({ mode: 'sector', sectorId: id, focusIdx: null, hoverSeat: null, hoverSector: null, ticketType: 'inteira' }),
  goSeat: (idx, sectorId) => {
    const sid = sectorId ?? get().sectorId
    if (!sid) return
    set({ mode: 'seat', sectorId: sid, focusIdx: idx, hoverSeat: null, hoverSector: null })
  },
  stepSeat: (dir) => {
    const { sectorId, focusIdx, matchId, purchased } = get()
    if (!sectorId || focusIdx == null) return
    const set_ = getSeats()[sectorId]
    const mask = soldMask(MATCH_BY_ID[matchId], sectorId)
    const ri = set_.rowOfIdx[focusIdx]
    let j = focusIdx + dir
    while (j >= set_.rowStart[ri] && j < set_.rowStart[ri + 1]) {
      if (!mask[j] && !purchased.has(seatKey(matchId, sectorId, j))) { set({ focusIdx: j }); return }
      j += dir
    }
  },
  setHoverSector: (id) => set((s) => (s.hoverSector === id ? s : { hoverSector: id })),
  setHoverSeat: (h) => set({ hoverSeat: h }),
  setMatch: (id) => set({ matchId: id, cart: [], panel: null }),
  setNight: (v) => set({ night: v }),
  toggleRoof: () => set((s) => ({ roofVisible: !s.roofVisible })),
  setPanel: (p) => set({ panel: p }),
  setTicketType: (t) => set({ ticketType: t }),
  toggleSector: (id, open) => set((s) => ({ overrides: { ...s.overrides, [id]: open } })),
  addCurrent: () => {
    const { sectorId, focusIdx, matchId, cart, ticketType } = get()
    if (!sectorId || focusIdx == null) return
    const key = seatKey(matchId, sectorId, focusIdx)
    if (cart.some((c) => c.key === key)) { set({ cart: cart.filter((c) => c.key !== key) }); return }
    const seats = getSeats()[sectorId]
    const type = typesFor(sectorId).includes(ticketType) ? ticketType : 'inteira'
    const row = seats.row[focusIdx]
    set({
      cart: [...cart, {
        key, matchId, sectorId, idx: focusIdx, row, num: seats.num[focusIdx], type,
        price: unitPrice(sectorId, type, MATCH_BY_ID[matchId], row),
      }],
    })
  },
  removeFromCart: (key) => set((s) => ({ cart: s.cart.filter((c) => c.key !== key) })),
  setItemType: (key, t) => set((s) => ({
    cart: s.cart.map((c) => (c.key === key ? { ...c, type: t, price: unitPrice(c.sectorId, t, MATCH_BY_ID[c.matchId], c.row) } : c)),
  })),
  pay: () => {
    const { cart, purchased } = get()
    const p = new Set(purchased)
    cart.forEach((c) => p.add(c.key))
    set({ purchased: p, lastOrder: cart, cart: [], panel: 'success' })
  },
  finishIntro: () => set({ introDone: true }),
}))
