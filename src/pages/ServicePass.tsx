import { useLayoutEffect, useRef } from "react";
import { ArrowDownRight } from "lucide-react";
import "./service-pass.css";

// Centers expressed as percentages of the square artwork, from crown to heel.
const layers = [
  { file: "brioche", stacked: 30, open: 6, tilt: -9 },
  { file: "laitue", stacked: 43, open: 26, tilt: 7 },
  { file: "tomate", stacked: 49, open: 44, tilt: -6 },
  { file: "cheddar", stacked: 54, open: 61, tilt: 9 },
  { file: "boeuf", stacked: 60, open: 78, tilt: -5 },
  { file: "pain", stacked: 69, open: 94, tilt: 4 },
];

const smooth = (value: number) => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export default function ServicePass({ playing, burgerFeatured }: { playing: boolean; burgerFeatured: boolean }) {
  const section = useRef<HTMLElement>(null);
  const flyer = useRef<HTMLDivElement>(null);
  const plate = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const pass = section.current;
    const carrier = flyer.current;
    const dish = plate.current;
    const journey = pass?.parentElement;
    const source = journey?.querySelector<HTMLElement>(burgerFeatured ? "[data-burger-hero]" : "[data-burger-pick] img");
    if (!pass || !carrier || !dish || !journey || !source || !playing) return;
    const pin = pass.firstElementChild as HTMLElement;
    const stage = carrier.parentElement!;
    const pieces = Array.from(carrier.querySelectorAll<HTMLImageElement>("img"));
    journey.setAttribute("data-burger-motion", "on");

    function measure() {
      const scroll = window.scrollY;
      const bounds = journey.getBoundingClientRect();
      const start = source.getBoundingClientRect();
      const end = dish.getBoundingClientRect();
      const pinned = pin.getBoundingClientRect();
      const scene = pass.getBoundingClientRect();
      const sceneTop = scene.top + scroll;
      const sourceY = start.top + start.height / 2 + scroll;
      // Both sticky stages must release at exactly the same scroll position.
      stage.style.height = `${pinned.height}px`;
      return {
        originX: start.left + start.width / 2 - bounds.left, originY: sourceY, originSize: start.width,
        plateX: end.left + end.width / 2 - bounds.left, plateY: end.top + end.height / 2 - pinned.top,
        servedSize: end.width * .75,
        stageTop: bounds.top + scroll, sceneTop,
        holdDistance: Math.max(1, scene.height - pinned.height),
        takeoff: Math.max(0, sceneTop - window.innerHeight * .88, sourceY - window.innerHeight * .68),
      };
    }
    let geometry = measure();
    let frame = 0;
    let position = window.scrollY;
    let previousTime = 0;
    let previousSpread = -1;

    function draw(scroll: number) {
      const { takeoff, sceneTop, holdDistance } = geometry;
      const flight = smooth((scroll - takeoff) / Math.max(1, sceneTop - takeoff));
      const held = Math.max(0, scroll - sceneTop) / holdDistance;
      const spread = smooth((flight - .28) / .72) * (1 - smooth((held - .2) / .65));
      const landing = smooth((held - .25) / .62);
      const size = mix(geometry.originSize, geometry.servedSize, flight);
      const fromY = geometry.originY - Math.max(geometry.stageTop, Math.min(scroll, takeoff));
      const toY = geometry.plateY - size * mix(.51, .28, landing);
      const x = mix(geometry.originX, geometry.plateX, flight);
      const y = mix(fromY, toY, flight);
      carrier.style.transform = `translate3d(${x}px,${y}px,0) scale(${size / 400}) rotate(${-7 + 7 * flight + 12 * Math.sin(Math.PI * flight)}deg) rotateY(${-18 * Math.sin(flight * Math.PI) + 13 * spread}deg)`;
      if (spread !== previousSpread) {
        pieces.forEach((piece, index) => {
          const layer = layers[index];
          piece.style.transform = `translate(-50%, -50%) translateY(${4 * (layer.open - layer.stacked) * spread}px) rotate(${layer.tilt * spread}deg)`;
        });
        previousSpread = spread;
      }
      const phase = landing > .84 ? "served" : spread > .32 ? "open" : "menu";
      if (pass.dataset.phase !== phase) pass.dataset.phase = phase;
    }

    function tick(time: number) {
      frame = 0;
      const target = Math.min(window.scrollY, geometry.sceneTop + geometry.holdDistance);
      const distance = target - position;
      if (distance === 0) return;
      // Smooth discrete wheel steps on the artwork's own clock. Native page scrolling stays immediate.
      const weight = 1 - Math.exp(-Math.max(1, time - previousTime) / 66);
      position = Math.abs(distance) < .1 || Math.abs(distance) > window.innerHeight
        ? target : position + distance * weight;
      previousTime = time;
      draw(position);
      if (position !== target) frame = requestAnimationFrame(tick);
    }
    const schedule = () => {
      if (frame) return;
      previousTime = performance.now();
      frame = requestAnimationFrame(tick);
    };
    const resize = () => {
      geometry = measure();
      position = Math.min(window.scrollY, geometry.sceneTop + geometry.holdDistance);
      draw(position);
    };
    draw(position);
    const observer = new ResizeObserver(resize);
    observer.observe(journey);
    observer.observe(pin);
    observer.observe(source);
    observer.observe(dish);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      journey.removeAttribute("data-burger-motion");
      delete pass.dataset.phase;
    };
  }, [playing, burgerFeatured]);

  return <>
    <section id="service" className="dm-burger-pass" ref={section} aria-labelledby="pass-title">
      <div className="dm-burger-pin"><div className="dm-burger-layout dm-wrap">
        <div className="dm-burger-copy">
          <h2 id="pass-title">De la carte<br/><em>à l’assiette.</em></h2>
          <p>Le client choisit la composition de son burger. En cuisine, l’équipe retrouve ses choix sur le bon de commande.</p>
          <a className="dm-burger-demo" href="#demo">Essayer une commande <ArrowDownRight size={17}/></a>
        </div>
        <figure className="dm-burger-table" aria-label="Le burger maison se décompose en pain brioché, laitue, tomate, cheddar et bœuf, puis se recompose dans l’assiette.">
          <div className="dm-burger-plate" ref={plate} aria-hidden="true"><div/></div>
          <img className="dm-burger-served" src="/images/landing/burger/maison.webp" alt="" />
          <figcaption>
            <span className="dm-burger-recipe">Brioche · Laitue · Tomate · Cheddar · Bœuf</span>
            <span className="dm-burger-signature">Burger maison</span>
          </figcaption>
        </figure>
      </div></div>
    </section>
    <div className="dm-burger-track" aria-hidden="true"><div className="dm-burger-camera"><div className="dm-burger-flight" ref={flyer}>
      {layers.map((layer, index) => <img key={layer.file} src={`/images/landing/burger/${layer.file}.webp`} alt="" draggable={false}
        style={{ top: `${layer.stacked}%`, zIndex: layers.length - index }} />)}
    </div></div></div>
  </>;
}
