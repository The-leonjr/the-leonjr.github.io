import { useEffect, useRef, useState } from 'react';
import { DEFAULTS, params } from '../tune.js';
import { sphereStir, waterPokes } from '../stir.js';
import { waterDefaults } from '../orbit/path.mjs';

// "Play with the water": a small panel in the corner of the hero for visitors.
// It changes the same live settings the water and the orb read every frame (src/tune.js), but
// only for this visit: nothing is saved, so a reload (or Reset) puts everything back.

const PALETTES = [
  {
    name: 'Mint and rose',
    left: ['#5fcca6', '#cfeadf', '#23897b'],
    right: ['#ea7896', '#f4d6de', '#93437c'],
  },
  {
    name: 'Apricot and plum',
    left: ['#f2a65e', '#f8dcc0', '#c06a2e'],
    right: ['#9a6fc0', '#e3d6ef', '#5b3a7e'],
  },
  {
    name: 'Lemon and berry',
    left: ['#e3c84f', '#f4ecc0', '#a58a1e'],
    right: ['#d0477a', '#f3cddb', '#7f1f4a'],
  },
  {
    name: 'Sage and lilac',
    left: ['#9cbf7a', '#e1ecd3', '#5f8a3e'],
    right: ['#b58bd6', '#ebdff5', '#6f4a94'],
  },
];

// Every setting this panel can touch, so Reset knows what to put back.
const TOUCHED = [
  'leftMain',
  'leftLight',
  'leftDeep',
  'rightMain',
  'rightLight',
  'rightDeep',
  'swirls',
  'restSpin',
  'cardOrbit',
];

function applyPalette(p) {
  [params.leftMain, params.leftLight, params.leftDeep] = p.left;
  [params.rightMain, params.rightLight, params.rightDeep] = p.right;
}

const percent = (v) => Math.round(v * 100) + '%';
const seconds = (v) => v.toFixed(2) + ' s';

function Slider({ name, label, value, max, step = 0.05, format = percent, change }) {
  const id = 'play-' + name;
  return (
    <div className="water-slider">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="range"
        min="0"
        max={max}
        step={step}
        value={value}
        aria-valuetext={format(value)}
        style={{ '--filled': (100 * value) / max + '%' }}
        onChange={(e) => change(Number(e.target.value))}
      />
      <output htmlFor={id}>{format(value)}</output>
    </div>
  );
}

export default function PlayPanel({ reduced }) {
  const [open, setOpen] = useState(false);
  const [palette, setPalette] = useState(0);
  const [water, setWater] = useState(sphereStir.settings || waterDefaults);
  const [swirl, setSwirl] = useState(DEFAULTS.swirls);
  const [spin, setSpin] = useState(1); // 1 = normal orb speed
  const toggle = useRef();
  const panel = useRef();
  const dismiss = () => {
    setOpen(false);
    toggle.current?.focus({ preventScroll: true });
  };

  // The panel shares the intro's space, which can be just above a phone viewport.
  useEffect(() => {
    if (!open) return undefined;
    panel.current?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
    const onKey = (e) => {
      if (e.key === 'Escape' && !toggle.current?.closest('[inert]')) {
        e.preventDefault();
        e.stopPropagation();
        dismiss();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, reduced]);

  const pickPalette = (i) => {
    setPalette(i);
    applyPalette(PALETTES[i]);
  };
  const changeSwirl = (v) => {
    setSwirl(v);
    params.swirls = v;
  };
  const changeWater = (settings) => {
    sphereStir.settings = settings;
    setWater(settings);
  };
  const changeSpin = (v) => {
    setSpin(v);
    params.restSpin = DEFAULTS.restSpin * v;
    params.cardOrbit = DEFAULTS.cardOrbit * v;
  };
  const reset = () => {
    TOUCHED.forEach((k) => (params[k] = DEFAULTS[k]));
    setPalette(0);
    setSwirl(DEFAULTS.swirls);
    changeWater(waterDefaults);
    setSpin(1);
  };

  return (
    <div className={open ? 'play tuning' : 'play'}>
      <button
        ref={toggle}
        type="button"
        className="btn ghost play-toggle"
        aria-expanded={open}
        aria-controls="play-panel"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? 'Done' : 'Play with the water'}
      </button>
      {open && (
        <div className="play-panel" id="play-panel" ref={panel} role="group" aria-labelledby="water-title">
          <div className="water-heading">
            <h2 id="water-title">
              <svg
                aria-hidden="true"
                viewBox="0 0 28 24"
                width="28"
                height="24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              >
                <path d="M2 6q3-4 6 0t6 0t6 0t6 0M2 12q3-4 6 0t6 0t6 0t6 0M2 18q3-4 6 0t6 0t6 0t6 0" />
              </svg>
              Water
            </h2>
            <button type="button" className="water-reset" onClick={reset}>
              <svg
                width="15"
                height="15"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M3 3v5h5M3.4 7.7a7 7 0 1 1 .2 5" />
              </svg>
              Reset
            </button>
            <button type="button" className="water-close" onClick={dismiss} aria-label="Close water controls">
              <svg
                width="18"
                height="18"
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M5 5l10 10M15 5L5 15" />
              </svg>
            </button>
          </div>
          <div className="water-main">
            <Slider
              name="strength"
              label="Strength"
              value={water.strength}
              max={3}
              change={(strength) => changeWater({ ...water, strength })}
            />
            <Slider
              name="wisps"
              label="Wisps"
              value={water.wisps}
              max={1}
              change={(wisps) => changeWater({ ...water, wisps })}
            />
            <Slider
              name="momentum"
              label="Momentum"
              value={water.momentum}
              max={1.5}
              format={seconds}
              change={(momentum) => changeWater({ ...water, momentum })}
            />
          </div>
          <div className="water-secondary">
            <Slider name="swirl" label="Cursor swirl" value={swirl} max={3} change={changeSwirl} />
            <Slider name="spin" label="Orb spin" value={spin} max={4} step={0.1} change={changeSpin} />
          </div>
          <div className="play-actions">
            <div className="play-swatches" role="group" aria-label="Colours">
              {PALETTES.map((p, i) => (
                <button
                  key={p.name}
                  type="button"
                  className="play-swatch"
                  aria-pressed={palette === i}
                  aria-label={p.name}
                  title={p.name}
                  onClick={() => pickPalette(i)}
                  style={{ '--a': p.left[0], '--b': p.right[0] }}
                />
              ))}
            </div>
            {!reduced && (
              <button type="button" className="btn" onClick={() => (waterPokes.splashes += 1)}>
                Make a mess
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
