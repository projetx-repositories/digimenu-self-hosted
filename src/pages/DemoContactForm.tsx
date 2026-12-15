import { useState, type FormEvent } from "react";
import { buildDemoWhatsAppUrl } from "./demoWhatsApp";

export default function DemoContactForm() {
  const [data, setData] = useState({ name: "", establishment: "", city: "", type: "Restaurant", need: "Démonstration" });
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    window.location.assign(buildDemoWhatsAppUrl(data));
  }
  return <section className="demo-contact" id="demande-demo" aria-labelledby="demo-contact-title">
    <div className="dm-wrap demo-contact-inner">
      <div><h2 id="demo-contact-title">Parlons de votre établissement.</h2><p>Présentez-nous votre besoin, puis envoyez votre demande sur WhatsApp.</p></div>
      <form onSubmit={submit}>
        <label>Votre nom<input required maxLength={100} autoComplete="name" value={data.name} onChange={e => setData({ ...data, name: e.target.value })} /></label>
        <label>Nom de l’établissement<input required maxLength={100} value={data.establishment} onChange={e => setData({ ...data, establishment: e.target.value })} /></label>
        <label>Ville<input required maxLength={100} autoComplete="address-level2" value={data.city} onChange={e => setData({ ...data, city: e.target.value })} /></label>
        <label>Type d’établissement<select value={data.type} onChange={e => setData({ ...data, type: e.target.value })}><option>Restaurant</option><option>Hôtel</option><option>Service de restauration en ligne</option><option>Autre</option></select></label>
        <label>Votre besoin<select value={data.need} onChange={e => setData({ ...data, need: e.target.value })}><option>Démonstration</option><option>Aide à la mise en place</option><option>Autre demande</option></select></label>
        <button type="submit">Continuer sur WhatsApp</button>
        <p>WhatsApp s’ouvrira avec votre message prérempli. Vous pourrez le vérifier avant de l’envoyer.</p>
      </form>
    </div>
  </section>;
}
