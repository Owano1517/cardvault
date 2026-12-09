import { describe, expect, it } from 'vitest';
import { parseCardText } from './scan';

const parse = (text, opts) => parseCardText(text, { maxYear: 2027, ...opts });

describe('parseCardText: grading-slab labels', () => {
  it('reads a PSA label', () => {
    expect(parse(`2023 PANINI PRIZM #275
VICTOR WEMBANYAMA
SILVER PRIZM
GEM MT 10
PSA 83012345`)).toEqual({
      year: '2023', set: 'Panini Prizm', cardNumber: '275', parallel: 'Silver', condition: 'PSA 10', player: 'Victor Wembanyama',
    });
  });
  it('reads a numbered football rookie', () => {
    expect(parse(`2020 PANINI PRIZM #325
JUSTIN HERBERT
GOLD PRIZM 07/10 ROOKIE
PSA MINT 9`)).toMatchObject({ year: '2020', cardNumber: '325', parallel: 'Gold /10', condition: 'PSA 9', rookie: true, player: 'Justin Herbert' });
  });
  it('reads a PSA label whose grade column merged into other lines (real OCR output)', () => {
    expect(parse('FE\n2023 PANINI PRIZM #275\nVICTOR WEMBANYAMA GEM MT\nSILVER PRIZM 10\nPSA 83012345')).toMatchObject({
      player: 'Victor Wembanyama', condition: 'PSA 10', year: '2023', set: 'Panini Prizm', cardNumber: '275', parallel: 'Silver',
    });
  });
  it('reads BGS and SGC grades', () => {
    expect(parse('BECKETT GRADING\nGEM MINT 9.5').condition).toBe('BGS 9.5');
    expect(parse('SGC 10 GEM MINT').condition).toBe('SGC 10');
  });
});

describe('parseCardText: card backs', () => {
  it('reads a Bowman prospect back', () => {
    const r = parse(`BCP-102
TRAVIS BAZZANA
CLEVELAND GUARDIANS • SECOND BASE
Bats: Left Throws: Right Born: 8/28/02
1st BOWMAN
© 2025 The Topps Company, Inc. Bowman Draft`);
    expect(r).toMatchObject({ cardNumber: 'BCP-102', player: 'Travis Bazzana', set: 'Bowman Draft', year: '2025', sport: 'Baseball' });
    expect(r.parallel).toBeUndefined(); // the birth date isn't a serial number
  });
  it('uses the season for basketball and skips the team line as a name', () => {
    const r = parse(`SAN ANTONIO SPURS
VICTOR WEMBANYAMA
CENTER • HEIGHT 7-4
2023-24 PANINI DONRUSS OPTIC
PTS REB AST`);
    expect(r).toMatchObject({ year: '2023-24', set: 'Donruss Optic', player: 'Victor Wembanyama', sport: 'Basketball' });
  });
});

describe('parseCardText: card fronts', () => {
  it('reads a busy front, leaving the RC badge out of the name (real OCR output)', () => {
    expect(parse('PRIZM\n07/10\nJUSTIN HERBERT RC\nLOS ANGELES CHARGERS')).toMatchObject({
      player: 'Justin Herbert', set: 'Panini Prizm', parallel: '/10', sport: 'Football', rookie: true,
    });
  });
  it('keeps a lowercase "rc" in a real name', () => {
    expect(parse('Marc Andre Fleury').player).toBe('Marc Andre Fleury');
  });
});

describe('parseCardText: details', () => {
  it('prefers players and sets already in your vault', () => {
    expect(parse('C.J. STROUD 2023 PRIZM', { knownPlayers: ['C.J. Stroud'] }).player).toBe('C.J. Stroud');
    expect(parse('KABOOM! 2022', { knownSets: ['Panini Kaboom'] }).set).toBeUndefined();
    expect(parse('PANINI KABOOM 2022', { knownSets: ['Panini Kaboom'] }).set).toBe('Panini Kaboom');
  });
  it('picks the most specific set name', () => {
    expect(parse('2024 TOPPS CHROME UPDATE').set).toBe('Topps Chrome Update');
    expect(parse('2024 TOPPS CHROME').set).toBe('Topps Chrome');
  });
  it('reads 1/1s, refractors and autographs', () => {
    expect(parse('SUPERFRACTOR 1/1').parallel).toBe('Superfractor 1/1');
    expect(parse('BLUE REFRACTOR 045/150 CERTIFIED AUTOGRAPH')).toMatchObject({ parallel: 'Blue Refractor /150', auto: true });
  });
  it('ignores impossible years and finds nothing in noise', () => {
    expect(parse('1234 5678 2999')).toEqual({});
    expect(parse('')).toEqual({});
  });
  it('does not mistake grading words for a card number', () => {
    expect(parse('PSA NM-MT 8').cardNumber).toBeUndefined();
  });
});

describe('parseCardText: more sports', () => {
  it('spots hockey and soccer cards', () => {
    expect(parse('2015 UPPER DECK YOUNG GUNS\nCONNOR MCDAVID\nEDMONTON OILERS CENTER').sport).toBe('Hockey');
    expect(parse('2023 TOPPS CHROME UEFA\nJUDE BELLINGHAM\nREAL MADRID MIDFIELDER').sport).toBe('Soccer');
  });
  it('keeps shared nicknames with their first sport', () => {
    expect(parse('NEW YORK RANGERS').sport).toBe('Baseball');
  });
});
