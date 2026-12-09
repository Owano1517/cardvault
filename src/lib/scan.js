import { GRADES } from './cards';

// Turns the text read off a card photo (front, back, or a grading-slab label) into form fields.
// Everything here is a best guess: the form marks scanned fields so they get checked.

const SETS = [
  // [canonical name, pattern]. More specific names come first so "Topps Chrome Update" beats "Topps".
  ['National Treasures', /NATIONAL\s+TREASURES/],
  ['Panini Flawless', /FLAWLESS/],
  ['Panini Immaculate', /IMMACULATE/],
  ['Topps Chrome Update', /TOPPS\s+CHROME\s+UPDATE|CHROME\s+UPDATE/],
  ['Topps Chrome', /TOPPS\s+CHROME/],
  ['Bowman Chrome', /BOWMAN\s+CHROME/],
  ['Bowman Draft', /BOWMAN\s+DRAFT/],
  ["Bowman's Best", /BOWMAN'?S\s+BEST/],
  ['Topps Finest', /\bFINEST\b/],
  ['Topps Heritage', /TOPPS\s+HERITAGE|\bHERITAGE\b/],
  ['Topps Stadium Club', /STADIUM\s+CLUB/],
  ['Topps Series 1', /TOPPS\s+SERIES\s+(?:1|ONE)\b/],
  ['Topps Update', /TOPPS\s+UPDATE/],
  ['Donruss Optic', /\bOPTIC\b/],
  ['Panini Prizm', /\bPRIZM\b/],
  ['Panini Select', /PANINI\s+SELECT|\bSELECT\s+(?:CONCOURSE|PREMIER|COURTSIDE|FIELD\s+LEVEL|CLUB\s+LEVEL)/],
  ['Panini Mosaic', /\bMOSAIC\b/],
  ['Panini Contenders', /\bCONTENDERS\b/],
  ['Panini Spectra', /\bSPECTRA\b/],
  ['Panini Obsidian', /\bOBSIDIAN\b/],
  ['Panini Phoenix', /\bPHOENIX\b(?!\s+SUNS)/],
  ['Panini Chronicles', /\bCHRONICLES\b/],
  ['Panini Hoops', /\bHOOPS\b/],
  ['Donruss Elite', /DONRUSS\s+ELITE/],
  ['Donruss', /\bDONRUSS\b/],
  ['Upper Deck', /UPPER\s+DECK/],
  ['Fleer', /\bFLEER\b/],
  ['Bowman', /\bBOWMAN\b/],
  ['Topps', /\bTOPPS\b/],
];

const COLORS = ['SILVER', 'GOLD', 'GREEN', 'BLUE', 'RED', 'ORANGE', 'PURPLE', 'BLACK', 'PINK', 'WHITE', 'BRONZE', 'TEAL', 'AQUA'];
const FINISHES = [['SUPERFRACTOR', 'Superfractor'], ['REFRACTOR', 'Refractor'], ['HOLO', 'Holo'], ['HYPER', 'Hyper'], ['WAVE', 'Wave'], ['SHIMMER', 'Shimmer'], ['MOJO', 'Mojo'], ['SCOPE', 'Scope'], ['CRACKED ICE', 'Cracked Ice']];

// Team nicknames tell us the sport, and keep "SAN ANTONIO SPURS" from being read as a player's name.
const TEAMS = {
  Basketball: 'HAWKS CELTICS NETS HORNETS BULLS CAVALIERS MAVERICKS NUGGETS PISTONS WARRIORS ROCKETS PACERS CLIPPERS LAKERS GRIZZLIES HEAT BUCKS TIMBERWOLVES PELICANS KNICKS THUNDER MAGIC 76ERS SIXERS SUNS BLAZERS TRAIL KINGS SPURS RAPTORS JAZZ WIZARDS NBA BASKETBALL',
  Football: 'CARDINALS FALCONS RAVENS BILLS PANTHERS BEARS BENGALS BROWNS COWBOYS BRONCOS LIONS PACKERS TEXANS COLTS JAGUARS CHIEFS RAIDERS CHARGERS RAMS DOLPHINS VIKINGS PATRIOTS SAINTS GIANTS JETS EAGLES STEELERS 49ERS NINERS SEAHAWKS BUCCANEERS TITANS COMMANDERS NFL FOOTBALL QUARTERBACK RECEIVER',
  Baseball: 'DIAMONDBACKS BRAVES ORIOLES SOX CUBS REDS GUARDIANS ROCKIES TIGERS ASTROS ROYALS ANGELS DODGERS MARLINS BREWERS TWINS METS YANKEES ATHLETICS PHILLIES PIRATES PADRES MARINERS RAYS RANGERS BLUE JAYS NATIONALS MLB BASEBALL PITCHER OUTFIELD INFIELD SHORTSTOP',
  // Nicknames other leagues also use (Panthers, Rangers, Jets, Kings) are left out so they keep their first sport.
  Hockey: 'BRUINS SABRES CANADIENS SENATORS LIGHTNING MAPLE LEAFS HURRICANES JACKETS DEVILS ISLANDERS FLYERS PENGUINS CAPITALS COYOTES BLACKHAWKS AVALANCHE STARS WILD PREDATORS BLUES DUCKS FLAMES OILERS SHARKS KRAKEN CANUCKS MAMMOTH NHL HOCKEY GOALIE GOALTENDER WINGER DEFENSEMAN',
  Soccer: 'FC UNITED REAL MADRID BARCELONA ARSENAL CHELSEA LIVERPOOL TOTTENHAM HOTSPUR BAYERN MUNCHEN DORTMUND JUVENTUS INTER PSG GERMAIN ATLETICO AJAX BENFICA PORTO MLS PREMIER BUNDESLIGA LALIGA SERIE UEFA FIFA SOCCER FUTBOL MIDFIELDER DEFENDER STRIKER GOALKEEPER',
};
const TEAM_SPORT = new Map(Object.entries(TEAMS).reverse().flatMap(([sport, words]) => words.split(' ').map((w) => [w, sport])));

// Words that are never part of a player's name.
const NOT_NAME = new Set([
  ...TEAM_SPORT.keys(),
  'PANINI', 'TOPPS', 'BOWMAN', 'DONRUSS', 'PRIZM', 'OPTIC', 'SELECT', 'MOSAIC', 'CHROME', 'UPDATE', 'DRAFT', 'FLEER', 'UPPER', 'DECK', 'HOOPS', 'CONTENDERS',
  'ROOKIE', 'CARD', 'CARDS', 'AUTO', 'AUTOGRAPH', 'AUTOGRAPHED', 'SIGNATURE', 'SIGNATURES', 'CERTIFIED', 'GEM', 'MINT', 'MT', 'NM', 'PSA', 'BGS', 'SGC', 'CGC', 'BECKETT', 'GRADE', 'GRADING',
  'REFRACTOR', 'PARALLEL', 'HOLO', 'SILVER', 'GOLD', 'COLLECTION', 'SERIES', 'EDITION', 'LIMITED', 'PRINTED', 'LICENSED', 'OFFICIALLY', 'PLAYERS', 'ASSOCIATION', 'INC', 'LLC', 'COPYRIGHT', 'RIGHTS', 'RESERVED',
  'HEIGHT', 'WEIGHT', 'BORN', 'HOME', 'DRAFTED', 'ACQUIRED', 'COLLEGE', 'POSITION', 'GUARD', 'FORWARD', 'CENTER', 'CAREER', 'TOTALS', 'SEASON', 'STATS', 'THE', 'AND', 'OF', 'FOR', 'WITH', 'NATIONAL', 'LEAGUE',
  'NEW', 'YORK', 'LOS', 'ANGELES', 'SAN', 'FRANCISCO', 'ANTONIO', 'DIEGO', 'GOLDEN', 'STATE', 'BAY', 'TAMPA', 'GREEN', 'KANSAS', 'CITY', 'LAS', 'VEGAS', 'OKLAHOMA', 'NEW', 'ORLEANS', 'ENGLAND', 'SALT', 'LAKE',
]);

const SPORT_HINTS = {
  Basketball: /\b(PTS|REB|AST|FG%|FT%|REBOUNDS|ASSISTS)\b/g,
  Football: /\b(YDS|TD|TDS|RUSHING|PASSING|RECEIVING|SACKS|INT)\b/g,
  Baseball: /\b(RBI|HR|AVG|ERA|INNINGS|AT-BATS|OPS|SB)\b/g,
  Hockey: /\b(PIM|GAA|SV%|SHG|PPG|PENALTY)\b/g,
  Soccer: /\b(APPS|CAPS|CLEAN SHEETS|ASSISTS PER 90|GOALKEEPER)\b/g,
};

const titleCase = (s) => s.toLowerCase().replace(/(^|[\s'.-])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/\bMc([a-z])/g, (m, c) => `Mc${c.toUpperCase()}`);

function findYear(up, maxYear) {
  const ok = (y) => y >= 1900 && y <= maxYear;
  const season = up.match(/\b((?:19|20)\d{2})\s?[-–]\s?(\d{2})\b/);
  if (season && ok(+season[1]) && (+season[2] === (+season[1] + 1) % 100)) return `${season[1]}-${season[2]}`;
  const lineStart = [...up.matchAll(/^\s*((?:19|20)\d{2})\b/gm)].map((m) => +m[1]).find(ok);
  if (lineStart) return String(lineStart);
  const copyright = [...up.matchAll(/(?:©|\(C\)|COPYRIGHT)\s*((?:19|20)\d{2})/g)].map((m) => +m[1]).find(ok);
  if (copyright) return String(copyright);
  const any = [...up.matchAll(/\b((?:19|20)\d{2})\b/g)].map((m) => +m[1]).find(ok);
  return any ? String(any) : null;
}

function findGrade(up) {
  const num = (re) => up.match(re)?.[1];
  let g = null;
  if (/\bPSA\b/.test(up)) {
    const n = num(/\b(?:GEM\s*-?\s*M(?:IN)?T|MINT|NM\s*-?\s*MT)\s*(10|9|8)\b/) || num(/\bPSA\s*(10|9|8)\b/)
      // On a PSA label the grade is a separate right-hand column, so it often lands at the end of another line.
      || (/\b(?:GEM\s*-?\s*M(?:IN)?T|MINT|NM\s*-?\s*MT)\b/.test(up) ? num(/(?:^|\s)(10|9|8)[ \t]*$/m) : null);
    if (n) g = `PSA ${n}`;
  } else if (/\b(?:BGS|BECKETT)\b/.test(up)) {
    const n = num(/\b(?:PRISTINE|GEM\s*MINT|MINT)\s*(10|9\.5|9)\b/) || num(/\b(10|9\.5|9)\b/);
    if (n) g = `BGS ${n}`;
  } else if (/\bSGC\b/.test(up)) {
    const n = num(/\bSGC\s*(10|9\.5|9)\b/) || num(/\b(?:GEM|MINT|PRISTINE)\D{0,6}(10|9\.5|9)\b/);
    if (n) g = `SGC ${n}`;
  } else if (/\bCGC\b/.test(up)) {
    const n = num(/\bCGC\s*(10|9\.5)\b/) || num(/\b(?:GEM|MINT|PRISTINE)\D{0,6}(10|9\.5)\b/);
    if (n) g = `CGC ${n}`;
  }
  return g && GRADES.includes(g) ? g : null;
}

function findCardNumber(up) {
  const hash = up.match(/(?:#|\bNO\.?\s)\s*([A-Z]{0,5}-?[A-Z]{0,3}\d{1,4}[A-Z]?)\b/);
  if (hash) return hash[1];
  // Codes like BCP-102 or RPA-VW, but not grading words like NM-MT or GEM-MT.
  const code = [...up.matchAll(/\b([A-Z]{1,5}-[A-Z0-9]{1,5})\b/g)].map((m) => m[1]).find((c) => /\d/.test(c) && !/^(NM|GEM|EX)-/.test(c));
  return code || null;
}

function findSerial(up) {
  // "045/150" is a serial number; "1/4/04" on a "Born:" line is a date.
  const m = [...up.matchAll(/\b(\d{1,4})\s?\/\s?(\d{1,4})\b/g)].find(({ 0: s, 1: a, 2: b, index }) => {
    const line = up.slice(up.lastIndexOf('\n', index) + 1, up.indexOf('\n', index) >>> 0);
    return +a >= 1 && +a <= +b && +b <= 5000 && up[index - 1] !== '/' && up[index + s.length] !== '/' && !/\bBORN\b|\bDOB\b/.test(line);
  });
  if (!m) return null;
  return +m[2] === 1 ? '1/1' : `/${+m[2]}`;
}

function findParallel(up, serial) {
  const color = COLORS.find((c) => new RegExp(`\\b${c}\\s+(?:PRIZM|REFRACTOR|WAVE|HOLO|SHIMMER|MOJO|PARALLEL|SCOPE|HYPER)`).test(up));
  const finish = FINISHES.find(([w]) => new RegExp(`\\b${w}\\b`).test(up))?.[1];
  const parts = [];
  if (color) parts.push(titleCase(color));
  if (finish && !(finish === 'Superfractor' && serial === '1/1' && parts.length)) parts.push(finish);
  if (serial) parts.push(serial);
  return parts.length ? parts.join(' ') : null;
}

function findSport(up) {
  const score = Object.fromEntries(Object.keys(TEAMS).map((s) => [s, 0]));
  for (const w of up.match(/[A-Z0-9]+/g) || []) { const s = TEAM_SPORT.get(w); if (s) score[s] += 3; }
  for (const [s, re] of Object.entries(SPORT_HINTS)) score[s] += (up.match(re) || []).length;
  const [best, n] = Object.entries(score).sort((a, b) => b[1] - a[1])[0];
  return n > 0 ? best : null;
}

function findPlayer(lines, up, knownPlayers) {
  const known = [...knownPlayers].sort((a, b) => b.length - a.length).find((p) => p && up.includes(p.toUpperCase()));
  if (known) return known;
  for (const raw of lines) {
    // Grading words from the label's right-hand column often end up on the name's line,
    // and so do badges printed next to the name (RC, AUTO, SP).
    const line = raw.replace(/\b(?:GEM\s*-?\s*M(?:IN)?T|MINT|NM\s*-?\s*MT|PRISTINE|PSA|BGS|SGC|CGC|RC|AUTO|SP|SSP|1ST)\b|\b\d+(?:\.\d)?\b/g, ' ').trim();
    if (!line) continue;
    const clean = line.replace(/[^A-Za-z'.\- ]/g, ' ').replace(/\s+/g, ' ').trim();
    const words = clean.split(' ');
    if (words.length < 2 || words.length > 3) continue;
    if (clean.length < 6 || clean.length > 32) continue;
    if (words.some((w) => w.replace(/[.'-]/g, '').length < 2 && !/^[A-Z]\.?$/.test(w))) continue; // allow initials like "C.J."
    if (words.some((w) => NOT_NAME.has(w.toUpperCase().replace(/[.']/g, '')))) continue;
    if (clean !== clean.toUpperCase() && !/^([A-Z][a-z'.-]+\s?){2,3}$/.test(clean)) continue; // ALL CAPS or Title Case only
    // Most of the line should be the name, not noise around it.
    if (clean.replace(/ /g, '').length < line.replace(/\s/g, '').length * 0.7) continue;
    return titleCase(clean);
  }
  return null;
}

/**
 * Reads card details out of OCR text. Returns only the fields it found:
 * { player, year, set, cardNumber, parallel, condition, sport, rookie, auto }.
 */
export function parseCardText(text, { knownPlayers = [], knownSets = [], maxYear = new Date().getFullYear() + 1 } = {}) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const up = lines.join('\n').toUpperCase();
  const out = {};

  const year = findYear(up, maxYear);
  if (year) out.year = year;

  const knownSet = [...knownSets].sort((a, b) => b.length - a.length).find((s) => s && up.includes(s.toUpperCase()));
  const set = knownSet || SETS.find(([, re]) => re.test(up))?.[0];
  if (set) out.set = set;

  const cardNumber = findCardNumber(up);
  if (cardNumber) out.cardNumber = cardNumber;

  const parallel = findParallel(up, findSerial(up));
  if (parallel) out.parallel = parallel;

  const condition = findGrade(up);
  if (condition) out.condition = condition;

  const sport = findSport(up);
  if (sport) out.sport = sport;

  if (/\bRC\b|\bROOKIE\b/.test(up)) out.rookie = true;
  if (/\bAUTO(?:GRAPH(?:ED)?)?\b|CERTIFIED\s+SIGNATURE/.test(up)) out.auto = true;

  const player = findPlayer(lines, up, knownPlayers);
  if (player) out.player = player;

  return out;
}
