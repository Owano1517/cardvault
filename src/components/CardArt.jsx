import { isGraded } from '../lib/cards';

const SPORT_BASE = {
  Basketball: ['#1d2a5c', '#0c1330', '#f08a4b'],
  Football: ['#173d36', '#0a1a18', '#7fd1ae'],
  Baseball: ['#3a1f4a', '#140b1d', '#e9b6ff'],
  Hockey: ['#123a52', '#081923', '#9fdcff'],
  Soccer: ['#4a1830', '#1d0812', '#ffb3cf'],
  Other: ['#2a2f3d', '#11141c', '#c9d0e0'],
};

function finish(parallel = '', sport) {
  const p = parallel.toLowerCase();
  if (/superfractor|black 1\/1/.test(p)) return { bg: 'linear-gradient(145deg,#1a1a1a,#050505 55%,#2b2410)', ink: '#f3d27a', foil: 'conic-gradient(from 200deg,#f3d27a33,#0000,#f3d27a55,#0000,#f3d27a33)' };
  if (/gold/.test(p)) return { bg: 'linear-gradient(145deg,#f6d98a,#b8861b 55%,#6e4d0b)', ink: '#2a1c03' };
  if (/orange/.test(p)) return { bg: 'linear-gradient(145deg,#ffb36b,#e3641b 55%,#7a2c06)', ink: '#2a1003' };
  if (/red(?! white)/.test(p) || /cracked ice/.test(p)) return { bg: 'linear-gradient(145deg,#ff7b86,#c3162c 55%,#5a0712)', ink: '#fff', foil: /cracked/.test(p) ? 'repeating-linear-gradient(60deg,#fff2 0 2px,#0000 2px 14px),repeating-linear-gradient(-30deg,#fff2 0 2px,#0000 2px 18px)' : undefined };
  if (/green|genesis/.test(p)) return { bg: 'linear-gradient(145deg,#6ff0b8,#0f9c63 55%,#053d27)', ink: '#04140d' };
  if (/blue/.test(p)) return { bg: 'linear-gradient(145deg,#8ab4ff,#2c5be0 55%,#0b1f63)', ink: '#fff' };
  if (/purple|pink/.test(p)) return { bg: 'linear-gradient(145deg,#f5a3ff,#9c3ad6 55%,#3b0f5a)', ink: '#fff' };
  if (/tie-dye|zebra|tri-color|red white|rpa/.test(p)) return { bg: 'linear-gradient(135deg,#ff6b8b,#ffb86b 25%,#6bffb8 50%,#6b9bff 75%,#c86bff)', ink: '#0b0b14', foil: /zebra/.test(p) ? 'repeating-linear-gradient(115deg,#000a 0 6px,#0000 6px 16px)' : undefined };
  if (/sepia/.test(p)) return { bg: 'linear-gradient(145deg,#e4c9a3,#8c6a42 55%,#3d2a14)', ink: '#1f150a' };
  if (/silver|refractor|holo|prism|hyper|1st bowman|auto|ticket/.test(p))
    return { bg: 'linear-gradient(145deg,#e9edf5,#9aa3b8 50%,#4b5266)', ink: '#0d1220', foil: 'conic-gradient(from 120deg at 30% 30%,#ff7ad933,#7af3ff33,#c2ff7a33,#ffd97a33,#ff7ad933)' };
  const [a, b, ink] = SPORT_BASE[sport] || SPORT_BASE.Basketball;
  return { bg: `linear-gradient(145deg,${a},${b})`, ink, dark: true };
}

const GRADER = {
  PSA: { label: '#ffffff', ink: '#c8102e' },
  BGS: { label: 'linear-gradient(90deg,#d9d9de,#f5f5f7,#c9c9cf)', ink: '#1b2a4a' },
  SGC: { label: '#111216', ink: '#e8e8ea' },
  CGC: { label: '#ffffff', ink: '#1957a6' },
};

const initials = (name = '') => name.replace(/[^A-Za-z .'-]/g, '').split(/\s+/).filter((w) => !/^(jr\.?|sr\.?|ii|iii)$/i.test(w)).map((w) => w[0]).slice(0, 2).join('').toUpperCase();

function Face({ card }) {
  const f = finish(card.parallel, card.sport);
  const light = !f.dark && f.ink !== '#fff' && f.ink !== '#f3d27a';
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[5cqw]" style={{ background: f.bg }}>
      {f.foil && <div className="absolute inset-0 mix-blend-overlay" style={{ background: f.foil }} />}
      <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,0.28)_48%,transparent_60%)]" />
      <div className="absolute inset-[4.5cqw] rounded-[3cqw] border" style={{ borderColor: light ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.22)' }} />
      <div className="absolute inset-x-[9cqw] top-[8cqw] flex items-center justify-between" style={{ color: f.ink }}>
        <span className="truncate text-[6.2cqw] font-semibold uppercase tracking-[0.12em] opacity-80">{card.set?.replace(/^(Panini|Donruss) /, '')}</span>
        {card.numbered && <span className="text-[6cqw] font-mono font-semibold opacity-80">{card.parallel.match(/\/\d+|1\/1/)?.[0]}</span>}
      </div>
      <div className="absolute inset-x-0 top-[26%] flex justify-center">
        <div className="grid aspect-square w-[52%] place-items-center rounded-full border-[0.8cqw]" style={{ borderColor: light ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.3)', color: f.ink, background: light ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.18)' }}>
          <span className="text-[19cqw] font-bold tracking-tight">{initials(card.player)}</span>
        </div>
      </div>
      <div className="absolute inset-x-[9cqw] bottom-[8cqw]" style={{ color: f.ink }}>
        <div className="mb-[2cqw] flex gap-[1.5cqw]">
          {card.rookie && <span className="rounded-[1.5cqw] bg-black/80 px-[2cqw] py-[0.6cqw] text-[5cqw] font-bold text-white">RC</span>}
          {card.auto && <span className="rounded-[1.5cqw] bg-white/90 px-[2cqw] py-[0.6cqw] text-[5cqw] font-bold text-black">AUTO</span>}
        </div>
        <div className="truncate text-[9cqw] font-bold leading-tight tracking-tight">{card.player || 'Player Name'}</div>
        <div className="truncate text-[5.6cqw] font-medium opacity-75">{card.year} · {card.parallel || 'Base'}</div>
      </div>
    </div>
  );
}

// The artwork repeats the name and set that are always shown next to it as real text, so it's hidden
// from screen readers. Only what the artwork alone shows (grade, rookie, auto) is announced.
export default function CardArt(props) {
  const { card } = props;
  const summary = [isGraded(card) ? card.condition : 'Raw', card.rookie && 'Rookie', card.auto && 'Autograph'].filter(Boolean).join(', ');
  return <><span className="sr-only">{summary}</span><CardArtImage {...props} /></>;
}

function CardArtImage({ card, className = '', uniform = false }) {
  const graded = isGraded(card);
  const [grader, ...rest] = (card.condition || '').split(' ');
  const g = GRADER[grader] || GRADER.PSA;
  const inner = card.photo ? (
    <img src={card.photo} alt="" className="absolute inset-0 h-full w-full rounded-[4cqw] object-cover" />
  ) : (
    <Face card={card} />
  );

  if (!graded && uniform) {
    // Same footprint as a slab so mixed grids line up.
    return (
      <div aria-hidden="true" className={`relative flex aspect-[5/7.9] w-full items-center justify-center ${className}`}>
        <div className="@container relative aspect-[5/7] w-[92%]">
          <div className="absolute inset-0 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)] rounded-[5cqw]">{inner}</div>
        </div>
      </div>
    );
  }
  if (!graded) {
    return (
      <div aria-hidden="true" className={`@container relative aspect-[5/7] w-full ${className}`}>
        <div className="absolute inset-0 shadow-[0_18px_40px_-16px_rgba(0,0,0,0.8)] rounded-[5cqw]">{inner}</div>
      </div>
    );
  }
  return (
    <div aria-hidden="true" className={`@container relative aspect-[5/7.9] w-full ${className}`}>
      <div className="absolute inset-0 rounded-[5cqw] border border-white/15 bg-gradient-to-b from-white/[0.10] to-white/[0.03] p-[3.5cqw] shadow-[0_18px_40px_-16px_rgba(0,0,0,0.85)]">
        <div className="flex h-[15%] items-center justify-between rounded-[2.5cqw] px-[4cqw]" style={{ background: g.label }}>
          <div className="min-w-0">
            <div className="truncate text-[4.4cqw] font-semibold uppercase leading-tight" style={{ color: grader === 'SGC' ? '#e8e8ea' : '#1b1b22' }}>{card.year} {card.set}</div>
            <div className="truncate text-[4.4cqw] font-semibold uppercase leading-tight" style={{ color: grader === 'SGC' ? '#b9b9c0' : '#4a4a55' }}>{card.player}</div>
          </div>
          <div className="ml-[2cqw] text-right" style={{ color: g.ink }}>
            <div className="text-[4cqw] font-bold leading-none">{grader}</div>
            <div className="text-[10cqw] font-extrabold leading-none">{rest.join(' ')}</div>
          </div>
        </div>
        <div className="relative mt-[3.5cqw] h-[calc(85%-3.5cqw)] px-[2cqw] pb-[1cqw]">
          <div className="@container relative h-full">{inner}</div>
        </div>
      </div>
    </div>
  );
}
