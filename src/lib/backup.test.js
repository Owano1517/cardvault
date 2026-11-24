import { describe, expect, it } from 'vitest';
import seed from '../data/seed.json';
import { backupJson, isCardList, parseBackup, toCsv } from './backup';

const card = (over) => ({ id: 'a', player: 'P', year: '2024', set: 'Prizm', status: 'Owned', buyPrice: 100, buyDate: '2026-01-01', marketValue: 150, ...over });

describe('backup round trip', () => {
  it('restores exactly what was backed up, photos and all', () => {
    const { cards, exportedAt } = parseBackup(backupJson(seed, new Date('2026-11-23T15:00:00Z')));
    expect(cards).toEqual(seed);
    expect(exportedAt).toBe('2026-11-23T15:00:00.000Z');
  });
  it('also accepts a bare list of cards (what the app stores)', () => {
    expect(parseBackup(JSON.stringify([card()])).cards).toHaveLength(1);
  });
  it('accepts an empty vault', () => {
    expect(parseBackup(backupJson([])).cards).toEqual([]);
  });
});

describe('parseBackup rejects bad files with a readable reason', () => {
  it('not JSON', () => expect(() => parseBackup('hello')).toThrow(/isn’t valid JSON/));
  it('JSON without cards', () => expect(() => parseBackup('{"foo":1}')).toThrow(/no card list/));
  it('cards missing an id or player', () => expect(() => parseBackup(JSON.stringify([{ player: 'X' }]))).toThrow(/no card list/));
  it('duplicate ids', () => expect(() => parseBackup(JSON.stringify([card(), card()]))).toThrow(/duplicate/));
});

describe('isCardList', () => {
  it('accepts the demo data', () => expect(isCardList(seed)).toBe(true));
  it('rejects non-lists', () => {
    expect(isCardList(null)).toBe(false);
    expect(isCardList({ cards: [] })).toBe(false);
  });
});

describe('toCsv', () => {
  const rows = (csv) => csv.split('\r\n');

  it('has a header and one row per card', () => {
    const csv = toCsv([card(), card({ id: 'b' })]);
    expect(rows(csv)).toHaveLength(3);
    expect(rows(csv)[0]).toMatch(/^Player,Year,Set,/);
  });
  it('quotes commas, quotes and line breaks', () => {
    const line = rows(toCsv([card({ player: 'Smith, Jr.', notes: 'Said "mint"' })]))[1];
    expect(line.startsWith('"Smith, Jr.",')).toBe(true);
    expect(line.endsWith('"Said ""mint"""')).toBe(true);
    expect(toCsv([card({ notes: 'two\nlines' })])).toContain('"two\nlines"');
  });
  it('keeps text that looks like a formula from running in a spreadsheet', () => {
    const line = rows(toCsv([card({ notes: '=HYPERLINK("http://x")' })]))[1];
    expect(line.endsWith(`"'=HYPERLINK(""http://x"")"`)).toBe(true);
  });
  it('writes numbers as plain numbers, negatives included', () => {
    const line = rows(toCsv([card({ marketValue: 60 })]))[1].split(',');
    expect(line).toContain('-40'); // profit
    expect(line).toContain('Unrealized');
  });
  it('only fills the price columns that apply to the card’s status', () => {
    const [head, row] = rows(toCsv([card({ status: 'Sold', soldPrice: 130, soldDate: '2026-02-01', askingPrice: 999, marketValue: 130 })]));
    const at = (name) => row.split(',')[head.split(',').indexOf(name)];
    expect(at('Sold price')).toBe('130');
    expect(at('Asking price')).toBe('');
    expect(at('Market value')).toBe('');
    expect(at('Profit')).toBe('30');
    expect(at('Profit type')).toBe('Realized');
  });
  it('leaves missing values blank instead of writing "null"', () => {
    expect(toCsv([card({ cardNumber: null, notes: undefined })])).not.toMatch(/null|undefined/);
  });
});
