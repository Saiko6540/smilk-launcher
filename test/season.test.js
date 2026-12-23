const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolveSeason } = require('../season');

// Calendar rules run in the player's local time, including on the day of the switch.
test('New Year spans midnight at both ends of the year', () => {
  for (const year of [2026, 2027, 2028]) {
    assert.equal(resolveSeason('auto', new Date(year, 10, 30, 23, 59)), 'classic');
    assert.equal(resolveSeason('auto', new Date(year, 11, 1)), 'new-year');
    assert.equal(resolveSeason(undefined, new Date(year, 11, 22)), 'new-year');
    assert.equal(resolveSeason('auto', new Date(year + 1, 0, 1)), 'new-year');
    assert.equal(resolveSeason('auto', new Date(year + 1, 0, 14, 23, 59)), 'new-year');
    assert.equal(resolveSeason('auto', new Date(year + 1, 0, 15)), 'classic');
  }
});

test('Halloween runs from October 15 to November 5 inclusive', () => {
  assert.equal(resolveSeason('auto', new Date(2027, 9, 14, 23, 59)), 'classic');
  assert.equal(resolveSeason('auto', new Date(2027, 9, 15)), 'halloween');
  assert.equal(resolveSeason('auto', new Date(2027, 10, 5, 23, 59)), 'halloween');
  assert.equal(resolveSeason('auto', new Date(2027, 10, 6)), 'classic');
});

test('manual selection takes precedence and Automatic resumes the calendar', () => {
  const july = new Date(2027, 6, 2);
  assert.equal(resolveSeason('new-year', july), 'new-year');
  assert.equal(resolveSeason('halloween', july), 'halloween');
  assert.equal(resolveSeason('classic', new Date(2027, 11, 27)), 'classic');
  assert.equal(resolveSeason('auto', july), 'classic');
});
