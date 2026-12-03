import { useLayoutEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";

const themes = [
  { id: "classic", name: "Classique", venue: "Restaurant chic", caption: "Une carte qui donne la première place aux plats signatures." },
  { id: "express-red", name: "Express", venue: "Snack & fast-food", caption: "Un burger à composer, des frites à ajouter et la commande est prête à partir." },
  { id: "cafe-peach", name: "Comptoir Pêche", venue: "Café & pâtisserie", caption: "Une vitrine pour choisir une pâtisserie et le café qui l’accompagne." },
];
const last = themes.length - 1;
const clamp = (value: number) => Math.min(1, Math.max(0, value));

export default function ThemeShowcase({ playing }: { playing: boolean }) {
  const section = useRef<HTMLElement>(null);
  const pin = useRef<HTMLDivElement>(null);
  const deck = useRef<HTMLDivElement>(null);
  const controls = useRef<{ select(index: number): void; preview(index: number | null): void } | null>(null);
  const current = useRef(0);
  const [active, setActive] = useState(0);

  useLayoutEffect(() => {
    const root = section.current!;
    const stage = pin.current!;
    const slides = Array.from(deck.current!.querySelectorAll<HTMLElement>("figure"));
    // Load the incoming cards together while approaching the gallery, even when clipped.
    const preload = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      root.querySelectorAll("img").forEach(image => { image.loading = "eager"; });
      preload.disconnect();
    }, { rootMargin: "100% 0px" });
    preload.observe(root);
    let start = 0;
    let distance = 1;
    let manual = current.current;
    let hover: number | null = null;
    let position = current.current;
    let frame = 0;
    let previousTime = 0;

    function target() {
      return hover ?? (playing ? last * clamp((window.scrollY - start) / distance) : manual);
    }
    function paint(value: number) {
      const base = Math.floor(value);
      // Hold each complete screenshot briefly before the next pair starts moving.
      const t = clamp((value - base - .12) / .76);
      const progress = base + t * t * (3 - 2 * t);
      slides.forEach((slide, index) => {
        const offset = Math.max(-1, Math.min(1, index - progress));
        slide.style.transform = `translate3d(${offset * 96}%,0,0)`;
        slide.style.opacity = String(1 - Math.abs(offset));
      });
      const next = Math.round(progress);
      if (next !== current.current) {
        current.current = next;
        setActive(next);
      }
    }
    function tick(time: number) {
      frame = 0;
      const end = target();
      const gap = end - position;
      if (!gap) return;
      position = !playing || Math.abs(gap) < .001 ? end : position + gap * (1 - Math.exp(-Math.max(1, time - previousTime) / 65));
      previousTime = time;
      paint(position);
      if (position !== end) frame = requestAnimationFrame(tick);
    }
    function schedule() {
      if (!playing) {
        position = target();
        paint(position);
        return;
      }
      if (frame || position === target()) return;
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
    function measure() {
      const inset = Math.min(0, window.innerHeight - stage.offsetHeight);
      stage.style.top = `${inset}px`;
      start = root.getBoundingClientRect().top + window.scrollY - inset;
      distance = Math.max(1, root.offsetHeight - stage.offsetHeight);
      position = target();
      paint(position);
    }
    function onScroll() {
      hover = null;
      schedule();
    }
    controls.current = {
      select(index) {
        hover = null;
        manual = index;
        if (playing) window.scrollTo({ top: start + distance * index / last, behavior: "smooth" });
        schedule();
      },
      preview(index) {
        if (hover === index) return;
        hover = index;
        schedule();
      },
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(root);
    // The burger section above also changes height when its layout settles.
    if (root.parentElement) observer.observe(root.parentElement);
    if (playing) window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", measure);
    return () => {
      controls.current = null;
      cancelAnimationFrame(frame);
      preload.disconnect();
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", measure);
    };
  }, [playing]);

  return <section id="themes" ref={section} className="dm-gallery" data-scroll={playing} aria-labelledby="themes-title">
    <div ref={pin} className="dm-gallery-pin"><div className="dm-gallery-inner dm-wrap">
      <header className="dm-gallery-head">
        <h2 id="themes-title">Une page adaptée <em>à votre style</em></h2>
        <div className="dm-gallery-picker" role="group" aria-label="Thème à prévisualiser">
          {themes.map((theme, index) => <button key={theme.id} type="button" aria-pressed={index === active}
            onPointerMove={e => { if (e.pointerType === "mouse") controls.current?.preview(index); }}
            onPointerLeave={() => controls.current?.preview(null)}
            onClick={() => controls.current?.select(index)}>{theme.venue}</button>)}
        </div>
      </header>
      <div ref={deck} className="dm-gallery-deck">
        {themes.map((theme, index) => <figure className="dm-look-sheet" data-look={theme.id}
          key={theme.id} aria-hidden={index !== active}>
          <figcaption><strong>{theme.name}</strong><p>{theme.caption}</p></figcaption>
          <a className="dm-theme-print" href={`/images/landing/${theme.id}.jpg`} target="_blank" rel="noreferrer"
            tabIndex={index === active ? 0 : -1} aria-label={`Agrandir l’aperçu du thème ${theme.name} (nouvel onglet)`}>
            <img loading="lazy" decoding="async" src={`/images/landing/${theme.id}.jpg`} alt="" />
            <span>Agrandir <ArrowUpRight size={16} aria-hidden="true" /></span>
          </a>
        </figure>)}
      </div>
    </div></div>
  </section>;
}
