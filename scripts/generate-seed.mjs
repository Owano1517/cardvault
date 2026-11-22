// Generates src/data/seed.json — a deterministic demo database of ~200 cards.
import { writeFileSync } from 'node:fs';

let s = 20261002;
const rand = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const between = (a, b) => a + rand() * (b - a);
const weighted = (pairs) => {
  const total = pairs.reduce((t, [, w]) => t + w, 0);
  let r = rand() * total;
  for (const [v, w] of pairs) if ((r -= w) <= 0) return v;
  return pairs[0][0];
};

// [name, rookie year, base raw value of a base card]
const PLAYERS = {
  Basketball: [
    ['Victor Wembanyama', 2023, 38], ['Anthony Edwards', 2020, 22], ['Luka Doncic', 2018, 30],
    ['Stephen Curry', 2009, 26], ['LeBron James', 2003, 40], ['Cooper Flagg', 2025, 55],
    ['Shai Gilgeous-Alexander', 2018, 20], ['Nikola Jokic', 2015, 22], ['Giannis Antetokounmpo', 2013, 18],
    ['Chet Holmgren', 2022, 9], ['Paolo Banchero', 2022, 8], ['Ja Morant', 2019, 7],
    ['Stephon Castle', 2024, 7], ['Zaccharie Risacher', 2024, 5], ['Dylan Harper', 2025, 14],
    ['Ace Bailey', 2025, 10], ['Jayson Tatum', 2017, 12], ['Tyrese Haliburton', 2020, 8],
    ['Amen Thompson', 2023, 6], ['Brandon Miller', 2023, 5],
  ],
  Football: [
    ['Patrick Mahomes', 2017, 30], ['Josh Allen', 2018, 20], ['Joe Burrow', 2020, 14],
    ['Jayden Daniels', 2024, 18], ['Caleb Williams', 2024, 10], ['Drake Maye', 2024, 12],
    ['C.J. Stroud', 2023, 9], ['Justin Jefferson', 2020, 10], ["Ja'Marr Chase", 2021, 11],
    ['Malik Nabers', 2024, 9], ['Brock Bowers', 2024, 8], ['Marvin Harrison Jr.', 2024, 6],
    ['Cam Ward', 2025, 10], ['Travis Hunter', 2025, 14], ['Ashton Jeanty', 2025, 12],
    ['Shedeur Sanders', 2025, 9], ['Puka Nacua', 2023, 7], ['Lamar Jackson', 2018, 12],
    ['Bijan Robinson', 2023, 7], ['Bo Nix', 2024, 6],
  ],
  Baseball: [
    ['Shohei Ohtani', 2018, 34], ['Aaron Judge', 2017, 18], ['Paul Skenes', 2024, 22],
    ['Elly De La Cruz', 2023, 9], ['Jackson Holliday', 2024, 6], ['Gunnar Henderson', 2023, 8],
    ['Bobby Witt Jr.', 2022, 12], ['Julio Rodriguez', 2022, 8], ['Juan Soto', 2018, 12],
    ['Mike Trout', 2011, 20], ['Jackson Chourio', 2024, 8], ['Wyatt Langford', 2024, 6],
    ['James Wood', 2024, 7], ['Roman Anthony', 2025, 11], ['Roki Sasaki', 2025, 12],
    ['Corbin Carroll', 2023, 6], ['Konnor Griffin', 2025, 9], ['Travis Bazzana', 2025, 7],
    ['Dylan Crews', 2024, 6], ['Ronald Acuna Jr.', 2018, 10],
  ],
};

// [parallel, value multiplier, weight]
const PRIZM = [['Base', 1, 10], ['Silver', 3.2, 12], ['Hyper', 2.4, 4], ['Red White & Blue', 1.8, 4], ['Green /99', 5, 4], ['Blue /199', 3.8, 3], ['Orange /49', 9, 2], ['Gold /10', 30, 1], ['Black 1/1', 110, 0.3]];
const SELECT = [['Concourse', 1, 8], ['Silver', 2.6, 8], ['Tie-Dye /25', 14, 2], ['Zebra', 16, 1], ['Tri-Color', 2.2, 3], ['Gold /10', 26, 1]];
const OPTIC = [['Base', 1, 8], ['Holo', 2.8, 10], ['Purple Shock', 2.1, 3], ['Pink Velocity', 2.4, 3], ['Blue /75', 6, 2], ['Gold /10', 28, 1]];
const MOSAIC = [['Base', 0.8, 8], ['Silver', 2.2, 8], ['Genesis', 8, 2], ['Reactive Blue', 1.6, 3]];
const TOPPS_CHROME = [['Base', 1, 10], ['Refractor', 2.8, 12], ['Prism Refractor', 2.2, 4], ['Sepia Refractor', 2, 3], ['Green Refractor /99', 5.5, 3], ['Gold Refractor /50', 12, 2], ['Orange Refractor /25', 20, 1], ['Red Refractor /5', 60, 0.4], ['Superfractor 1/1', 140, 0.15]];
const BOWMAN = [['1st Bowman Chrome', 1.4, 10], ['Refractor /499', 3, 8], ['Blue Refractor /150', 5, 4], ['Green Refractor /99', 6.5, 3], ['Gold Refractor /50', 14, 2], ['Orange Refractor /25', 26, 1], ['1st Chrome Auto', 18, 2]];
const CONTENDERS = [['Rookie Ticket Auto', 14, 6], ['Cracked Ice /23', 34, 1]];
const NT = [['RPA /99', 60, 2], ['Base /99', 6, 2]];

const SETS = {
  Basketball: (y) => [
    ['Panini Prizm', PRIZM, 10], ['Panini Select', SELECT, 6], ['Donruss Optic', OPTIC, 6], ['Panini Mosaic', MOSAIC, 4],
    ['National Treasures', NT, 0.6],
    ...(y >= 2025 ? [['Topps Chrome', TOPPS_CHROME, 12], ['Bowman Chrome', BOWMAN, 4]] : []),
  ].filter(([n]) => !(y >= 2025 && n.startsWith('Panini'))),
  Football: () => [['Panini Prizm', PRIZM, 10], ['Panini Select', SELECT, 6], ['Donruss Optic', OPTIC, 6], ['Panini Mosaic', MOSAIC, 4], ['Panini Contenders', CONTENDERS, 2], ['National Treasures', NT, 0.5]],
  Baseball: () => [['Topps Chrome', TOPPS_CHROME, 10], ['Topps Chrome Update', TOPPS_CHROME, 5], ['Bowman Chrome', BOWMAN, 8], ['Bowman Draft', BOWMAN, 4], ["Bowman's Best", TOPPS_CHROME, 2], ['Topps Finest', TOPPS_CHROME, 2]],
};

const GRADES = [['Raw', 1, 34], ['PSA 10', 3, 26], ['PSA 9', 1.35, 16], ['BGS 9.5', 2.5, 7], ['SGC 10', 2.1, 6], ['CGC 9.5', 1.6, 3], ['PSA 8', 0.9, 3]];
const STATUS = [['Owned', 40], ['Sold', 36], ['Listed', 17], ['Grading', 7]];

const START = new Date('2024-09-15').getTime();
const END = new Date('2026-09-30').getTime();
const DAY = 86400000;
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const round = (v) => (v >= 100 ? Math.round(v / 5) * 5 : v >= 20 ? Math.round(v) : Math.round(v * 2) / 2);

const cards = [];
const SPORT_WEIGHTS = [['Basketball', 36], ['Football', 34], ['Baseball', 30]];

for (let i = 0; i < 204; i++) {
  const sport = weighted(SPORT_WEIGHTS);
  const [player, rookie, baseVal] = pick(PLAYERS[sport]);
  const startYear = Math.max(rookie, 2019);
  // Collectors chase rookies: weight the rookie year heavily.
  const yearNum = rand() < 0.55 ? rookie : Math.floor(between(startYear, 2026));
  const yr = Math.min(Math.max(yearNum, rookie), 2025);
  const year = sport === 'Basketball' ? `${yr}-${String((yr + 1) % 100).padStart(2, '0')}` : String(yr);
  const setOpts = SETS[sport](yr);
  const [setName, parallels] = (() => { const sname = weighted(setOpts.map(([n, , w]) => [n, w])); return setOpts.find(([n]) => n === sname); })();
  const [parallel, pMult] = (() => { const p = weighted(parallels.map(([n, , w]) => [n, w])); return parallels.find(([n]) => n === p); })();
  const isAuto = /Auto|RPA/.test(parallel);
  const isNumbered = /\/\d+|1\/1/.test(parallel);
  const [condition, gMult] = (() => {
    const g = weighted(GRADES.map(([n, , w]) => [n, w]));
    return GRADES.find(([n]) => n === g);
  })();
  const isRookie = yr === rookie;
  const age = 2025 - yr;
  const value = baseVal * pMult * gMult * (isRookie ? 1.6 : Math.max(0.35, 1 - age * 0.12)) * between(0.8, 1.25);

  let status = weighted(STATUS);
  let grade = condition;
  if (status === 'Grading') grade = 'Raw';

  // Can't buy a card before its product releases.
  const release = new Date(sport === 'Basketball' ? `${yr}-12-01` : sport === 'Football' ? `${yr}-10-01` : `${yr}-04-01`).getTime();
  const buyT = between(Math.max(START, release), END - 25 * DAY);
  const buyPrice = Math.max(4, round(value * between(0.62, 1.05)));
  // Market drift since purchase; skewed slightly positive.
  const drift = weighted([[between(1.05, 1.9), 55], [between(0.85, 1.05), 25], [between(0.55, 0.85), 20]]);
  const marketValue = Math.max(3, round(buyPrice * drift * (grade !== condition ? 1 : 1)));

  const card = {
    id: `cv-${String(i + 1).padStart(4, '0')}`,
    player, year, set: setName,
    cardNumber: String(sport === 'Baseball' && /Bowman/.test(setName) ? `BCP-${Math.floor(between(1, 250))}` : isAuto ? `RTA-${Math.floor(between(1, 60))}` : Math.floor(between(1, 350))),
    parallel, sport, condition: grade, rookie: isRookie, auto: isAuto, numbered: isNumbered,
    photo: null,
    buyPrice, buyDate: iso(buyT),
    marketValue,
    askingPrice: null, soldPrice: null, soldDate: null,
    status, notes: '',
  };

  if (status === 'Sold') {
    const soldT = buyT + between(6, Math.min(200, (END - buyT) / DAY)) * DAY;
    card.soldDate = iso(soldT);
    card.soldPrice = Math.max(3, round(buyPrice * drift * between(0.92, 1.08)));
    card.askingPrice = round(card.soldPrice * between(1.0, 1.15));
    card.marketValue = card.soldPrice;
  } else if (status === 'Listed') {
    card.askingPrice = round(marketValue * between(1.05, 1.25));
  } else if (status === 'Grading') {
    card.notes = `Submitted to ${pick(['PSA', 'PSA', 'BGS', 'SGC'])} — ${pick(['Value', 'Regular', 'Express'])} tier.`;
  }
  cards.push(card);
}

cards.sort((a, b) => b.buyDate.localeCompare(a.buyDate));
writeFileSync(new URL('../src/data/seed.json', import.meta.url), JSON.stringify(cards, null, 1));
const sum = (f) => cards.reduce((t, c) => t + (f(c) || 0), 0);
console.log(`${cards.length} cards · cost ${sum((c) => c.buyPrice)} · realized ${sum((c) => c.status === 'Sold' && c.soldPrice - c.buyPrice)} · max ${Math.max(...cards.map((c) => c.buyPrice))}`);
