import { useEffect, useRef } from 'react';
import { Routes, Route, useLocation } from 'react-router-dom';
import Header from './components/Header.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import ProjectPage from './pages/ProjectPage.jsx';
import NotFound from './pages/NotFound.jsx';
import TunePanel from './components/TunePanel.jsx';

// Scroll to #work / #about / #contact when the URL has one, otherwise to the top.
function ScrollManager({ reading }) {
  const wasReading = useRef(false);
  const { pathname, hash, key } = useLocation();
  useEffect(() => {
    // A case study scrolls inside its own dialog. Preserve the page behind it on Back.
    const returning = wasReading.current;
    wasReading.current = reading;
    if (reading || (returning && pathname === '/')) return;
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        const behavior = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        el.scrollIntoView({ behavior });
        // A page that just opened is still growing (the orb and images load in above the target
        // and push it down). Keep aiming at it for a moment, unless the visitor scrolls themselves.
        const follow = new ResizeObserver(() => el.scrollIntoView({ behavior }));
        follow.observe(document.body);
        const stop = () => {
          follow.disconnect();
          clearTimeout(timer);
          ['wheel', 'touchstart', 'keydown'].forEach((t) => window.removeEventListener(t, stop));
        };
        const timer = setTimeout(stop, 2000);
        ['wheel', 'touchstart', 'keydown'].forEach((t) => window.addEventListener(t, stop, { passive: true }));
        return stop;
      }
    }
    // A new page starts at the top straight away, without gliding up the old one.
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname, hash, key, reading]);
  return null;
}

export default function App() {
  const { pathname, state } = useLocation();
  // Keep the same orbit mounted across case studies. Direct links still have a standalone page.
  const reading = !!state?.orbit && pathname.startsWith('/work/');
  const home = pathname === '/' || reading;
  return (
    <>
      <a className="skip-link" href="#main" inert={reading ? '' : undefined}>Skip to content</a>
      <ScrollManager reading={reading} />
      {home ? <Home reading={reading} /> : (
        <>
          <Header />
          <Routes>
            <Route path="/work/:id" element={<ProjectPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </>
      )}
      <Footer reading={reading} />
      <TunePanel />
    </>
  );
}
