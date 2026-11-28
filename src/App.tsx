import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDown,
  ArrowUp,
  Article,
  CalendarBlank,
  CaretRight,
  Circle,
  Clock,
  Globe,
  Lightning,
  MapPin,
  Play,
  Plus,
  ArrowsClockwise,
  ShieldCheck,
  Target,
  Trophy,
  Users,
} from '@phosphor-icons/react'
import { detectLang, useDict, type Lang } from './i18n'

const MAX_OVERS = 20
const MAX_BALLS = MAX_OVERS * 6
const MATCH_KEY = 'cricket-site-match'

const TITANS = [
  'Arjun Mehta', 'Vikram Shah', 'Rohan Iyer', 'Kabir Singh', 'Dev Patel',
  'Aarav Nair', 'Sanjay Rao', 'Imran Khan', 'Rahul Verma', 'Karan Joshi', 'Nikhil Das',
]
const KINGS = [
  'Liam Carter', 'Owen Hughes', 'Jack Morgan', 'Ethan Price', 'Noah Bennett',
  'Lucas Reed', 'Mason Cole', 'Harry Doyle', 'Finn Walsh', 'Leo Grant', 'Sam Fletcher',
]
const KINGS_BOWLERS = ['Jack Morgan', 'Ethan Price', 'Lucas Reed', 'Mason Cole', 'Finn Walsh']
const TITANS_BOWLERS = ['Sanjay Rao', 'Imran Khan', 'Rahul Verma', 'Karan Joshi', 'Nikhil Das']

type BatterState = { name: string; runs: number; balls: number; fours: number; sixes: number; out: boolean; batted: boolean }
type BowlerState = { name: string; balls: number; runs: number; wickets: number; maidens: number }
type CommEntry = { type: string; batter?: string; bowler?: string; target?: number }
type Result = { kind: 'runs' | 'wickets' | 'tie'; margin: number; winner: 0 | 1 }

type MatchState = {
  innings: 1 | 2
  total: number
  wickets: number
  balls: number
  batters: BatterState[]
  striker: number
  nonStriker: number
  bowlers: BowlerState[]
  currentBowler: number
  thisOver: string[]
  overs: string[][]
  partnership: { runs: number; balls: number }
  commentary: CommEntry[]
  firstTotal: number | null
  target: number | null
  result: Result | null
}

function mkBatter(name: string, runs = 0, balls = 0, fours = 0, sixes = 0, out = false, batted = false): BatterState {
  return { name, runs, balls, fours, sixes, out, batted }
}
function mkBowler(name: string, balls = 0, runs = 0, wickets = 0, maidens = 0): BowlerState {
  return { name, balls, runs, wickets, maidens }
}

function initialMatch(): MatchState {
  const batters = TITANS.map((n) => mkBatter(n))
  batters[0] = mkBatter('Arjun Mehta', 12, 8, 2, 0, true, true)
  batters[1] = mkBatter('Vikram Shah', 24, 16, 3, 0, true, true)
  batters[2] = mkBatter('Rohan Iyer', 31, 20, 4, 0, true, true)
  batters[3] = mkBatter('Kabir Singh', 7, 5, 1, 0, true, true)
  batters[4] = mkBatter('Dev Patel', 48, 31, 5, 1, false, true)
  batters[5] = mkBatter('Aarav Nair', 16, 12, 2, 0, false, true)
  const bowlers = KINGS_BOWLERS.map((n) => mkBowler(n))
  bowlers[0] = mkBowler('Jack Morgan', 30, 38, 2)
  bowlers[1] = mkBowler('Ethan Price', 30, 41, 1)
  bowlers[2] = mkBowler('Lucas Reed', 32, 59, 1)
  return {
    innings: 1,
    total: 138,
    wickets: 4,
    balls: 92,
    batters,
    striker: 4,
    nonStriker: 5,
    bowlers,
    currentBowler: 2,
    thisOver: ['1', '4'],
    overs: [],
    partnership: { runs: 64, balls: 43 },
    commentary: [],
    firstTotal: null,
    target: null,
    result: null,
  }
}

function freshInnings(battingNames: string[], bowlingNames: string[], innings: 1 | 2, firstTotal: number): MatchState {
  const target = firstTotal + 1
  return {
    innings,
    total: 0,
    wickets: 0,
    balls: 0,
    batters: battingNames.map((n) => mkBatter(n)),
    striker: 0,
    nonStriker: 1,
    bowlers: bowlingNames.map((n) => mkBowler(n)),
    currentBowler: 0,
    thisOver: [],
    overs: [],
    partnership: { runs: 0, balls: 0 },
    commentary: [{ type: 'chaseStart', target }],
    firstTotal,
    target,
    result: null,
  }
}

function loadMatch(): MatchState {
  try {
    const raw = localStorage.getItem(MATCH_KEY)
    if (!raw) return initialMatch()
    const parsed = JSON.parse(raw) as MatchState
    if (parsed && typeof parsed.total === 'number' && Array.isArray(parsed.batters) && parsed.batters.length === 11) {
      return parsed
    }
  } catch {
    // fall through
  }
  return initialMatch()
}

function oversLabel(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`
}
function runRate(total: number, balls: number): string {
  if (balls === 0) return '0.00'
  return (total / (balls / 6)).toFixed(2)
}
function bowlerOvers(b: BowlerState): string {
  return oversLabel(b.balls)
}
function bowlerEcon(b: BowlerState): string {
  if (b.balls === 0) return '0.00'
  return (b.runs / (b.balls / 6)).toFixed(2)
}

type Outcome = { kind: 'dot' | 'one' | 'two' | 'four' | 'six' | 'wicket'; runs: number; symbol: string }
function randomOutcome(): Outcome {
  const r = Math.random()
  if (r < 0.3) return { kind: 'dot', runs: 0, symbol: '•' }
  if (r < 0.58) return { kind: 'one', runs: 1, symbol: '1' }
  if (r < 0.7) return { kind: 'two', runs: 2, symbol: '2' }
  if (r < 0.82) return { kind: 'four', runs: 4, symbol: '4' }
  if (r < 0.88) return { kind: 'six', runs: 6, symbol: '6' }
  return { kind: 'wicket', runs: 0, symbol: 'W' }
}

function applyBall(prev: MatchState): MatchState {
  if (prev.result) return prev
  const s: MatchState = JSON.parse(JSON.stringify(prev)) as MatchState
  const out = randomOutcome()
  const striker = s.batters[s.striker]
  const bowler = s.bowlers[s.currentBowler]
  const comm: CommEntry = { type: out.kind, batter: striker.name, bowler: bowler.name }

  s.balls += 1
  bowler.balls += 1
  striker.balls += 1
  s.partnership.balls += 1
  s.thisOver.push(out.symbol)

  if (out.kind === 'wicket') {
    striker.out = true
    s.wickets += 1
    bowler.wickets += 1
    s.commentary = [...s.commentary, comm]
    s.partnership = { runs: 0, balls: 0 }
    const nextIdx = s.batters.findIndex((b) => !b.batted)
    if (nextIdx !== -1 && s.wickets < 10) {
      s.batters[nextIdx].batted = true
      s.striker = nextIdx
    }
  } else {
    striker.runs += out.runs
    s.total += out.runs
    bowler.runs += out.runs
    s.partnership.runs += out.runs
    if (out.kind === 'four') striker.fours += 1
    if (out.kind === 'six') striker.sixes += 1
    s.commentary = [...s.commentary, comm]
    if (out.runs % 2 === 1) {
      const tmp = s.striker
      s.striker = s.nonStriker
      s.nonStriker = tmp
    }
  }

  // Target reached in the chase
  if (s.innings === 2 && s.target !== null && s.total >= s.target) {
    s.result = { kind: 'wickets', margin: 10 - s.wickets, winner: 1 }
    s.overs = [...s.overs, s.thisOver]
    s.thisOver = []
    return s
  }

  // Over complete
  if (s.balls % 6 === 0) {
    const overRuns = s.thisOver.reduce((acc, sym) => acc + (sym === '•' || sym === 'W' ? 0 : Number(sym)), 0)
    if (overRuns === 0) bowler.maidens += 1
    s.overs = [...s.overs, s.thisOver]
    s.thisOver = []
    const tmp = s.striker
    s.striker = s.nonStriker
    s.nonStriker = tmp
    if (s.balls < MAX_BALLS && !s.result) {
      s.currentBowler = (s.currentBowler + 1) % s.bowlers.length
      s.commentary = [...s.commentary, { type: 'overEnd' }]
    }
  }

  // Innings end: all out or 20 overs
  if (s.wickets >= 10 || s.balls >= MAX_BALLS) {
    if (s.innings === 1) {
      const next = freshInnings(KINGS, TITANS_BOWLERS, 2, s.total)
      next.commentary = [
        { type: 'inningsEnd' },
        { type: 'chaseStart', target: s.total + 1 },
      ]
      return next
    }
    const first = s.firstTotal ?? 0
    if (s.total > first) {
      s.result = { kind: 'wickets', margin: 10 - s.wickets, winner: 1 }
    } else if (s.total < first) {
      s.result = { kind: 'runs', margin: first - s.total, winner: 0 }
    } else {
      s.result = { kind: 'tie', margin: 0, winner: 0 }
    }
  }
  return s
}

const PLAYERS = [
  { name: 'Dev Patel', team: 'Red Titans', role: 'batter', matches: 12, runs: 486, avg: 44.2, sr: 152.4 },
  { name: 'Rohan Iyer', team: 'Red Titans', role: 'batter', matches: 12, runs: 412, avg: 37.5, sr: 138.9 },
  { name: 'Liam Carter', team: 'Coastal Kings', role: 'batter', matches: 11, runs: 398, avg: 39.8, sr: 145.1 },
  { name: 'Noah Bennett', team: 'Coastal Kings', role: 'keeper', matches: 11, runs: 341, avg: 34.1, sr: 129.6 },
  { name: 'Omar Farouk', team: 'Desert Falcons', role: 'allrounder', matches: 12, runs: 322, avg: 29.3, sr: 141.2 },
  { name: 'Jack Morgan', team: 'Coastal Kings', role: 'bowler', matches: 11, runs: 96, avg: 12.0, sr: 88.4 },
  { name: 'Sanjay Rao', team: 'Red Titans', role: 'bowler', matches: 12, runs: 74, avg: 9.3, sr: 76.1 },
  { name: 'Ayaan Mir', team: 'Northern Wolves', role: 'batter', matches: 10, runs: 365, avg: 40.6, sr: 149.8 },
] as const

const POINTS = [
  { team: 'Red Titans', played: 12, won: 9, lost: 3, points: 18, nrr: 1.42 },
  { team: 'Coastal Kings', played: 12, won: 8, lost: 4, points: 16, nrr: 0.87 },
  { team: 'Desert Falcons', played: 12, won: 7, lost: 5, points: 14, nrr: 0.34 },
  { team: 'Northern Wolves', played: 12, won: 6, lost: 6, points: 12, nrr: -0.12 },
  { team: 'City Strikers', played: 12, won: 4, lost: 8, points: 8, nrr: -0.68 },
  { team: 'Harbour Sharks', played: 12, won: 2, lost: 10, points: 4, nrr: -1.53 },
]

const FIXTURES = [
  { date: '2026-12-02', home: 'Red Titans', away: 'Desert Falcons', venue: 'Boundary Oval, Red City', done: false },
  { date: '2026-12-04', home: 'Coastal Kings', away: 'Northern Wolves', venue: 'Harbour Ground, Coast City', done: false },
  { date: '2026-12-06', home: 'City Strikers', away: 'Harbour Sharks', venue: 'City Arena', done: false },
  { date: '2026-12-09', home: 'Desert Falcons', away: 'Coastal Kings', venue: 'Dune Park, Oasis Town', done: false },
  { date: '2026-12-12', home: 'Northern Wolves', away: 'Red Titans', venue: 'Wolf Den, North City', done: false },
  { date: '2026-11-25', home: 'Harbour Sharks', away: 'City Strikers', venue: 'Harbour Ground, Coast City', done: true },
]

const ALL_TEAMS = ['Red Titans', 'Coastal Kings', 'Desert Falcons', 'Northern Wolves', 'City Strikers', 'Harbour Sharks']

function commText(t: (p: string) => string, c: CommEntry): string {
  let line = t(`comm.${c.type}`)
  if (c.batter) line = line.replace('{batter}', c.batter)
  if (c.bowler) line = line.replace('{bowler}', c.bowler)
  if (c.target !== undefined) line = line.replace('{target}', String(c.target))
  return line
}

export default function App() {
  const [lang, setLang] = useState<Lang>(() => detectLang())
  const { t } = useDict(lang)
  const [match, setMatch] = useState<MatchState>(() => loadMatch())
  const [playerSort, setPlayerSort] = useState<{ key: 'runs' | 'avg' | 'sr' | 'matches'; dir: 1 | -1 }>({ key: 'runs', dir: -1 })
  const [tableSort, setTableSort] = useState<{ key: 'points' | 'won' | 'nrr' | 'played'; dir: 1 | -1 }>({ key: 'points', dir: -1 })
  const [teamFilter, setTeamFilter] = useState<string>('all')

  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
    try {
      localStorage.setItem('cricket-site-lang', lang)
    } catch {
      // ignore
    }
  }, [lang])

  useEffect(() => {
    try {
      localStorage.setItem(MATCH_KEY, JSON.stringify(match))
    } catch {
      // ignore
    }
  }, [match])

  const battingTeam = match.innings === 1 ? t('match.teamA') : t('match.teamB')
  const bowlingTeam = match.innings === 1 ? t('match.teamB') : t('match.teamA')
  const striker = match.batters[match.striker]
  const nonStriker = match.batters[match.nonStriker]
  const bowler = match.bowlers[match.currentBowler]
  const ballsLeft = MAX_BALLS - match.balls
  const needRuns = match.target !== null ? Math.max(0, match.target - match.total) : null
  const reqRate = needRuns !== null && ballsLeft > 0 ? (needRuns / (ballsLeft / 6)).toFixed(2) : '0.00'
  const commentary = useMemo(() => [...match.commentary].reverse(), [match.commentary])

  const resultText = useMemo(() => {
    if (!match.result) return null
    if (match.result.kind === 'tie') return t('live.tie')
    const winner = match.result.winner === 0 ? t('match.teamA') : t('match.teamB')
    if (match.result.kind === 'runs') {
      return `${winner} ${t('live.winByRuns').replace('{margin}', String(match.result.margin))}`
    }
    return `${winner} ${t('live.winByWickets').replace('{margin}', String(match.result.margin))}`
  }, [match.result, t])

  function simulateBall() {
    setMatch((m) => applyBall(m))
  }
  function simulateOver() {
    setMatch((m) => {
      let s = m
      for (let i = 0; i < 6 && !s.result; i++) {
        const before = s.balls
        s = applyBall(s)
        if (s.balls === before) break
      }
      return s
    })
  }
  function resetMatch() {
    setMatch(initialMatch())
  }

  const sortedPlayers = useMemo(() => {
    const arr = [...PLAYERS]
    arr.sort((a, b) => (a[playerSort.key] - b[playerSort.key]) * playerSort.dir)
    return arr
  }, [playerSort])

  const sortedTable = useMemo(() => {
    const arr = [...POINTS]
    arr.sort((a, b) => (a[tableSort.key] - b[tableSort.key]) * tableSort.dir)
    return arr
  }, [tableSort])

  const filteredFixtures = useMemo(
    () => (teamFilter === 'all' ? FIXTURES : FIXTURES.filter((f) => f.home === teamFilter || f.away === teamFilter)),
    [teamFilter],
  )

  function sortBtn(label: string, active: boolean, dir: 1 | -1, onClick: () => void) {
    return (
      <button onClick={onClick} className="inline-flex items-center gap-1 font-semibold hover:text-red-700">
        {label}
        {active ? (dir === -1 ? <ArrowDown size={13} /> : <ArrowUp size={13} />) : null}
      </button>
    )
  }

  return (
    <div className="min-h-screen">
      {/* NAV */}
      <header className="sticky top-0 z-40 border-b-4 border-red-700 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <a href="#top" className="flex items-center gap-2">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-red-600 text-white">
              <Circle size={26} weight="fill" />
            </span>
            <span className="leading-tight">
              <span className="font-display block text-2xl font-black tracking-tight text-red-700">{t('nav.brand')}</span>
              <span className="block text-[11px] font-semibold uppercase tracking-widest text-neutral-500">{t('nav.tagline')}</span>
            </span>
          </a>
          <nav className="hidden items-center gap-5 text-sm font-semibold md:flex">
            <a className="hover:text-red-700" href="#live">{t('nav.live')}</a>
            <a className="hover:text-red-700" href="#players">{t('nav.players')}</a>
            <a className="hover:text-red-700" href="#table">{t('nav.table')}</a>
            <a className="hover:text-red-700" href="#fixtures">{t('nav.fixtures')}</a>
            <a className="hover:text-red-700" href="#news">{t('nav.news')}</a>
          </nav>
          <button
            onClick={() => setLang(lang === 'en' ? 'ar' : 'en')}
            className="inline-flex items-center gap-1.5 rounded-full border border-red-700 px-3 py-1.5 text-sm font-bold text-red-700 hover:bg-red-50"
          >
            <Globe size={16} />
            {t('nav.langName')}
          </button>
        </div>
      </header>

      {/* HERO */}
      <section id="top" className="bg-red-600 text-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 md:grid-cols-2 md:py-16">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-widest">
              <Lightning size={14} weight="fill" /> {t('hero.eyebrow')}
            </p>
            <h1 className="font-display text-4xl font-black leading-tight md:text-6xl">{t('hero.title')}</h1>
            <p className="mt-4 max-w-lg text-lg text-red-100">{t('hero.subtitle')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href="#live" className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-3 font-bold text-red-700 hover:bg-red-50">
                <Play size={18} weight="fill" /> {t('hero.ctaLive')}
              </a>
              <a href="#table" className="inline-flex items-center gap-2 rounded-full border-2 border-white px-5 py-3 font-bold hover:bg-white/10">
                <Trophy size={18} /> {t('hero.ctaTable')}
              </a>
            </div>
            <p className="mt-5 text-xs font-semibold uppercase tracking-wider text-red-200">{t('hero.demoNote')}</p>
          </div>
          <div className="relative">
            <div className="rounded-3xl bg-red-700 p-6 shadow-2xl">
              <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-red-200">
                <span>{t('live.liveNow')} · {battingTeam} {t('fixtures.vs')} {bowlingTeam}</span>
                <span>{t('match.venueName')}</span>
              </div>
              <div className="mt-4 flex items-end justify-between">
                <div>
                  <div className="font-display text-7xl font-black leading-none md:text-8xl">
                    {match.total}<span className="text-4xl text-red-300">/{match.wickets}</span>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-red-100">
                    {oversLabel(match.balls)} {t('live.overs')} · {t('live.runRate')} {runRate(match.total, match.balls)}
                  </div>
                </div>
                <svg viewBox="0 0 120 120" className="h-28 w-28 shrink-0 md:h-36 md:w-36" role="img" aria-label="Cricket ball">
                  <circle cx="60" cy="60" r="52" fill="#fff" />
                  <path d="M38 22 Q52 60 38 98 M82 22 Q68 60 82 98" stroke="#d90429" strokeWidth="4" fill="none" />
                  <circle cx="60" cy="60" r="52" fill="none" stroke="#a8001f" strokeWidth="3" />
                </svg>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-xl bg-red-800/70 px-2 py-3">
                  <div className="font-display text-2xl font-black">{t('hero.statScore')}</div>
                  <div className="text-[11px] font-semibold text-red-200">{t('hero.statScoreLabel')}</div>
                </div>
                <div className="rounded-xl bg-red-800/70 px-2 py-3">
                  <div className="font-display text-2xl font-black">{t('hero.statTeams')}</div>
                  <div className="text-[11px] font-semibold text-red-200">{t('hero.statTeamsLabel')}</div>
                </div>
                <div className="rounded-xl bg-red-800/70 px-2 py-3">
                  <div className="font-display text-2xl font-black">{t('hero.statMatches')}</div>
                  <div className="text-[11px] font-semibold text-red-200">{t('hero.statMatchesLabel')}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE SCOREBOARD */}
      <section id="live" className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-black text-red-700 md:text-4xl">{t('live.title')}</h2>
            <p className="mt-1 text-neutral-600">{t('live.subtitle')}</p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-sm font-bold text-white">
            <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
            {t('live.liveNow')}
          </span>
        </div>

        {match.result && resultText && (
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-red-600 px-5 py-4 text-white shadow-lg">
            <Trophy size={28} weight="fill" />
            <div>
              <div className="text-xs font-bold uppercase tracking-widest text-red-200">{t('live.result')} · {t('live.matchOver')}</div>
              <div className="font-display text-xl font-black">{resultText}</div>
            </div>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {/* Score card */}
          <div className="rounded-3xl border-2 border-red-100 bg-white p-6 shadow-sm lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="font-bold text-neutral-500">
                {match.innings === 1 ? t('live.firstInnings') : t('live.secondInnings')} · {battingTeam} {t('fixtures.vs')} {bowlingTeam}
              </span>
              <span className="rounded-full bg-red-50 px-3 py-1 font-bold text-red-700">
                {match.innings === 1 ? t('live.innings1') : t('live.innings2')}
              </span>
            </div>
            <div className="mt-4 flex flex-wrap items-end gap-x-6 gap-y-2">
              <div className="font-display text-6xl font-black leading-none text-red-700 md:text-7xl">
                {match.total}<span className="text-3xl text-neutral-400">/{match.wickets}</span>
              </div>
              <div className="text-sm font-semibold text-neutral-600">
                <div>{oversLabel(match.balls)} {t('live.overs')} · {t('live.runRate')} {runRate(match.total, match.balls)}</div>
                <div>{t('live.ballsLeft')}: {ballsLeft}</div>
                {match.target !== null && (
                  <div className="text-red-700">
                    {t('live.target')}: {match.target} · {needRuns} {t('live.needRuns')} · {t('live.reqRate')} {reqRate}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl bg-red-50 p-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-red-700">{t('live.batsmen')}</h3>
                <div className="mt-2 space-y-1 text-sm">
                  <div className="flex justify-between font-bold">
                    <span>{striker.name} {t('live.striker')}</span>
                    <span>{striker.runs} ({striker.balls}) · {striker.fours}×4 {striker.sixes}×6</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{nonStriker.name}</span>
                    <span>{nonStriker.runs} ({nonStriker.balls}) · {nonStriker.fours}×4 {nonStriker.sixes}×6</span>
                  </div>
                </div>
                <div className="mt-3 border-t border-red-100 pt-2 text-sm">
                  <span className="font-bold text-red-700">{t('live.partnership')}:</span> {match.partnership.runs} {t('live.runs')} ({match.partnership.balls} {t('live.balls')})
                </div>
              </div>
              <div className="rounded-2xl bg-neutral-100 p-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-neutral-500">{t('live.bowler')}</h3>
                <div className="mt-2 text-sm">
                  <div className="flex justify-between font-bold">
                    <span>{bowler.name}</span>
                    <span>{bowlerOvers(bowler)} · {bowler.runs} {t('live.runs')} · {bowler.wickets} {t('live.wickets')}</span>
                  </div>
                  <div className="mt-1 flex justify-between text-neutral-600">
                    <span>{t('live.economy')}: {bowlerEcon(bowler)}</span>
                    <span>{t('live.maidens')}: {bowler.maidens}</span>
                  </div>
                </div>
                <div className="mt-3 border-t border-neutral-200 pt-2 text-sm">
                  <span className="font-bold">{t('live.thisOver')}:</span>{' '}
                  {match.thisOver.length === 0 ? (
                    <span className="text-neutral-500">—</span>
                  ) : (
                    match.thisOver.map((b, i) => (
                      <span
                        key={i}
                        className={`mx-0.5 inline-grid h-7 w-7 place-items-center rounded-full text-xs font-black ${
                          b === 'W' ? 'bg-red-600 text-white' : b === '4' || b === '6' ? 'bg-red-100 text-red-700' : 'bg-white text-neutral-700'
                        }`}
                      >
                        {b}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {match.overs.length > 0 && (
              <div className="mt-4 text-sm">
                <span className="font-bold">{t('live.overHistory')}:</span>{' '}
                {match.overs.map((o, i) => (
                  <span key={i} className="mx-1 inline-block rounded-md bg-neutral-100 px-2 py-0.5 font-mono text-xs">
                    {i + 1}. {o.join(' ')}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={simulateBall}
                disabled={!!match.result}
                className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-3 font-bold text-white hover:bg-red-700 disabled:opacity-40"
              >
                <Play size={18} weight="fill" /> {t('live.simulate')}
              </button>
              <button
                onClick={simulateOver}
                disabled={!!match.result}
                className="inline-flex items-center gap-2 rounded-full border-2 border-red-600 px-5 py-3 font-bold text-red-700 hover:bg-red-50 disabled:opacity-40"
              >
                <Plus size={18} /> {t('live.simulateOver')}
              </button>
              <button
                onClick={resetMatch}
                className="inline-flex items-center gap-2 rounded-full border-2 border-neutral-300 px-5 py-3 font-bold text-neutral-700 hover:bg-neutral-100"
              >
                <ArrowsClockwise size={18} /> {t('live.reset')}
              </button>
            </div>
          </div>

          {/* Match center + commentary */}
          <div className="space-y-6">
            <div className="rounded-3xl border-2 border-red-100 bg-white p-6 shadow-sm">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-red-700">
                <Target size={16} /> {t('live.status')}
              </h3>
              <dl className="mt-3 space-y-2 text-sm">
                <div className="flex justify-between gap-3"><dt className="font-semibold text-neutral-500">{t('live.venue')}</dt><dd className="text-end font-bold">{t('match.venueName')}</dd></div>
                <div className="flex justify-between gap-3"><dt className="font-semibold text-neutral-500">{t('live.toss')}</dt><dd className="text-end font-bold">{t('match.tossText')}</dd></div>
                <div className="flex justify-between gap-3"><dt className="font-semibold text-neutral-500">{t('live.status')}</dt><dd className="text-end font-bold">{match.result ? t('live.matchOver') : t('match.statusText')}</dd></div>
                <div className="flex justify-between gap-3"><dt className="font-semibold text-neutral-500">{t('live.partnership')}</dt><dd className="text-end font-bold">{match.partnership.runs} ({match.partnership.balls})</dd></div>
              </dl>
            </div>
            <div className="rounded-3xl border-2 border-red-100 bg-white p-6 shadow-sm">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-red-700">
                <Article size={16} /> {t('live.commentary')}
              </h3>
              {commentary.length === 0 ? (
                <p className="mt-3 text-sm text-neutral-500">{t('live.noCommentary')}</p>
              ) : (
                <ul className="mt-3 max-h-64 space-y-2 overflow-y-auto text-sm">
                  {commentary.map((c, i) => (
                    <li key={i} className="rounded-xl bg-red-50 px-3 py-2 leading-snug">
                      {commText(t, c)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* PLAYERS */}
      <section id="players" className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="font-display text-3xl font-black text-red-700 md:text-4xl">{t('players.title')}</h2>
          <p className="mt-1 text-neutral-600">{t('players.subtitle')}</p>
          <div className="mt-6 overflow-x-auto rounded-3xl border-2 border-red-100">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="bg-red-600 text-start text-white">
                  <th className="px-4 py-3 text-start">{t('players.name')}</th>
                  <th className="px-4 py-3 text-start">{t('players.team')}</th>
                  <th className="px-4 py-3 text-start">{t('players.role')}</th>
                  <th className="px-4 py-3 text-start">{sortBtn(t('players.matches'), playerSort.key === 'matches', playerSort.dir, () => setPlayerSort({ key: 'matches', dir: playerSort.dir === -1 ? 1 : -1 }))}</th>
                  <th className="px-4 py-3 text-start">{sortBtn(t('players.runs'), playerSort.key === 'runs', playerSort.dir, () => setPlayerSort({ key: 'runs', dir: playerSort.dir === -1 ? 1 : -1 }))}</th>
                  <th className="px-4 py-3 text-start">{sortBtn(t('players.average'), playerSort.key === 'avg', playerSort.dir, () => setPlayerSort({ key: 'avg', dir: playerSort.dir === -1 ? 1 : -1 }))}</th>
                  <th className="px-4 py-3 text-start">{sortBtn(t('players.strikeRate'), playerSort.key === 'sr', playerSort.dir, () => setPlayerSort({ key: 'sr', dir: playerSort.dir === -1 ? 1 : -1 }))}</th>
                </tr>
              </thead>
              <tbody>
                {sortedPlayers.map((p) => (
                  <tr key={p.name} className="border-t border-red-50 hover:bg-red-50/50">
                    <td className="px-4 py-3 font-bold">{p.name}</td>
                    <td className="px-4 py-3">{p.team}</td>
                    <td className="px-4 py-3">{t(`players.role${p.role === 'allrounder' ? 'Allrounder' : p.role === 'batter' ? 'Batter' : p.role === 'bowler' ? 'Bowler' : 'Keeper'}`)}</td>
                    <td className="px-4 py-3">{p.matches}</td>
                    <td className="px-4 py-3 font-bold text-red-700">{p.runs}</td>
                    <td className="px-4 py-3">{p.avg.toFixed(1)}</td>
                    <td className="px-4 py-3">{p.sr.toFixed(1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* POINTS TABLE */}
      <section id="table" className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="font-display text-3xl font-black text-red-700 md:text-4xl">{t('table.title')}</h2>
        <p className="mt-1 text-neutral-600">{t('table.subtitle')}</p>
        <div className="mt-6 overflow-x-auto rounded-3xl border-2 border-red-100 bg-white">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="bg-red-600 text-start text-white">
                <th className="px-4 py-3 text-start">#</th>
                <th className="px-4 py-3 text-start">{t('table.team')}</th>
                <th className="px-4 py-3 text-start">{sortBtn(t('table.played'), tableSort.key === 'played', tableSort.dir, () => setTableSort({ key: 'played', dir: tableSort.dir === -1 ? 1 : -1 }))}</th>
                <th className="px-4 py-3 text-start">{sortBtn(t('table.won'), tableSort.key === 'won', tableSort.dir, () => setTableSort({ key: 'won', dir: tableSort.dir === -1 ? 1 : -1 }))}</th>
                <th className="px-4 py-3 text-start">{t('table.lost')}</th>
                <th className="px-4 py-3 text-start">{sortBtn(t('table.points'), tableSort.key === 'points', tableSort.dir, () => setTableSort({ key: 'points', dir: tableSort.dir === -1 ? 1 : -1 }))}</th>
                <th className="px-4 py-3 text-start">{sortBtn(t('table.nrr'), tableSort.key === 'nrr', tableSort.dir, () => setTableSort({ key: 'nrr', dir: tableSort.dir === -1 ? 1 : -1 }))}</th>
              </tr>
            </thead>
            <tbody>
              {sortedTable.map((row, i) => (
                <tr key={row.team} className={`border-t border-red-50 ${i === 0 ? 'bg-red-50 font-bold' : ''} hover:bg-red-50/50`}>
                  <td className="px-4 py-3 font-black text-red-700">{i + 1}</td>
                  <td className="px-4 py-3 font-bold">{row.team}</td>
                  <td className="px-4 py-3">{row.played}</td>
                  <td className="px-4 py-3">{row.won}</td>
                  <td className="px-4 py-3">{row.lost}</td>
                  <td className="px-4 py-3 font-bold text-red-700">{row.points}</td>
                  <td className="px-4 py-3">{row.nrr > 0 ? '+' : ''}{row.nrr.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FIXTURES */}
      <section id="fixtures" className="bg-white">
        <div className="mx-auto max-w-6xl px-4 py-12">
          <h2 className="font-display text-3xl font-black text-red-700 md:text-4xl">{t('fixtures.title')}</h2>
          <p className="mt-1 text-neutral-600">{t('fixtures.subtitle')}</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              onClick={() => setTeamFilter('all')}
              className={`rounded-full px-4 py-2 text-sm font-bold ${teamFilter === 'all' ? 'bg-red-600 text-white' : 'border border-red-200 text-red-700 hover:bg-red-50'}`}
            >
              {t('fixtures.all')}
            </button>
            {ALL_TEAMS.map((team) => (
              <button
                key={team}
                onClick={() => setTeamFilter(team)}
                className={`rounded-full px-4 py-2 text-sm font-bold ${teamFilter === team ? 'bg-red-600 text-white' : 'border border-red-200 text-red-700 hover:bg-red-50'}`}
              >
                {team}
              </button>
            ))}
          </div>
          {filteredFixtures.length === 0 ? (
            <p className="mt-6 text-neutral-500">{t('fixtures.noFixtures')}</p>
          ) : (
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredFixtures.map((f) => (
                <article key={`${f.date}-${f.home}`} className="rounded-3xl border-2 border-red-100 p-5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1 text-neutral-500">
                      <CalendarBlank size={14} /> {f.date}
                    </span>
                    <span className={`rounded-full px-2 py-0.5 ${f.done ? 'bg-neutral-100 text-neutral-600' : 'bg-red-100 text-red-700'}`}>
                      {f.done ? t('fixtures.completed') : t('fixtures.upcoming')}
                    </span>
                  </div>
                  <h3 className="font-display mt-3 text-lg font-black leading-snug">
                    {f.home} <span className="text-red-600">{t('fixtures.vs')}</span> {f.away}
                  </h3>
                  <p className="mt-2 flex items-center gap-1 text-sm text-neutral-500">
                    <MapPin size={14} /> {f.venue}
                  </p>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* NEWS */}
      <section id="news" className="mx-auto max-w-6xl px-4 py-12">
        <h2 className="font-display text-3xl font-black text-red-700 md:text-4xl">{t('news.title')}</h2>
        <p className="mt-1 text-neutral-600">{t('news.subtitle')}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {(['a1', 'a2', 'a3', 'a4'] as const).map((a, i) => (
            <article key={a} className={`rounded-3xl border-2 border-red-100 bg-white p-6 ${i === 0 ? 'sm:col-span-2' : ''}`}>
              <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
                <Article size={13} /> {t('footer.demo')}
              </span>
              <h3 className="font-display mt-3 text-xl font-black leading-snug">{t(`news.${a}t`)}</h3>
              <p className="mt-2 text-sm leading-relaxed text-neutral-600">{t(`news.${a}e`)}</p>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-red-700">
                {t('news.readMore')} <CaretRight size={14} />
              </span>
            </article>
          ))}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="bg-red-950 text-red-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-6 px-4 py-10">
          <div>
            <div className="font-display text-2xl font-black text-white">{t('nav.brand')}</div>
            <p className="mt-1 max-w-md text-sm text-red-200">{t('footer.note')}</p>
            <p className="mt-3 flex items-start gap-2 text-xs text-red-300">
              <ShieldCheck size={15} className="mt-0.5 shrink-0" />
              {t('footer.source')}
            </p>
          </div>
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Users size={18} />
            <Clock size={18} />
            <span>{t('footer.demo')}</span>
          </div>
        </div>
      </footer>
    </div>
  )
}
