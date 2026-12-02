import { useEffect, useMemo, useRef } from 'react'
import { useStore } from '../lib/store'
import { SECTORS, getSeats, sectorOutline, A0, B0 } from '../lib/stadium'
import { rig } from '../three/CameraRig'

export function Minimap({ interactive = false, className = '' }: { interactive?: boolean; className?: string }) {
  const outlines = useMemo(() => SECTORS.map((d) => ({ d, pts: sectorOutline(d).map(([x, z]) => `${x.toFixed(1)},${z.toFixed(1)}`).join(' ') })), [])
  const mode = useStore((s) => s.mode)
  const sectorId = useStore((s) => s.sectorId)
  const hover = useStore((s) => s.hoverSector)
  const focusIdx = useStore((s) => s.focusIdx)
  const goSector = useStore((s) => s.goSector)
  const setHover = useStore((s) => s.setHoverSector)
  const cone = useRef<SVGGElement>(null)
  const set = sectorId ? getSeats()[sectorId] : null
  const sx = set && focusIdx != null ? set.pos[focusIdx * 3] : 0
  const sz = set && focusIdx != null ? set.pos[focusIdx * 3 + 2] : 0

  useEffect(() => {
    if (mode !== 'seat') return
    let raf = 0
    const tick = () => {
      const dx = -sx, dz = -sz
      const yaw = Math.atan2(dx, dz) + rig.yawOff
      // SVG: x = X, y = Z. direção (sin yaw, cos yaw)
      const deg = (Math.atan2(Math.cos(yaw), Math.sin(yaw)) * 180) / Math.PI
      cone.current?.setAttribute('transform', `translate(${sx} ${sz}) rotate(${deg})`)
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [mode, sx, sz])

  return (
    <svg className={`minimap ${className}`} viewBox={`${-(A0 + 62)} ${-(B0 + 62)} ${2 * (A0 + 62)} ${2 * (B0 + 62)}`}>
      <rect x={-A0 - 56} y={-B0 - 56} width={2 * (A0 + 56)} height={2 * (B0 + 56)} rx="40" className="mm-bg" />
      <ellipse cx="0" cy="0" rx={A0 - 4} ry={B0 - 4} className="mm-track" />
      <rect x="-52.5" y="-34" width="105" height="68" className="mm-pitch" />
      <line x1="0" y1="-34" x2="0" y2="34" className="mm-line" />
      <circle cx="0" cy="0" r="9" className="mm-line" fill="none" />
      {outlines.map(({ d, pts }) => (
        <polygon
          key={d.id}
          points={pts}
          className={`mm-sec${sectorId === d.id ? ' sel' : ''}${hover === d.id ? ' hov' : ''}`}
          style={{ '--c': d.accent, cursor: interactive ? 'pointer' : 'default' } as React.CSSProperties}
          onClick={interactive ? () => goSector(d.id) : undefined}
          onPointerEnter={interactive ? () => setHover(d.id) : undefined}
          onPointerLeave={interactive ? () => setHover(null) : undefined}
        />
      ))}
      <text x="0" y={B0 + 44} className="mm-t">OESTE</text>
      <text x="0" y={-B0 - 38} className="mm-t">LESTE</text>
      <text x={A0 + 38} y="3" className="mm-t">N</text>
      <text x={-A0 - 38} y="3" className="mm-t">S</text>
      {mode === 'seat' && (
        <g ref={cone}>
          <path d="M0 0 L70 -26 A74 74 0 0 1 70 26 Z" className="mm-cone" />
        </g>
      )}
      {mode === 'seat' && <circle cx={sx} cy={sz} r="4.5" className="mm-dot" />}
    </svg>
  )
}
