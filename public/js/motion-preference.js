// Respect the system setting by default; an explicit product-animation choice wins.
export function createMotionPreference(storage, reducedMotion) {
  let mode = 'auto';
  try {
    const saved = storage?.getItem('hta-product-motion-v6');
    if (saved === 'on' || saved === 'off') mode = saved;
    // V3 wrote "on" even without a user choice, so only migrate an explicit off.
    else if (storage?.getItem('hta-product-motion-v3') === 'off') mode = 'off';
  } catch {}
  const enabled = () => mode === 'on' || (mode === 'auto' && !reducedMotion);
  return {
    get enabled() { return enabled(); },
    setEnabled(value) {
      mode = value ? 'on' : 'off';
      try { storage?.setItem('hta-product-motion-v6', mode); } catch {}
      return enabled();
    },
    systemChanged(value) { reducedMotion = value; return enabled(); }
  };
}
