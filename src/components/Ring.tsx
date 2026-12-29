/** Circular progress showing a percentage, with a tick at the required line. */
export default function Ring({ value, required, size = 80, stroke = 8 }: { value: number; required: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const shown = Math.max(0, Math.min(100, value))
  const tone = value < required ? 'var(--danger)' : value < required + 5 ? 'var(--edge)' : 'var(--safe)'
  const angle = (required / 100) * 2 * Math.PI - Math.PI / 2
  const cx = size / 2
  const tick = (rad: number) => [cx + rad * Math.cos(angle), cx + rad * Math.sin(angle)]
  const [x1, y1] = tick(r - stroke / 2 - 2)
  const [x2, y2] = tick(r + stroke / 2 + 2)
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${value.toFixed(1)} percent`}>
      <circle cx={cx} cy={cx} r={r} fill="none" stroke="var(--line)" strokeWidth={stroke} />
      <circle
        cx={cx}
        cy={cx}
        r={r}
        fill="none"
        stroke={tone}
        strokeWidth={stroke}
        strokeLinecap="round"
        strokeDasharray={`${(shown / 100) * c} ${c}`}
        transform={`rotate(-90 ${cx} ${cx})`}
        style={{ transition: 'stroke-dasharray .5s ease' }}
      />
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--text)" strokeWidth={2} opacity={0.5} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.22} fontWeight={800} fill="var(--text)">
        {value >= 99.95 ? '100' : value.toFixed(1)}%
      </text>
    </svg>
  )
}
