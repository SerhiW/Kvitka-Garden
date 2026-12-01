'use client';

import { useEffect, useRef, useState } from 'react';

type Point = [number, number];
type LeafletMap = {
  setView(point: Point, zoom: number): LeafletMap;
  on(event: 'click', handler: (event: { latlng: { lat: number; lng: number } }) => void): void;
  remove(): void;
};
type LeafletLayer = { addTo(map: LeafletMap): LeafletLayer; setLatLng(point: Point): void };
type Leaflet = {
  map(node: HTMLElement, options: { scrollWheelZoom: boolean }): LeafletMap;
  tileLayer(url: string, options: { attribution: string; maxZoom: number }): LeafletLayer;
  circleMarker(point: Point, options: { radius: number; color: string; fillOpacity: number }): LeafletLayer;
};

const lviv: Point = [49.8415, 24.0853];
const cdn = 'https://unpkg.com/leaflet@1.9.4/dist/';
let loading: Promise<Leaflet> | undefined;

function loadMap() {
  if (loading) return loading;
  loading = new Promise<Leaflet>((resolve, reject) => {
    if (!document.getElementById('ko-leaflet-css')) {
      const css = document.createElement('link');
      css.id = 'ko-leaflet-css';
      css.rel = 'stylesheet';
      css.href = cdn + 'leaflet.css';
      css.crossOrigin = 'anonymous';
      css.integrity = 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=';
      document.head.append(css);
    }
    const script = document.createElement('script');
    script.src = cdn + 'leaflet.js';
    script.crossOrigin = 'anonymous';
    script.integrity = 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=';
    script.onload = () => {
      const leaflet = (window as Window & { L?: Leaflet }).L;
      if (leaflet) resolve(leaflet);
      else reject(new Error('Map library unavailable'));
    };
    script.onerror = () => { script.remove(); reject(new Error('Map library unavailable')); };
    document.head.append(script);
  }).catch(error => {
    loading = undefined;
    throw error;
  });
  return loading;
}

function savedPoint(value: string): Point | undefined {
  const coords = /^https:\/\/www\.google\.com\/maps\?q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(value);
  if (!coords) return;
  return [Number(coords[1]), Number(coords[2])];
}

export default function OrderMap({ value, change }: { value: string; change: (url: string) => void }) {
  const root = useRef<HTMLDivElement>(null);
  const onChange = useRef(change);
  const initialValue = useRef(value);
  const [failed, setFailed] = useState(false);

  useEffect(() => { onChange.current = change; }, [change]);

  useEffect(() => {
    let disposed = false;
    let map: LeafletMap | undefined;
    loadMap().then(leaflet => {
      if (disposed || !root.current) return;
      const point = savedPoint(initialValue.current);
      const activeMap = leaflet.map(root.current, { scrollWheelZoom: false }).setView(point ?? lviv, point ? 17 : 13);
      map = activeMap;
      leaflet.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(activeMap);
      let marker: LeafletLayer | undefined;
      const mark = (location: Point) => {
        if (marker) marker.setLatLng(location);
        else marker = leaflet.circleMarker(location, { radius: 9, color: '#435a36', fillOpacity: .85 }).addTo(activeMap);
      };
      if (point) mark(point);
      activeMap.on('click', ({ latlng: { lat, lng } }) => {
        mark([lat, lng]);
        onChange.current('https://www.google.com/maps?q=' + lat.toFixed(6) + ',' + lng.toFixed(6));
      });
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; map?.remove(); };
  }, []);

  return <>
    <p role="status">{failed ? 'Карта не завантажилась. Можна вказати адресу вище.'
      : value ? 'Мітку збережено. Натисніть на інше місце, щоб змінити її.'
      : 'Натисніть на карті, щоб поставити мітку.'}</p>
    {!failed && <div className="ko-inline-map" ref={root} aria-label="Карта доставки" />}
  </>;
}
