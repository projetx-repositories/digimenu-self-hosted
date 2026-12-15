import { useEffect, useMemo, useRef, useState } from "react";
import * as L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./dine-in-area-editor.css";
import { ChevronDown, Crosshair, Focus, Layers3, MapPin, RotateCcw, Save, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDineInArea, saveDineInArea, type AreaPoint } from "@/services/dineInLocationService";
import { getPreciseLocation, TARGET_LOCATION_ACCURACY_METERS } from "@/services/locationMeasurement";
import { estimatePolygonAreaSquareMeters } from "@/utils/geofenceGeometry";

interface Props {
  restaurantId: string;
}

const MAX_POINTS = 20;
const MAP_COLOR = "#722F37";
const SATELLITE_ATTRIBUTION = 'Tiles © <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics, and the GIS User Community';
type MapView = "plan" | "satellite";

function formatCoordinate(value: number): string {
  return value.toFixed(6);
}

const DineInAreaEditor = ({ restaurantId }: Props) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayersRef = useRef<{ plan: L.TileLayer; satellite: L.TileLayer } | null>(null);
  const loadedTilesRef = useRef<Record<MapView, boolean>>({ plan: false, satellite: false });
  const perimeterLayerRef = useRef<L.LayerGroup | null>(null);
  const locationLayerRef = useRef<L.LayerGroup | null>(null);
  const locateControllerRef = useRef<AbortController | null>(null);
  const loadingRef = useRef(true);
  const loadFailedRef = useRef(false);
  const saveInFlightRef = useRef<Promise<boolean> | null>(null);
  const [points, setPoints] = useState<AreaPoint[]>([]);
  const [savedPoints, setSavedPoints] = useState<AreaPoint[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [tileError, setTileError] = useState(false);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapView, setMapView] = useState<MapView>("satellite");
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [longitudeInput, setLongitudeInput] = useState("");
  const [latitudeInput, setLatitudeInput] = useState("");

  const dirty = JSON.stringify(points) !== JSON.stringify(savedPoints ?? []);
  const areaSquareMetres = useMemo(() => estimatePolygonAreaSquareMeters(points), [points]);
  const areaMessage = points.length < 3
    ? null
    : areaSquareMetres < 10
      ? "Surface estimée sous le minimum de 10 m²."
      : areaSquareMetres > 1_000_000
        ? "Surface estimée au-dessus du maximum de 1 km²."
        : "Surface indicative, contrôlée lors de l’enregistrement.";
  const areaOutOfRange = points.length >= 3 && (areaSquareMetres < 10 || areaSquareMetres > 1_000_000);

  useEffect(() => { loadingRef.current = loading; }, [loading]);
  useEffect(() => { loadFailedRef.current = loadFailed; }, [loadFailed]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const map = L.map(container, { maxZoom: 20, zoomControl: false, scrollWheelZoom: false, keyboard: true })
      .setView([-4.269, 15.281], 18);
    const planLayer = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 20,
      maxNativeZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      updateWhenIdle: true,
    });
    const satelliteLayer = L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
      maxZoom: 20,
      maxNativeZoom: 19,
      attribution: SATELLITE_ATTRIBUTION,
      updateWhenIdle: true,
    });
    for (const [view, layer] of [["plan", planLayer], ["satellite", satelliteLayer]] as const) {
      layer.on("tileload", () => {
        loadedTilesRef.current[view] = true;
        if (map.hasLayer(layer)) {
          setTileError(false);
          setMapLoading(false);
        }
      });
      layer.on("tileerror", () => {
        if (map.hasLayer(layer) && !loadedTilesRef.current[view]) setTileError(true);
      });
      layer.on("load", () => {
        if (!map.hasLayer(layer)) return;
        setMapLoading(false);
        setTileError(!loadedTilesRef.current[view]);
      });
    }
    satelliteLayer.addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.control.scale({ position: "bottomleft", imperial: false, maxWidth: 140 }).addTo(map);

    map.on("click", ({ latlng }) => {
      if (loadingRef.current || loadFailedRef.current) return;
      setPoints((current) => current.length >= MAX_POINTS ? current : [
        ...current,
        [Number(latlng.lng.toFixed(6)), Number(latlng.lat.toFixed(6))],
      ]);
      setError(null);
      setMessage(null);
    });
    mapRef.current = map;
    baseLayersRef.current = { plan: planLayer, satellite: satelliteLayer };
    perimeterLayerRef.current = L.layerGroup().addTo(map);
    locationLayerRef.current = L.layerGroup().addTo(map);
    const resizeObserver = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => map.invalidateSize({ pan: false }))
      : null;
    resizeObserver?.observe(container);
    const animationFrame = window.requestAnimationFrame(() => map.invalidateSize({ pan: false }));

    return () => {
      locateControllerRef.current?.abort();
      locateControllerRef.current = null;
      window.cancelAnimationFrame(animationFrame);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      baseLayersRef.current = null;
      perimeterLayerRef.current = null;
      locationLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layers = baseLayersRef.current;
    if (!map || !layers) return;

    const activeLayer = layers[mapView];
    const inactiveLayer = layers[mapView === "plan" ? "satellite" : "plan"];
    if (map.hasLayer(inactiveLayer)) map.removeLayer(inactiveLayer);
    if (!map.hasLayer(activeLayer)) {
      setMapLoading(!loadedTilesRef.current[mapView]);
      setTileError(false);
      activeLayer.addTo(map);
    }
  }, [mapView]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadingRef.current = true;
    setLoadFailed(false);
    loadFailedRef.current = false;
    setPoints([]);
    setSavedPoints(null);
    setError(null);
    void getDineInArea(restaurantId).then((area) => {
      if (!active) return;
      const loaded = area ?? [];
      setPoints(loaded);
      setSavedPoints(area);
      if (loaded.length >= 3 && mapRef.current) {
        mapRef.current.fitBounds(L.latLngBounds(loaded.map(([lng, lat]) => [lat, lng])), {
          padding: [36, 36], maxZoom: 19, animate: false,
        });
      }
    }).catch((cause) => {
      if (!active) return;
      console.error("Chargement du périmètre impossible", cause);
      setLoadFailed(true);
      loadFailedRef.current = true;
      setError("Impossible de charger la zone. Réessayez.");
    }).finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [restaurantId, loadAttempt]);

  useEffect(() => {
    const layer = perimeterLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    if (dirty && savedPoints && savedPoints.length >= 3) {
      L.polygon(savedPoints.map(([lng, lat]) => [lat, lng]), {
        color: "#64748b", weight: 2, dashArray: "6 6", fillColor: "#94a3b8", fillOpacity: 0.08,
        interactive: false,
      }).addTo(layer);
    }

    const latLngs = points.map(([lng, lat]) => L.latLng(lat, lng));
    if (latLngs.length >= 3) {
      L.polygon(latLngs, {
        color: MAP_COLOR, weight: 3, fillColor: MAP_COLOR, fillOpacity: 0.07,
        interactive: false,
      }).addTo(layer);
    } else if (latLngs.length >= 2) {
      L.polyline(latLngs, { color: MAP_COLOR, weight: 3, interactive: false }).addTo(layer);
    }

    latLngs.forEach((latLng, index) => {
      const marker = L.marker(latLng, {
        draggable: !loading && !loadFailed,
        autoPan: true,
        keyboard: true,
        title: `Point ${index + 1} : glisser pour déplacer`,
        icon: L.divIcon({
          className: "dine-in-map-vertex",
          html: `<span aria-hidden="true">${index + 1}</span>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
        }),
      }).addTo(layer);
      marker.on("dragend", () => {
        const position = marker.getLatLng();
        setPoints((current) => current.map((point, pointIndex) => pointIndex === index
          ? [Number(position.lng.toFixed(6)), Number(position.lat.toFixed(6))]
          : point));
        setError(null);
        setMessage(null);
      });
    });
  }, [points, savedPoints, dirty, loading, loadFailed]);

  const centerOnArea = () => {
    const visiblePoints = points.length >= 2 ? points : savedPoints;
    if (!visiblePoints || visiblePoints.length < 2) return;
    mapRef.current?.fitBounds(L.latLngBounds(visiblePoints.map(([lng, lat]) => [lat, lng])), {
      padding: [36, 36], maxZoom: 19,
    });
  };

  const locate = async () => {
    if (!navigator.geolocation) {
      setError("Ce navigateur ne prend pas en charge la localisation.");
      return;
    }
    locateControllerRef.current?.abort();
    const controller = new AbortController();
    locateControllerRef.current = controller;
    setLocating(true);
    setError(null);
    setMessage("Recherche d'une position plus précise…");
    try {
      const fix = await getPreciseLocation(navigator.geolocation, {
        signal: controller.signal,
        targetAccuracyMeters: TARGET_LOCATION_ACCURACY_METERS,
        maxAcceptedAccuracyMeters: Number.POSITIVE_INFINITY,
        maxWaitMs: 20_000,
        onProgress: (metres) => {
          if (!controller.signal.aborted) setMessage(`Amélioration du signal GPS : ±${Math.ceil(metres)} m…`);
        },
      });
      if (controller.signal.aborted) return;
      const { coords } = fix;
      const position = L.latLng(coords.latitude, coords.longitude);
      const layer = locationLayerRef.current;
      if (layer) {
        layer.clearLayers();
        L.circle(position, {
          radius: coords.accuracy, color: "#0f766e", weight: 1,
          fillColor: "#0f766e", fillOpacity: 0.12, interactive: false,
        }).addTo(layer);
        L.circleMarker(position, {
          radius: 7, color: "#fff", weight: 2,
          fillColor: "#0f766e", fillOpacity: 1, interactive: false,
        }).addTo(layer);
      }
      mapRef.current?.setView(position, 19);
      setMessage(coords.accuracy <= TARGET_LOCATION_ACCURACY_METERS
        ? `Position affinée à ±${Math.ceil(coords.accuracy)} m.`
        : `Position estimée à ±${Math.ceil(coords.accuracy)} m. Le cercle montre l'incertitude ; ajustez la zone sur la carte.`);
    } catch (cause) {
      if (!controller.signal.aborted) {
        setError(cause instanceof Error ? cause.message : "Localisation indisponible. Déplacez la carte manuellement.");
      }
    } finally {
      if (locateControllerRef.current === controller) {
        locateControllerRef.current = null;
        setLocating(false);
      }
    }
  };

  const save = (): Promise<boolean> => {
    if (saveInFlightRef.current) return saveInFlightRef.current;
    if (loadFailed) {
      setError("Chargez d'abord la zone enregistrée avant de la modifier.");
      return Promise.resolve(false);
    }
    if (loading) {
      setError("Attendez la fin du chargement du périmètre.");
      return Promise.resolve(false);
    }
    if (!dirty && savedPoints) return Promise.resolve(true);
    if (points.length < 3 || points.length > MAX_POINTS) {
      setError("Placez entre 3 et 20 points pour enregistrer le périmètre.");
      return Promise.resolve(false);
    }
    if (areaOutOfRange) {
      setError("La surface du périmètre doit être comprise entre 10 m² et 1 km².");
      return Promise.resolve(false);
    }

    setSaving(true);
    setError(null);
    setMessage(null);
    const request = (async () => {
      try {
        await saveDineInArea(restaurantId, points);
        setSavedPoints([...points]);
        setMessage("Périmètre enregistré.");
        return true;
      } catch (cause) {
        console.error("Enregistrement du périmètre impossible", cause);
        setError("Impossible d'enregistrer la zone. Réessayez.");
        return false;
      } finally {
        setSaving(false);
        saveInFlightRef.current = null;
      }
    })();
    saveInFlightRef.current = request;
    return request;
  };

  const addPointFromFields = () => {
    if (loading || loadFailed) return;
    const longitude = Number(longitudeInput);
    const latitude = Number(latitudeInput);
    if (!longitudeInput.trim() || !latitudeInput.trim() ||
        !Number.isFinite(longitude) || !Number.isFinite(latitude) ||
        longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) {
      setError("Saisissez une longitude et une latitude valides.");
      return;
    }
    if (points.length >= MAX_POINTS) return;
    setPoints((current) => [...current, [longitude, latitude]]);
    mapRef.current?.setView([latitude, longitude], Math.max(mapRef.current.getZoom(), 17));
    setLongitudeInput("");
    setLatitudeInput("");
    setError(null);
    setMessage(null);
  };

  const updateCoordinate = (index: number, axis: 0 | 1, value: string) => {
    if (loading || loadFailed) return false;
    const number = Number(value);
    const valid = value.trim() && Number.isFinite(number) &&
      (axis === 0 ? number >= -180 && number <= 180 : number >= -90 && number <= 90);
    if (!valid) {
      setError(`Coordonnée invalide pour le point ${index + 1}.`);
      return false;
    }
    setPoints((current) => current.map((point, pointIndex) => {
      if (pointIndex !== index) return point;
      const next: AreaPoint = [...point];
      next[axis] = number;
      return next;
    }));
    setError(null);
    setMessage(null);
    return true;
  };

  return (
    <section aria-labelledby="dine-in-area-title" className="dine-in-workspace">
      <div className="dine-in-workspace-map">
        <div ref={containerRef} role="application" aria-label="Carte pour dessiner le périmètre" aria-describedby="dine-in-map-help"
          className="dine-in-map" />
        <div className="dine-in-map-topbar">
          <div className="dine-in-map-view-switch" role="group" aria-label="Vue de la carte">
            <Layers3 className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
            <button type="button" className={mapView === "plan" ? "is-active" : ""} aria-pressed={mapView === "plan"}
              onClick={() => setMapView("plan")}>Plan</button>
            <button type="button" className={mapView === "satellite" ? "is-active" : ""} aria-pressed={mapView === "satellite"}
              onClick={() => setMapView("satellite")}>Satellite</button>
          </div>
          {mapLoading && <span role="status" className="dine-in-map-loading">Chargement de la carte…</span>}
        </div>
        <div className="dine-in-map-tools" role="group" aria-label="Actions de la carte">
          <button type="button" onClick={locate} disabled={locating} aria-label={locating ? "Localisation en cours" : "Me localiser"} title="Me localiser">
            <Crosshair className="h-5 w-5" aria-hidden="true" />
          </button>
          <button type="button" onClick={centerOnArea} disabled={points.length < 2 && (!savedPoints || savedPoints.length < 2)} aria-label="Voir toute la zone" title="Voir toute la zone">
            <Focus className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {tileError && (
          <div className="dine-in-map-error" role="alert">
            {mapView === "satellite"
              ? "Fond de carte indisponible. Essayez la vue Plan."
              : "Fond de carte indisponible. Saisissez les coordonnées."}
          </div>
        )}
        <div className="dine-in-map-legend" aria-live="polite">
          {loadFailed
            ? <span>Zone indisponible</span>
            : loading
            ? <span>Chargement de la zone…</span>
            : points.length === 0
              ? <span>Placez le premier point sur la carte</span>
            : points.length < 3
              ? <span>Encore {3 - points.length} {points.length === 1 ? "points" : "point"} pour fermer la zone</span>
              : <span className="dine-in-map-legend-line"><i aria-hidden="true" /> {dirty ? "Nouveau tracé" : "Périmètre enregistré"}</span>}
          {dirty && savedPoints && savedPoints.length >= 3 && (
            <span className="dine-in-map-legend-line is-saved"><i aria-hidden="true" /> Ancien périmètre</span>
          )}
        </div>
      </div>

      <aside className="dine-in-workspace-panel">
        <div className="dine-in-panel-heading">
          <h2 id="dine-in-area-title" className="text-base font-semibold leading-6 text-slate-950">Tracer la zone</h2>
        </div>
        <div className="dine-in-panel-content">
          <p id="dine-in-map-help" className="text-sm leading-6 text-slate-600">
            Placez au moins 3 points autour du restaurant. Faites glisser un point pour ajuster la limite.
          </p>
          <div role="status" className={`dine-in-zone-status ${dirty ? "is-dirty" : savedPoints ? "is-saved" : ""}`}>
            <span className="dine-in-zone-status-dot" aria-hidden="true" />
            {loading ? "Chargement de la zone" : dirty ? "À enregistrer" : savedPoints ? "Zone enregistrée" : "Aucune zone enregistrée"}
          </div>
          {error && (
            <div role="alert" className="dine-in-panel-alert">
              <p>{error}</p>
              {loadFailed && <button type="button" onClick={() => setLoadAttempt((current) => current + 1)}>Réessayer</button>}
            </div>
          )}
          {message && <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{message}</p>}

          <div className="dine-in-zone-metrics" aria-label="Mesures du périmètre">
            <div><span>Points placés</span><strong>{points.length} / {MAX_POINTS}</strong></div>
            <div><span>Surface estimée</span><strong className={areaOutOfRange ? "text-red-700" : ""}>
              {points.length >= 3 ? `${new Intl.NumberFormat("fr-FR").format(Math.round(areaSquareMetres))} m²` : "—"}
            </strong></div>
          </div>
          {areaMessage && <p className={`text-xs leading-5 ${areaOutOfRange ? "text-red-700" : "text-slate-500"}`}>{areaMessage}</p>}

          <div className="dine-in-panel-actions">
            <Button type="button" variant="ghost" onClick={() => setPoints((current) => current.slice(0, -1))} disabled={loading || loadFailed || points.length === 0}>
              <Undo2 className="h-4 w-4" aria-hidden="true" /> Annuler
            </Button>
            {savedPoints && dirty && (
              <Button type="button" variant="ghost" onClick={() => { setPoints([...savedPoints]); setError(null); }}>
                <RotateCcw className="h-4 w-4" aria-hidden="true" /> Restaurer
              </Button>
            )}
            <Button type="button" variant="ghost" onClick={() => setPoints([])} disabled={loading || loadFailed || points.length === 0}>
              <Trash2 className="h-4 w-4" aria-hidden="true" /> Effacer
            </Button>
          </div>

          <details className="dine-in-panel-details group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">
              Ajouter par coordonnées <ChevronDown className="h-4 w-4 text-slate-500 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </summary>
            <p className="mt-3 text-sm text-muted-foreground">Ajoutez un point en saisissant ses coordonnées.</p>
            <div className="mt-4 grid gap-3">
              <label className="grid min-w-0 gap-1 text-sm font-medium text-foreground">Longitude
                <input type="number" min="-180" max="180" step="any" value={longitudeInput} onChange={(event) => setLongitudeInput(event.target.value)} disabled={loading || loadFailed}
                  className="h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <label className="grid min-w-0 gap-1 text-sm font-medium text-foreground">Latitude
                <input type="number" min="-90" max="90" step="any" value={latitudeInput} onChange={(event) => setLatitudeInput(event.target.value)} disabled={loading || loadFailed}
                  className="h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
              </label>
              <Button type="button" variant="outline" onClick={addPointFromFields} disabled={loading || loadFailed || points.length >= MAX_POINTS} className="min-h-11 w-full sm:w-auto">Ajouter le point</Button>
            </div>
          </details>

          {points.length > 0 && (
            <details className="dine-in-panel-details group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary [&::-webkit-details-marker]:hidden">Corriger les points <ChevronDown className="h-4 w-4 text-slate-500 transition-transform duration-150 group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" /></summary>
              <ol className="mt-4 divide-y divide-border border-t border-border">
                {points.map(([longitude, latitude], index) => (
                  <li key={`${index}-${longitude}-${latitude}`} className="dine-in-point-row">
                    <div className="dine-in-point-heading">
                      <span className="dine-in-point-index">{index + 1}</span>
                      <span className="dine-in-point-name">Point {index + 1}</span>
                      <div className="dine-in-point-actions">
                        <button type="button" aria-label={`Centrer sur le point ${index + 1}`} title="Centrer sur la carte" onClick={() => mapRef.current?.setView([latitude, longitude], 19)}>
                          <MapPin className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <button type="button" aria-label={`Supprimer le point ${index + 1}`} title="Supprimer le point" onClick={() => setPoints((current) => current.filter((_, pointIndex) => pointIndex !== index))}>
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <div className="dine-in-point-coordinates">
                      <label>Longitude
                        <input type="number" min="-180" max="180" step="any" defaultValue={formatCoordinate(longitude)} aria-label={`Longitude du point ${index + 1}`}
                          onBlur={(event) => { if (!updateCoordinate(index, 0, event.target.value)) event.target.value = formatCoordinate(longitude); }}
                          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} />
                      </label>
                      <label>Latitude
                        <input type="number" min="-90" max="90" step="any" defaultValue={formatCoordinate(latitude)} aria-label={`Latitude du point ${index + 1}`}
                          onBlur={(event) => { if (!updateCoordinate(index, 1, event.target.value)) event.target.value = formatCoordinate(latitude); }}
                          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); } }} />
                      </label>
                    </div>
                  </li>
                ))}
              </ol>
            </details>
          )}

          <p className="border-t border-border pt-4 text-xs leading-5 text-slate-500">3 à 20 points, de 10 m² à 1 km². La position des clients n’est pas conservée.</p>
          {loading && <p role="status" className="text-sm text-slate-600">Chargement du périmètre enregistré…</p>}
        </div>
        <div className="dine-in-panel-footer">
          <Button type="button" onClick={() => void save()} disabled={loading || loadFailed || saving || points.length < 3 || !dirty || areaOutOfRange} className="min-h-11 w-full">
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? "Enregistrement…" : "Enregistrer le périmètre"}
          </Button>
        </div>
      </aside>
    </section>
  );
};

export default DineInAreaEditor;
