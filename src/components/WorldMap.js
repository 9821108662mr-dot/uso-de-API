"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import styles from "./WorldMap.module.css";

// Mercator projection
function mercator(lng, lat, width, height) {
  const x = ((lng + 180) / 360) * width;
  const latRad = (lat * Math.PI) / 180;
  const mercN = Math.log(Math.tan(Math.PI / 4 + latRad / 2));
  const y = height / 2 - (width * mercN) / (2 * Math.PI);
  return [x, y];
}

function drawMap(ctx, geoJson, selectedCca3, hoveredCca3, width, height, countryMap) {
  ctx.clearRect(0, 0, width, height);

  // Ocean background
  ctx.fillStyle = "#0d1b2a";
  ctx.fillRect(0, 0, width, height);

  // Grid lines
  ctx.strokeStyle = "rgba(99,102,241,0.08)";
  ctx.lineWidth = 0.5;
  for (let lng = -180; lng <= 180; lng += 30) {
    ctx.beginPath();
    const [x] = mercator(lng, 0, width, height);
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 80; lat += 30) {
    ctx.beginPath();
    const [, y] = mercator(0, lat, width, height);
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  if (!geoJson) return;

  for (const feature of geoJson.features) {
    const cca3 = feature.properties?.A3 || feature.properties?.ISO_A3;
    const isSelected = selectedCca3 === cca3;
    const isHovered = hoveredCca3 === cca3;
    const inResults = countryMap ? countryMap.has(cca3) : true;

    if (isSelected) {
      ctx.fillStyle = "#6366f1";
    } else if (isHovered) {
      ctx.fillStyle = "#818cf8";
    } else if (!inResults) {
      ctx.fillStyle = "#1a2035";
    } else {
      ctx.fillStyle = "#1e3a5f";
    }

    ctx.strokeStyle = "rgba(99,102,241,0.4)";
    ctx.lineWidth = 0.4;

    const draw = (coords) => {
      ctx.beginPath();
      let first = true;
      for (const [lng, lat] of coords) {
        if (lat < -85 || lat > 85) continue;
        const [x, y] = mercator(lng, lat, width, height);
        if (first) { ctx.moveTo(x, y); first = false; }
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    };

    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === "Polygon") {
      for (const ring of geom.coordinates) draw(ring);
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates)
        for (const ring of poly) draw(ring);
    }
  }
}

function getCca3AtPoint(geoJson, x, y, width, height) {
  if (!geoJson) return null;
  // Use tolerance hit-testing via bounding box
  for (const feature of geoJson.features) {
    const cca3 = feature.properties?.A3 || feature.properties?.ISO_A3;
    if (!cca3 || cca3 === "-99") continue;

    const inPolygon = (coords) => {
      // Simple point-in-polygon (ray casting)
      let inside = false;
      for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
        const [lngi, lati] = coords[i];
        const [lngj, latj] = coords[j];
        if (lati < -85 || lati > 85) continue;
        const [xi, yi] = mercator(lngi, lati, width, height);
        const [xj, yj] = mercator(lngj, latj, width, height);
        const intersect =
          yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    };

    const geom = feature.geometry;
    if (!geom) continue;
    if (geom.type === "Polygon") {
      if (inPolygon(geom.coordinates[0])) return cca3;
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates) {
        if (inPolygon(poly[0])) return cca3;
      }
    }
  }
  return null;
}

export default function WorldMap({ countries, onSelectCountry, selectedCca3 }) {
  const canvasRef = useRef(null);
  const [geoJson, setGeoJson] = useState(null);
  const [hoveredCca3, setHoveredCca3] = useState(null);
  const [hoveredName, setHoveredName] = useState("");
  const [loading, setLoading] = useState(true);

  // Build cca3 -> country name map
  const countryMap = useCallback(() => {
    const m = new Map();
    if (countries) countries.forEach((c) => m.set(c.id, c.name.common));
    return m;
  }, [countries]);

  useEffect(() => {
    fetch(
      "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"
    )
      .then((r) => r.json())
      .then((topology) => {
        // Use topojson-client to convert
        return fetch(
          "https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson"
        );
      })
      .then((r) => r.json())
      .then((geo) => {
        setGeoJson(geo);
        setLoading(false);
      })
      .catch((e) => {
        console.error("Failed to load GeoJSON", e);
        setLoading(false);
      });
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    drawMap(ctx, geoJson, selectedCca3, hoveredCca3, canvas.width, canvas.height, countryMap());
  }, [geoJson, selectedCca3, hoveredCca3, countryMap]);

  useEffect(() => {
    draw();
  }, [draw]);

  const getPos = (e) => {
    const canvas = canvasRef.current;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return [
      (e.clientX - rect.left) * scaleX,
      (e.clientY - rect.top) * scaleY,
    ];
  };

  const handleMouseMove = useCallback(
    (e) => {
      if (!geoJson) return;
      const [x, y] = getPos(e);
      const cca3 = getCca3AtPoint(geoJson, x, y, canvasRef.current.width, canvasRef.current.height);
      setHoveredCca3(cca3);
      if (cca3) {
        const cMap = countryMap();
        setHoveredName(cMap.get(cca3) || cca3);
      } else {
        setHoveredName("");
      }
    },
    [geoJson, countryMap]
  );

  const handleClick = useCallback(
    (e) => {
      if (!geoJson) return;
      const [x, y] = getPos(e);
      const cca3 = getCca3AtPoint(geoJson, x, y, canvasRef.current.width, canvasRef.current.height);
      if (cca3 && onSelectCountry) {
        const cMap = countryMap();
        const name = cMap.get(cca3);
        onSelectCountry(cca3, name);
      }
    },
    [geoJson, countryMap, onSelectCountry]
  );

  return (
    <div className={styles.wrapper}>
      {loading && <div className={styles.loading}>🌍 Cargando mapa...</div>}
      <canvas
        ref={canvasRef}
        width={1100}
        height={550}
        className={styles.canvas}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => { setHoveredCca3(null); setHoveredName(""); }}
        onClick={handleClick}
        style={{ cursor: hoveredCca3 ? "pointer" : "default" }}
      />
      {hoveredName && (
        <div className={styles.tooltip}>{hoveredName}</div>
      )}
    </div>
  );
}
