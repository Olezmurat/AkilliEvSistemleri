/*
 * Giriş ekranının ev çizimi: izometrik, arka plansız (saydam) SVG. Noktalar 3B koordinatlardan izdüşümle
 * hesaplanır; böylece çatı, paneller ve pencereler birbirine oturur. Renkler temaya göre değişir
 * (CSS değişkenleri .house-art içinde, index.css).
 */

const COS = Math.cos(Math.PI / 6)
const SIN = Math.sin(Math.PI / 6)
const S = 26 // birim başına piksel
const OX = 250 // izdüşüm başlangıcı (SVG içinde)
const OY = 120

type P3 = [number, number, number]

/** x sağa-aşağı, z sola-aşağı, y yukarı */
function iso([x, y, z]: P3): string {
  const sx = OX + (x - z) * COS * S
  const sy = OY + (x + z) * SIN * S - y * S
  return `${sx.toFixed(1)},${sy.toFixed(1)}`
}

const poly = (pts: P3[]) => pts.map(iso).join(' ')

// Ev ölçüleri (birim ≈ metre)
const W = 9 // x
const D = 6.5 // z
const H = 2.8 // duvar
const RIDGE = 2.3 // çatı yüksekliği
const OV = 0.35 // saçak taşması

/** Ön cephe (z = D) üzerindeki dikdörtgen: x0..x1, y0..y1 */
const front = (x0: number, x1: number, y0: number, y1: number, inset = 0.01): P3[] => [
  [x0, y0, D + inset],
  [x1, y0, D + inset],
  [x1, y1, D + inset],
  [x0, y1, D + inset],
]

/** Sağ cephe (x = W) üzerindeki dikdörtgen: z0..z1 */
const side = (z0: number, z1: number, y0: number, y1: number, inset = 0.01): P3[] => [
  [W + inset, y0, z0],
  [W + inset, y0, z1],
  [W + inset, y1, z1],
  [W + inset, y1, z0],
]

/** Ön çatı eğimindeki nokta: u 0..1 saçaktan mahyaya, x boyunca */
function roofPoint(x: number, u: number): P3 {
  const zEave = D + OV
  const zRidge = D / 2
  return [x, H - 0.15 + u * (RIDGE + 0.15), zEave + (zRidge - zEave) * u]
}

const FRONT_WINDOWS: [number, number][] = [
  [0.9, 2.5],
  [5.7, 7.1],
  [7.6, 8.6],
]
const SIDE_WINDOWS: [number, number][] = [
  [1.0, 2.4],
  [3.6, 5.0],
]

export function HouseIllustration({ className = '' }: { className?: string }) {
  const panels: P3[][] = []
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 5; col++) {
      const x0 = 1.2 + col * 1.25
      const u0 = 0.18 + row * 0.36
      panels.push([
        roofPoint(x0, u0),
        roofPoint(x0 + 1.12, u0),
        roofPoint(x0 + 1.12, u0 + 0.32),
        roofPoint(x0, u0 + 0.32),
      ])
    }
  }
  const lamps: P3[] = [
    [3.4, 0, D + 1.4],
    [3.4, 0, D + 3.0],
    [3.4, 0, D + 4.6],
  ]

  return (
    <svg
      viewBox="-60 12 610 425"
      className={`house-art ${className}`}
      role="img"
      aria-label="Güneş panelli, ışıkları yanan akıllı ev çizimi"
    >
      <defs>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pane" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--art-window-top)" />
          <stop offset="100%" stopColor="var(--art-window)" />
        </linearGradient>
      </defs>

      {/* zemin gölgesi: arka plan yok, yalnızca yumuşak bir leke */}
      <ellipse cx="250" cy="350" rx="250" ry="70" fill="var(--art-shadow)" opacity="0.6" />

      {/* çim adası */}
      <polygon
        points={poly([
          [-1.5, 0, -1.2],
          [W + 2.4, 0, -1.2],
          [W + 2.4, 0, D + 5.4],
          [-1.5, 0, D + 5.4],
        ])}
        fill="var(--art-grass)"
      />
      {/* taş yol */}
      <polygon
        points={poly([
          [3.0, 0.01, D],
          [3.9, 0.01, D],
          [3.9, 0.01, D + 5.4],
          [3.0, 0.01, D + 5.4],
        ])}
        fill="var(--art-path)"
      />
      {/* garaj yolu */}
      <polygon
        points={poly([
          [W + 0.4, 0.01, 1.2],
          [W + 2.4, 0.01, 1.2],
          [W + 2.4, 0.01, D + 5.4],
          [W + 0.4, 0.01, D + 5.4],
        ])}
        fill="var(--art-drive)"
      />

      {/* arka ağaç: evin arkasında kalsın diye önce çizilir */}
      <Tree at={[W + 1.6, 0, -0.6]} scale={0.9} />

      {/* duvarlar */}
      <polygon
        points={poly([
          [0, 0, D],
          [W, 0, D],
          [W, H, D],
          [0, H, D],
        ])}
        fill="var(--art-wall-front)"
      />
      <polygon
        points={poly([
          [W, 0, 0],
          [W, 0, D],
          [W, H, D],
          [W, H, 0],
        ])}
        fill="var(--art-wall-side)"
      />
      {/* kaide */}
      <polygon
        points={poly([
          [0, 0, D + 0.02],
          [W, 0, D + 0.02],
          [W, 0.35, D + 0.02],
          [0, 0.35, D + 0.02],
        ])}
        fill="var(--art-plinth)"
      />
      <polygon
        points={poly([
          [W + 0.02, 0, 0],
          [W + 0.02, 0, D],
          [W + 0.02, 0.35, D],
          [W + 0.02, 0.35, 0],
        ])}
        fill="var(--art-plinth-side)"
      />

      {/* pencereler: içeride ışık yanıyor */}
      {FRONT_WINDOWS.map(([a, b]) => (
        <g key={`f${a}`}>
          <polygon points={poly(front(a - 0.08, b + 0.08, 0.92, 2.28))} fill="var(--art-frame)" />
          <polygon points={poly(front(a, b, 1.0, 2.2, 0.02))} fill="url(#pane)" />
          <polygon
            points={poly(front((a + b) / 2 - 0.03, (a + b) / 2 + 0.03, 1.0, 2.2, 0.03))}
            fill="var(--art-frame)"
          />
        </g>
      ))}
      {SIDE_WINDOWS.map(([a, b]) => (
        <g key={`s${a}`}>
          <polygon points={poly(side(a - 0.08, b + 0.08, 0.92, 2.28))} fill="var(--art-frame)" />
          <polygon points={poly(side(a, b, 1.0, 2.2, 0.02))} fill="url(#pane)" opacity="0.85" />
        </g>
      ))}
      {/* kapı ve sundurma lambası */}
      <polygon points={poly(front(3.05, 3.85, 0.35, 2.15, 0.02))} fill="var(--art-door)" />
      <circle
        cx={iso([3.7, 1.25, D + 0.04]).split(',')[0]}
        cy={iso([3.7, 1.25, D + 0.04]).split(',')[1]}
        r="1.6"
        fill="#fde68a"
      />
      <circle
        cx={iso([4.15, 2.0, D + 0.05]).split(',')[0]}
        cy={iso([4.15, 2.0, D + 0.05]).split(',')[1]}
        r="14"
        fill="url(#glow)"
      />
      <circle
        cx={iso([4.15, 2.0, D + 0.05]).split(',')[0]}
        cy={iso([4.15, 2.0, D + 0.05]).split(',')[1]}
        r="2.2"
        fill="#fef3c7"
      />

      {/* çatı: arka eğim (görünen üçgen), sağ alın, ön eğim */}
      <polygon
        points={poly([
          [W + OV, H - 0.15, -OV],
          [W + OV, H - 0.15, D + OV],
          [W + OV, H + RIDGE, D / 2],
        ])}
        fill="var(--art-gable)"
      />
      <polygon
        points={poly([
          [-OV, H - 0.15, D + OV],
          [W + OV, H - 0.15, D + OV],
          [W + OV, H + RIDGE, D / 2],
          [-OV, H + RIDGE, D / 2],
        ])}
        fill="var(--art-roof)"
      />
      {/* kiremit sıraları */}
      {[0.2, 0.4, 0.6, 0.8].map((u) => (
        <polyline
          key={u}
          points={[roofPoint(-OV, u), roofPoint(W + OV, u)].map(iso).join(' ')}
          stroke="var(--art-roof-line)"
          strokeWidth="1"
          fill="none"
        />
      ))}
      {/* mahya ve saçak */}
      <polyline
        points={poly([
          [-OV, H + RIDGE, D / 2],
          [W + OV, H + RIDGE, D / 2],
        ])}
        stroke="var(--art-ridge)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <polyline
        points={poly([
          [-OV, H - 0.15, D + OV],
          [W + OV, H - 0.15, D + OV],
          [W + OV, H - 0.15, -OV],
        ])}
        stroke="var(--art-fascia)"
        strokeWidth="2.5"
        fill="none"
        strokeLinejoin="round"
      />

      {/* güneş panelleri */}
      {panels.map((p, i) => (
        <g key={i}>
          <polygon
            points={poly(p)}
            fill="var(--art-panel)"
            stroke="var(--art-panel-edge)"
            strokeWidth="0.8"
          />
          <polyline
            points={[p[0], p[2]].map(iso).join(' ')}
            stroke="var(--art-panel-shine)"
            strokeWidth="0.6"
          />
        </g>
      ))}

      {/* baca */}
      <polygon
        points={poly([
          [6.9, H + 1.2, 1.6],
          [7.5, H + 1.2, 1.6],
          [7.5, H + 2.6, 1.6],
          [6.9, H + 2.6, 1.6],
        ])}
        fill="var(--art-wall-front)"
      />
      <polygon
        points={poly([
          [7.5, H + 1.2, 1.0],
          [7.5, H + 1.2, 1.6],
          [7.5, H + 2.6, 1.6],
          [7.5, H + 2.6, 1.0],
        ])}
        fill="var(--art-wall-side)"
      />

      {/* araç şarj direği ve araba */}
      <polygon
        points={poly([
          [W + 0.6, 0, 2.0],
          [W + 0.75, 0, 2.0],
          [W + 0.75, 1.3, 2.0],
          [W + 0.6, 1.3, 2.0],
        ])}
        fill="var(--art-post)"
      />
      <circle
        cx={iso([W + 0.68, 1.05, 2.02]).split(',')[0]}
        cy={iso([W + 0.68, 1.05, 2.02]).split(',')[1]}
        r="2.2"
        fill="#34d399"
      />
      <polygon
        points={poly([
          [W + 0.7, 0.05, 2.6],
          [W + 2.2, 0.05, 2.6],
          [W + 2.2, 0.05, 6.6],
          [W + 0.7, 0.05, 6.6],
        ])}
        fill="var(--art-shadow)"
      />
      <polygon
        points={poly([
          [W + 0.75, 0.35, 2.8],
          [W + 2.15, 0.35, 2.8],
          [W + 2.15, 0.9, 2.8],
          [W + 0.75, 0.9, 2.8],
        ])}
        fill="var(--art-car-side)"
      />
      <polygon
        points={poly([
          [W + 2.15, 0.35, 2.8],
          [W + 2.15, 0.35, 6.4],
          [W + 2.15, 0.9, 6.4],
          [W + 2.15, 0.9, 2.8],
        ])}
        fill="var(--art-car)"
      />
      <polygon
        points={poly([
          [W + 0.75, 0.9, 2.8],
          [W + 2.15, 0.9, 2.8],
          [W + 2.15, 0.9, 6.4],
          [W + 0.75, 0.9, 6.4],
        ])}
        fill="var(--art-car-top)"
      />
      <polygon
        points={poly([
          [W + 0.9, 0.9, 3.8],
          [W + 2.0, 0.9, 3.8],
          [W + 2.0, 1.4, 4.3],
          [W + 0.9, 1.4, 4.3],
        ])}
        fill="var(--art-glass)"
      />
      <polygon
        points={poly([
          [W + 0.9, 1.4, 4.3],
          [W + 2.0, 1.4, 4.3],
          [W + 2.0, 1.4, 5.6],
          [W + 0.9, 1.4, 5.6],
        ])}
        fill="var(--art-car-top)"
      />
      <polygon
        points={poly([
          [W + 2.0, 0.9, 3.8],
          [W + 2.0, 1.4, 4.3],
          [W + 2.0, 1.4, 5.6],
          [W + 2.0, 0.9, 6.1],
        ])}
        fill="var(--art-glass)"
      />

      {/* bahçe lambaları */}
      {lamps.map((p, i) => {
        const [cx, cy] = iso(p).split(',').map(Number)
        return (
          <g key={i}>
            <circle cx={cx} cy={cy - 12} r="16" fill="url(#glow)" />
            <rect x={cx - 1.4} y={cy - 14} width="2.8" height="14" rx="1" fill="var(--art-post)" />
            <rect x={cx - 2} y={cy - 15.5} width="4" height="3" rx="1" fill="#fde68a" />
          </g>
        )
      })}

      {/* ön ağaç */}
      <Tree at={[-0.9, 0, 7.8]} scale={1} />
    </svg>
  )
}

function Tree({ at, scale: s }: { at: P3; scale: number }) {
  const [cx, cy] = iso(at).split(',').map(Number)
  return (
    <g>
      <ellipse cx={cx + 10 * s} cy={cy} rx={18 * s} ry={6 * s} fill="var(--art-shadow)" />
      <rect x={cx - 2} y={cy - 26 * s} width="4" height={26 * s} fill="var(--art-trunk)" />
      <circle cx={cx} cy={cy - 38 * s} r={20 * s} fill="var(--art-tree)" />
      <circle cx={cx - 9 * s} cy={cy - 30 * s} r={13 * s} fill="var(--art-tree-dark)" />
      <circle cx={cx + 8 * s} cy={cy - 46 * s} r={11 * s} fill="var(--art-tree-light)" />
    </g>
  )
}
