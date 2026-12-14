import Hero from '../components/Hero.jsx';
import Work from '../components/Work.jsx';
import About from '../components/About.jsx';

export default function Home({ reading }) {
  return (
    <main id="main">
      <Hero />
      <div inert={reading ? '' : undefined}>
        <Work />
        <About />
      </div>
    </main>
  );
}
