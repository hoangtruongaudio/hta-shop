import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotionPreference } from '../public/js/motion-preference.js';

const storage = (entries = []) => {
  const values = new Map(entries);
  return { getItem: k => values.get(k) ?? null, setItem: (k, v) => values.set(k, v) };
};

test('system reduction disables automatic motion without saving a fake on choice', () => {
  const saved = storage([['hta-product-motion-v3', 'on']]);
  const motion = createMotionPreference(saved, true);
  assert.equal(motion.enabled, false);
  assert.equal(saved.getItem('hta-product-motion-v6'), null);
  assert.equal(motion.systemChanged(false), true);
});

test('explicit replay/on survives system reduction and a page reload; off still works', () => {
  const saved = storage();
  const motion = createMotionPreference(saved, true);
  assert.equal(motion.setEnabled(true), true);
  assert.equal(motion.systemChanged(true), true);
  assert.equal(createMotionPreference(saved, true).enabled, true);
  assert.equal(motion.setEnabled(false), false);
  assert.equal(createMotionPreference(saved, false).enabled, false);
});

test('old off choices are preserved; blocked storage still permits explicit motion', () => {
  assert.equal(createMotionPreference(storage([['hta-product-motion-v3', 'off']]), false).enabled, false);
  const motion = createMotionPreference({ getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); } }, true);
  assert.equal(motion.enabled, false);
  assert.equal(motion.setEnabled(true), true);
});
