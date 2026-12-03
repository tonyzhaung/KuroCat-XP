import assert from 'node:assert/strict';
import test from 'node:test';
import { ExperienceTracker, experienceLevel, readExperience } from '../src/experience.ts';

test('awake time requires recent input and stops at the activity deadline', () => {
  const tracker = new ExperienceTracker(readExperience(null));
  tracker.tick(0, true);
  tracker.tick(1_000, true);
  assert.equal(tracker.snapshot().activeMs, 0);
  tracker.noteKey(1_000);
  for (let now = 2_000; now <= 18_000; now += 1_000) tracker.tick(now, true);
  assert.equal(tracker.snapshot().activeMs, 15_000);
  assert.equal(tracker.snapshot().keyPresses, 1);
});

test('rest and a display suspension do not accrue or backfill time', () => {
  const tracker = new ExperienceTracker(readExperience(null));
  tracker.tick(0, true);
  tracker.noteKey(0);
  tracker.tick(1_000, true);
  tracker.tick(2_000, false);
  tracker.tick(3_000, false);
  assert.equal(tracker.snapshot().activeMs, 1_000);
  tracker.resetActivity();
  tracker.tick(50_000, true);
  tracker.tick(51_000, true);
  tracker.noteKey(51_000);
  tracker.tick(55_000, true);
  tracker.tick(56_000, true);
  assert.equal(tracker.snapshot().activeMs, 1_000);
});

test('mouse jitter is ignored and valid movement is capped to one award per second', () => {
  const tracker = new ExperienceTracker(readExperience(null));
  tracker.noteMouseMove(0, 100, 100);
  tracker.noteMouseMove(10, 101, 100);
  assert.equal(tracker.snapshot().mouseAwards, 0);
  tracker.noteMouseMove(20, 120, 100);
  tracker.noteMouseMove(900, 180, 100);
  tracker.noteMouseMove(1_020, 210, 100);
  assert.equal(tracker.snapshot().mouseAwards, 2);
});

test('totals round-trip, level rolls over, and malformed storage starts safely', () => {
  const totals = readExperience('{"activeMs":200000,"keyPresses":98,"mouseAwards":2}');
  assert.deepEqual(experienceLevel(totals), { level: 2, progress: 0, required: 50 });
  assert.deepEqual(new ExperienceTracker(readExperience(JSON.stringify(totals))).snapshot(), totals);
  assert.deepEqual(readExperience('invalid'), { activeMs: 0, keyPresses: 0, mouseAwards: 0 });
});
