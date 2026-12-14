import { lazy, Suspense, useEffect, useRef, useState, useLayoutEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Header from './Header.jsx';
import PlayPanel from './PlayPanel.jsx';
import SafeBoundary from './SafeBoundary.jsx';
import { hasWebGL, useReducedMotion } from '../hooks.js';
import { tuneEnabled } from '../tune.js';
import { site, byId, sphereOrder } from '../data/projects.js';
import {
  freeSpin,
  frontProject,
  dragSpin,
  pushSpin,
  stopSpin,
  cancelPress,
  lockedDrag,
  stepTarget,
  swipeTarget,
} from '../orbit/path.mjs';
import { keepProject, pageOffset, queueTurn, restoreFocus } from '../orbit/navigation.mjs';

const Water = lazy(() => import('./WaterBackground.jsx'));
const href = (id) => '/work/' + id;
const real = { rel: 'noreferrer' };
const projects = sphereOrder.map((k) => byId[k]);
const hooks = [
  'A game about one unanswered message.',
  'Which meme matches your expression?',
  'One phone tap. A stock report in Discord.',
  'Turn an outfit photo into a vibe card.',
  'What could a developer earn?',
  'Find an animal looking for a home.',
];
const wrap = (i) => ((i % 6) + 6) % 6;
const Arrow = ({ angle = 0 }) => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    style={{ transform: 'rotate(' + angle + 'deg)' }}
    aria-hidden="true"
  >
    <path
      d="M4 12h15m-6-6 6 6-6 6"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);
const theme = [
  ['#c4b4ed', '#f4b59f', '#583957'],
  ['#ef98a3', '#ffdaa9', '#702140'],
  ['#86bfdf', '#9addbf', '#185449'],
  ['#c4a3f2', '#8caff7', '#473564'],
  ['#cee581', '#88cfb6', '#28553e'],
  ['#8dcfb1', '#eec79b', '#285e50'],
];
function PaperTag({ click, target }) {
  return (
    <button
      className="paper-tag"
      ref={target}
      onClick={click}
      data-trigger=""
      aria-label="Spin for 6 projects"
    >
      <span className="tagpiece">
        <svg className="stamp" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <circle cx="22" cy="22" r="21" fill="#f5805f" />
          <g
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            transform="rotate(-18 22 22)"
          >
            <path d="M32 18a11.2 11.2 0 1 0 .4 7M32 10l.5 8L25 17" />
          </g>
          <path d="M22 16q.5 5.5 6 6-5.5.5-6 6-.5-5.5-6-6 5.5-.5 6-6" fill="currentColor" />
        </svg>
        <span>
          Spin for <strong>6</strong> projects
        </span>
      </span>
      <svg className="rays" viewBox="0 0 40 36" aria-hidden="true">
        <path
          d="m4 17 4-14M15 20Q22 11 29 7M20 30l16-4"
          stroke="currentColor"
          fill="none"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
      </svg>
    </button>
  );
}
function Project({ i, previous, back, origin, advance, sheet }) {
  const n = wrap(i + 1),
    [a, b, ink] = theme[i];
  return (
    <article
      ref={sheet}
      className="case-sheet"
      role="dialog"
      tabIndex="-1"
      aria-modal="true"
      aria-labelledby={'title-' + i}
      style={{ '--a': a, '--b': b, '--accent': ink }}
    >
      <div className="sheet-bg"></div>
      <div className="case-nav">
        <button className="back-orbit" onClick={back}>
          <Arrow angle={180} />
          Back to {origin === 'list' ? 'work' : 'orbit'}
        </button>
        <div className="folio">0{i + 1} / 06</div>
        <button onClick={() => advance(n)}>
          Next project <Arrow />
        </button>
      </div>
      <div className="pages">
        {[previous, i]
          .filter((k) => k >= 0)
          .map((k) => (
            <CasePage
              key={k}
              i={k}
              current={i === k}
              incoming={previous >= 0 && i === k}
              back={back}
              origin={origin}
              advance={advance}
            />
          ))}
      </div>
    </article>
  );
}
function CasePage({ i, current, incoming, origin, advance, back }) {
  const p = projects[i],
    n = wrap(i + 1);
  return (
    <div
      data-page={i}
      inert={current ? undefined : ''}
      aria-hidden={!current}
      className={'case-scroll ' + (current ? 'current' : 'previous') + (incoming ? ' incoming' : '')}
      style={{ '--accent': theme[i][2] }}
    >
      <header className="case-lead">
        <div className="cover-box">
          <svg className="cover-ink" aria-hidden="true" viewBox="0 0 860 380">
            <path
              d="M51 195C-110 323 132 302 434 239 S1020 -41 754 72"
              stroke="currentColor"
              strokeDasharray="1 10"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
            <path
              d="m25 203 5-18 5 18 18 5-18 4-5 19-5-19-18-4zM817 113l4-14 4 14 15 5-15 4-4 14-4-14-15-4z"
              fill="currentColor"
            />
          </svg>
          <div className="cover-paper">
            <img src={p.cover} alt={p.alt} />
          </div>
          <span className="tape"></span>
        </div>
        <div className="headline">
          <div className="issue">
            {p.kind}
            <i />
            {p.category}
          </div>
          <h1 id={'title-' + i} tabIndex="-1">
            {p.name}
            <span className="star" aria-hidden="true">
              ✳
            </span>
          </h1>
          <p>{p.hook}</p>
          <div className="paper-links">
            {p.primary && (
              <a className="btn" {...real} href={p.primary.href}>
                {p.primary.label} <Arrow angle={-45} />
              </a>
            )}
            <a className={p.primary ? 'text-link' : 'btn'} href={p.source} {...real}>
              View the code <Arrow angle={-45} />
            </a>
          </div>
        </div>
      </header>
      <div className="case-body">
        <aside>
          <h2>Built with</h2>
          <ul>
            {p.tech.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          {p.credits && (
            <>
              <h2>Credits</h2>
              <p>{p.credits}</p>
            </>
          )}
        </aside>
        <div className="chapters">
          {p.sections.map((s) => (
            <section key={s.title}>
              <h2>{s.title}</h2>
              <p>{s.body}</p>
            </section>
          ))}
        </div>
      </div>
      {p.images.length > 0 && (
        <div className={'case-shots' + (p.portrait ? ' portrait' : '')}>
          {p.images.map((f) => (
            <figure key={f.src}>
              <img src={f.src} alt={f.caption} loading="lazy" />
              <figcaption>{f.caption}</figcaption>
            </figure>
          ))}
        </div>
      )}
      <footer className="case-bottom">
        <button onClick={back}>
          <Arrow angle={180} /> Back to {origin === 'list' ? 'work' : 'orbit'}
        </button>
        <button onClick={() => advance(n)}>
          Next · {projects[n].name} <Arrow />
        </button>
      </footer>
    </div>
  );
}
const gl = hasWebGL();
export default function Hero() {
  const location = useLocation();
  const navigate = useNavigate();
  const [sceneFailed, setSceneFailed] = useState(false);
  const [open, setOpen] = useState(false),
    [active, setActive] = useState(1);
  const [free, setFree] = useState(false);
  const [detail, showDetail] = useState(-1),
    [previous, showPrevious] = useState(-1);
  const reduced = useReducedMotion(),
    shown = detail >= 0;
  const stage = useRef(),
    link = useRef(),
    revealButton = useRef(),
    sheet = useRef(),
    scene = useRef();
  const motion = useRef({
    stride: 220,
    phase: 0,
    goal: 0,
    spot: 1,
    velocity: 0,
    index: 1,
    dir: 1,
    drag: 0,
    theme,
    epoch: 0,
    still: false,
    selected: -1,
    layer: 0,
    to: 0,
    origin: 'orbit',
    stamp: 0,
    duration: 0,
    from: 0,
    skip: false,
  });
  const m = motion.current;
  m.reduced = reduced;
  m.still = reduced;
  const p = projects[active];
  const focusAfter = (target, yes) => {
    if (yes) requestAnimationFrame(() => target.current?.focus({ preventScroll: true }));
  };
  const setIndex = (n) => {
    m.index = n;
    setActive(wrap(n));
  };
  m.setIndex = setIndex;
  const toggleSpin = () => {
    if (!m.goal || m.selected >= 0 || m.press) return;
    m.velocity = 0;
    if (m.spin) {
      setIndex(frontProject(m.spin));
      m.spin = null;
    } else {
      m.spin = freeSpin(m.spot, m.sway);
      m.spot = m.spin.position;
      m.sway = 0;
    }
    setFree(!!m.spin);
  };
  const close = (kb = false) => {
    m.goal = 0;
    m.drag = 0;
    m.dir = 1;
    m.press = null;
    m.suppress = false;
    m.spin = null;
    setFree(false);
    setOpen(false);
    focusAfter(revealButton, kb);
  };
  const reveal = (dir = 1, kb = false, chosen = null) => {
    if (m.goal || m.selected >= 0) return;
    m.dir = dir;
    m.goal = 1;
    m.spot = chosen !== null ? (chosen === 5 ? -1 : chosen) : dir;
    setIndex(m.spot);
    m.epoch = performance.now();
    setOpen(true);
    focusAfter(link, kb);
  };
  const step = (n) => {
    if (!m.goal || m.selected >= 0 || m.press) return;
    if (m.spin) pushSpin(m.spin, n, m.still);
    else setIndex(m.still ? m.index + n : stepTarget(m.spot, m.index, n));
  };
  const click = (e) => {
    if (!m.suppress) reveal(1, e.detail === 0);
  };
  function travel(to, duration) {
    m.shortCut = !to && m.layer < 0.94;
    m.stamp = performance.now();
    m.to = to;
    m.from = m.layer;
    m.duration = m.reduced ? 0 : Math.max(80, Math.abs(to - m.from) * duration);
  }
  function aim(i) {
    const distance = wrap(i - wrap(m.index) + 3) - 3;
    setIndex(m.index + distance);
    // The cover flies from its current angle. On the way back the latest project leads.
    if (m.spin) stopSpin(m.spin);
  }
  function startProject(i) {
    if (!projects[i]) return;
    m.returnTo = document.activeElement;
    navigate(href(projects[i].id), { state: { orbit: true, from: 'orbit', entry: projects[i].id } });
  }
  function openSheet(i, from, entry) {
    m.entry = entry;
    if (from === 'list') {
      const card = byId[entry] || projects[i];
      m.returnTo = document.querySelector('#work a.case-link[href="' + href(card.id) + '"]') || m.returnTo;
    }
    if (from === 'orbit' && !m.goal) {
      m.goal = 1;
      m.epoch = 0;
      m.phase = 1;
      m.spot = m.index = i;
      setActive(i);
      setOpen(true);
    }
    m.origin = from;
    m.selected = i;
    m.pendingBack = false;
    m.queued = 0;
    m.skip = from === 'list' || !m.goal || !gl;
    m.press = null;
    m.drag = 0;
    m.change = null;
    m.gather = null;
    if (from === 'orbit') aim(i);
    showPrevious(-1);
    showDetail(i);
    document.title = projects[i].name + ' · Leon Jr Chua';
    travel(1, m.skip ? 320 : 930);
  }
  // For a deep scroll, let the copy recede and lift the cover into view before it travels.
  function collectCover(run) {
    const page = sheet.current?.querySelector('.case-scroll.current');
    if (m.reduced || !page || page.scrollTop < 3) {
      if (page) page.scrollTop = 0;
      run();
      return;
    }
    m.gather = { page, begin: performance.now(), run, amount: page.scrollTop };
  }
  function changeProject(i, dir = 1) {
    if (i === m.selected || m.selected < 0 || !m.to || m.pendingBack) return;
    if (m.change || m.gather || m.layer < 1) {
      m.queued = queueTurn(m.queued, dir, projects.length);
      return;
    }
    const former = m.selected;
    collectCover(() => {
      m.change = { a: former, b: i, dir, stamp: 0, duration: m.reduced ? 0 : 918 };
      navigate(href(projects[i].id), {
        replace: true,
        state: { orbit: true, from: m.origin, entry: m.entry },
      });
      m.selected = i;
      if (m.origin === 'orbit') aim(i);
      showPrevious(former);
      showDetail(i);
      document.title = projects[i].name + ' · Leon Jr Chua';
    });
  }
  m.finishChange = () => {
    const c = m.change;
    if (!c) return;
    m.change = null;
    showPrevious(-1);
    if (m.pendingBack) {
      m.pendingBack = false;
      exitSheet();
      return;
    }
  };
  m.finishQueue = () => {
    if (m.queued && m.to && m.selected >= 0 && !m.gather && !m.change && !m.pendingBack) {
      const distance = m.queued;
      m.queued = 0;
      changeProject(wrap(m.selected + distance), Math.sign(distance));
    }
  };
  function visit(e, i) {
    if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey || e.button > 0) return;
    e.preventDefault();
    if (m.suppress || m.selected >= 0) return;
    startProject(i);
  }
  const exitSheet = () => {
    if (m.selected < 0 || !m.to) return;

    m.queued = 0;
    if (m.change) {
      m.pendingBack = true;
      return;
    }
    const go = () => {
      m.pendingBack = false;
      if (m.origin === 'orbit' && m.layer > 0.52) m.spot = m.index;
      travel(0, m.skip ? 270 : 810);
    };
    m.pendingBack = true;
    if (m.gather) m.gather.run = go;
    else if (m.skip) go();
    else collectCover(go);
  };
  const back = () => {
    if (m.selected < 0 || m.pendingBack || !m.to) return;
    m.pendingBack = true;
    navigate(-1);
  };
  m.endTravel = () => {
    if (m.selected < 0) return;
    document.title = 'Leon Jr Chua · Portfolio';
    // Back can interrupt the lift before the orbit recentres behind the cover.
    if (m.spin) {
      m.spin.position = m.spot;
      stopSpin(m.spin);
    }
    const restore = m.origin === 'list' ? m.returnTo : m.goal ? link.current : revealButton.current;
    m.selected = -1;
    m.returnTo = null;
    showPrevious(-1);
    showDetail(-1);
    requestAnimationFrame(() => {
      if (m.selected < 0) restoreFocus(restore, 0, window.innerHeight);
    });
  };
  // Load Three separately so the text and project list work immediately.
  useEffect(() => {
    let cancelled = false,
      dispose;
    import('../orbit/orbit-engine.js')
      .then(({ animateDeck }) => {
        if (cancelled) return;
        dispose = animateDeck(stage.current, scene.current, sheet, m, gl);
      })
      .catch(() => {
        if (!cancelled) setSceneFailed(true);
      });
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);
  // Browser history, the cards and the work list all drive the same dialog.
  useLayoutEffect(() => {
    const { state, pathname } = location;
    // If the scene bundle couldn't load, use the standalone project page.
    if (sceneFailed && state?.orbit) {
      navigate(pathname, { replace: true });
      return;
    }
    const path = pathname.replace(/\/$/, '');
    const i = state?.orbit ? projects.findIndex((p) => path === href(p.id)) : -1;
    if (i >= 0) {
      if (!keepProject(m, i)) openSheet(i, state.from, state.entry);
    } else if (m.selected >= 0) exitSheet();
    else document.title = 'Leon Jr Chua · Portfolio';
  }, [location, sceneFailed]);
  useLayoutEffect(() => {
    if (!shown) return;
    document.documentElement.classList.add('reading-case');
    const root = sheet.current;
    if (m.change) {
      m.change.stamp = performance.now();
      if (!document.activeElement?.closest('.case-nav')) root.focus({ preventScroll: true });
    } else root.focus({ preventScroll: true });
    return () => document.documentElement.classList.remove('reading-case');
  }, [detail]);
  useEffect(() => {
    const restore = history.scrollRestoration;
    history.scrollRestoration = 'manual';
    function key(e) {
      if (
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.target.matches('input') ||
        e.target.closest('.play-panel')
      )
        return;
      if (m.selected >= 0) {
        if (m.to && !m.gather && !m.change && !e.target.closest('.case-scroll')) {
          const page = sheet.current?.querySelector('.case-scroll.current');
          const readKey =
            e.key === ' ' && e.target === sheet.current ? (e.shiftKey ? 'PageUp' : 'PageDown') : e.key;
          const top = page ? pageOffset(readKey, page) : null;
          if (top !== null) {
            e.preventDefault();
            page.scrollTo({ top, behavior: m.still ? 'instant' : 'smooth' });
            return;
          }
        }
        if (e.key === 'Escape') {
          back();
          e.preventDefault();
        }
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          e.preventDefault();
          changeProject(wrap(m.selected + dir), dir);
        }
        if (e.key === 'Tab' && sheet.current) {
          const a = [
            ...document.querySelectorAll(
              '.case-nav button,.case-scroll.current button,.case-scroll.current a',
            ),
          ];
          if (e.shiftKey && document.activeElement === a[0]) {
            e.preventDefault();
            a.at(-1)?.focus();
          }
          if (!e.shiftKey && document.activeElement === a.at(-1)) {
            e.preventDefault();
            a[0]?.focus();
          }
        }
        return;
      }
      if (!m.goal || stage.current.getBoundingClientRect().bottom < 120) return;
      if (e.key === 'Escape') {
        close(true);
        e.preventDefault();
      }
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        step(e.key === 'ArrowRight' ? 1 : -1);
        e.preventDefault();
      }
    }
    window.addEventListener('keydown', key);
    // The tag stays a native button until the drag threshold. If release
    // happens outside it, the stage never receives the normal pointerup.
    const cancel = (e) => cancelPress(m, e);
    const ends = ['pointerup', 'pointercancel', 'blur'];
    ends.forEach((name) => window.addEventListener(name, cancel));
    return () => {
      ends.forEach((name) => window.removeEventListener(name, cancel));
      window.removeEventListener('keydown', key);
      history.scrollRestoration = restore;
    };
  }, []);
  function down(e) {
    if (e.button !== 0 || !e.isPrimary || m.press || !e.target.closest('.grab,.paper-tag') || m.selected >= 0)
      return;
    if (m.spin) stopSpin(m.spin);
    m.suppress = false;
    m.press = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      distance: 0,
      did: false,
      wasOpen: m.goal,
      card: m.pick?.(e.clientX, e.clientY) ?? -1,
    };
    if (e.target.closest('.grab')) e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e) {
    const a = m.press;
    if (!a || a.id !== e.pointerId) return;
    if (!e.buttons) {
      cancelPress(m, e);
      return;
    }
    if (m.spin) {
      a.did = dragSpin(m.spin, a, e.clientX, e.clientY);
      if (a.did) m.suppress = true;
      return;
    }
    const dx = e.clientX - a.x,
      dy = e.clientY - a.y;
    if (!a.did && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy)) {
      a.did = true;
      a.start = m.spot;
      m.suppress = true;
      stage.current.setPointerCapture(e.pointerId);
      if (!a.wasOpen) reveal(Math.sign(dx));
    }
    if (a.did && a.wasOpen) m.drag = lockedDrag(dx, m.stride);
  }
  function up(e) {
    const a = m.press;
    if (!a || a.id !== e.pointerId) return;
    if (m.spin && (!a.did || m.still || e.type === 'pointercancel')) stopSpin(m.spin);
    if (e.type !== 'pointercancel') {
      if (!m.spin && a.did && a.wasOpen) {
        setIndex(swipeTarget(a.start, m.drag));
      } else if (!a.did && !e.target.closest('.paper-tag') && Math.abs(e.clientY - a.y) < 11) {
        if (!a.wasOpen) reveal(a.card === 5 ? -1 : 1, false, a.card < 0 ? null : a.card);
        else if (a.card >= 0) startProject(a.card);
      }
    }
    m.press = null;
    m.drag = 0;
    if (a.did) setTimeout(() => (m.suppress = false), 0);
  }
  return (
    <section
      className={
        'hero orbit-hero' + (open ? ' opened' : '') + (shown ? ' inspecting' : '') + (gl ? '' : ' no-webgl')
      }
      aria-label="Leon Jr Chua"
    >
      <div className="hero-wash" aria-hidden="true" />
      {gl && (
        <SafeBoundary>
          <Suspense fallback={null}>
            <Water reduced={reduced} orbMotion={m} />
          </Suspense>
        </SafeBoundary>
      )}
      <div className="hero-grid" aria-hidden="true" />
      <div className="home-ui" inert={shown ? '' : undefined}>
        <Header onHome={(e) => close(e.detail === 0)} />
        <div className="intro">
          <h1>
            Leon Jr Chua
            <span className="star" aria-hidden="true">
              ✳
            </span>
          </h1>
          <p className="fact">{site.fact}</p>
          <p className="pitch">{site.pitch}</p>
          <div className="actions">
            <Link className="text-link" to="/#work">
              View project list <Arrow angle={90} />
            </Link>
          </div>
        </div>
        <div
          ref={stage}
          className="stage"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
        >
          <div className="grab" aria-hidden="true" />
          <div className="tag-anchor" aria-hidden={open || undefined} inert={open ? '' : undefined}>
            <PaperTag click={click} target={revealButton} />
          </div>
          <button
            type="button"
            className={'spin-lock' + (free ? ' free' : '')}
            onClick={toggleSpin}
            aria-hidden={!open}
            disabled={!open}
            title={free ? 'Lock to the nearest project' : 'Drag or flick the orb freely in either direction'}
          >
            <span className="lock-face">
              <span className="lock-seal">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path className="shackle" d="M7 11V8a5 5 0 0 1 10 0v3" />
                  <rect x="4" y="10.5" width="16" height="11" rx="3.5" fill="currentColor" stroke="none" />
                  <path d="M12 15v2.5" stroke="var(--seal)" />
                </svg>
              </span>
              {free ? 'Lock spin' : 'Unlock spin'}
            </span>
          </button>
          <div className="caption" aria-hidden={!open} inert={open ? undefined : ''}>
            <button className="prev" aria-label="Previous project" onClick={() => step(-1)}>
              <Arrow angle={180} />
            </button>
            <div className="selection" aria-live={free ? 'off' : 'polite'}>
              <div className="k" key={'count' + active}>
                {'0' + (active + 1) + ' / 06'} <span /> {p.category}
              </div>
              <a
                className="case-focus"
                ref={link}
                href={href(p.id)}
                onClick={(e) => visit(e, active)}
                aria-label={'Open ' + p.name + ' case study'}
              >
                Open {p.name}
                <Arrow />
              </a>
              <p key={active}>{hooks[active]}</p>
            </div>
            <button className="next" aria-label="Next project" onClick={() => step(1)}>
              <Arrow />
            </button>
          </div>
        </div>
        {gl && !tuneEnabled && (
          <SafeBoundary>
            <PlayPanel reduced={reduced} />
          </SafeBoundary>
        )}
      </div>
      <div className="orb-scene" aria-hidden="true" ref={scene}>
        <canvas />
      </div>
      {shown && (
        <Project
          previous={previous}
          i={detail}
          sheet={sheet}
          back={back}
          origin={m.origin}
          advance={changeProject}
        />
      )}
    </section>
  );
}
