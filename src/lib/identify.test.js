import { describe, expect, it } from 'vitest';
import { bestMatch, describeMatch, matchToFields } from './identify';

const judge = {
  confidence: 'High',
  card: { id: 'cd4e', year: '2023', manufacturer: 'Topps', releaseName: 'Chrome', setName: 'Base Set', name: 'Aaron Judge', number: '99',
    parallelSuggestions: [{ id: 'p', name: 'Gold Refractor', numberedTo: 50, confidence: 'High' }] },
};

describe('matchToFields', () => {
  it('maps a CardSight match to form fields', () => {
    expect(matchToFields(judge)).toEqual({ player: 'Aaron Judge', year: '2023', set: 'Topps Chrome', cardNumber: '99', parallel: 'Gold Refractor /50' });
  });
  it('does not repeat the maker when the release name already has it', () => {
    expect(matchToFields({ card: { name: 'X', manufacturer: 'Panini', releaseName: 'Panini Prizm' } }).set).toBe('Panini Prizm');
  });
  it('ignores unsure parallel guesses but keeps a printed serial and insert sets', () => {
    const f = matchToFields({ card: { name: 'X', setName: 'Rookie Kings', numberedTo: 99, parallelSuggestions: [{ name: 'Gold', confidence: 'Low' }] } });
    expect(f.parallel).toBe('Rookie Kings /99');
  });
  it('reads the slab grade, rookie and auto flags', () => {
    const f = matchToFields({ card: { name: 'X', attributes: ['RC', 'AU'], description: 'Rookie Autograph' }, grading: { company: { name: 'Beckett' }, grade: { value: '9.5' } } });
    expect(f).toMatchObject({ condition: 'BGS 9.5', rookie: true, auto: true });
  });
  it('drops grades CardVault doesn’t list', () => {
    expect(matchToFields({ card: { name: 'X' }, grading: { company: { name: 'PSA' }, grade: { value: 6 } } }).condition).toBeUndefined();
  });
  it('returns nothing for an empty match', () => {
    expect(matchToFields({ card: {} })).toEqual({});
    expect(matchToFields(null)).toEqual({});
  });
});

describe('bestMatch', () => {
  it('prefers confident, exact matches and ignores low ones', () => {
    const r = { detections: [{ confidence: 'Low', card: { name: 'Low' } }, { confidence: 'Medium', card: { name: 'Set only' } }, judge] };
    expect(bestMatch(r).card.name).toBe('Aaron Judge');
    expect(bestMatch({ detections: [{ confidence: 'Low', card: { name: 'Low' } }] })).toBeNull();
    expect(bestMatch({})).toBeNull();
  });
});

it('describes a match in one line', () => {
  expect(describeMatch(matchToFields(judge))).toBe('2023 Topps Chrome Aaron Judge #99 Gold Refractor /50');
});
