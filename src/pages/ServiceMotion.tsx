import { useEffect, useRef } from "react";
import { Armchair, ChefHat, Pause, Play, ReceiptText } from "lucide-react";
import "./service-motion.css";

export default function ServiceMotion({ playing, toggle }: { playing: boolean; toggle: () => void }) {
  const film = useRef<HTMLElement>(null);

  useEffect(() => {
    const hero = film.current?.closest(".dm-hero");
    if (!hero || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(([entry]) => {
      hero.toggleAttribute("data-film-offscreen", !entry.isIntersecting);
    });
    observer.observe(hero);
    return () => { observer.disconnect(); hero.removeAttribute("data-film-offscreen"); };
  }, []);

  return <figure ref={film} className="dm-service-film" data-playing={playing} aria-label="Un bon part de la table 4 vers la cuisine. Le plat prêt revient à table.">
    <div className="dm-film-track" aria-hidden="true">
      <div className="dm-film-post"><Armchair /><span>Table 4</span></div>
      <div className="dm-film-route">
        <div className="dm-film-carriage">
          <div className="dm-film-bon"><ReceiptText />BON 04</div>
          <img className="dm-film-meal" src="/images/landing/burger/maison.webp" alt="" />
        </div>
      </div>
      <div className="dm-film-post"><ChefHat /><span>Cuisine</span></div>
    </div>
    <button type="button" onClick={toggle}>
      {playing ? <Pause size={15} /> : <Play size={15} />}
      {playing ? "Suspendre les animations" : "Activer les animations"}
    </button>
  </figure>;
}
