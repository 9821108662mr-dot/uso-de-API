"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import * as THREE from "three";
import styles from "./Globe3D.module.css";

/* ─── Geometry helpers ─────────────────────────────────────── */
function latLngToVec3(lat, lng, radius) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function buildBorderLines(geoJson, radius) {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25 });
  for (const feat of geoJson.features) {
    const geom = feat.geometry;
    if (!geom) continue;
    const rings =
      geom.type === "Polygon" ? geom.coordinates :
      geom.type === "MultiPolygon" ? geom.coordinates.flat() : [];
    for (const ring of rings) {
      const pts = ring
        .filter(([, lat]) => lat > -85 && lat < 85)
        .map(([lng, lat]) => latLngToVec3(lat, lng, radius + 0.001));
      if (pts.length < 2) continue;
      group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
    }
  }
  return group;
}

/* Build one filled mesh per country – visible, used for hit-test & coloring */
function buildCountryMeshes(geoJson, radius) {
  const byCountry = {}; // cca3 -> {group, material}

  for (const feat of geoJson.features) {
    const cca3 = feat.properties?.A3 || feat.properties?.ISO_A3 || feat.properties?.iso_a3;
    if (!cca3 || cca3 === "-99") continue;

    const geom = feat.geometry; if (!geom) continue;
    const polys =
      geom.type === "Polygon" ? [geom.coordinates] :
      geom.type === "MultiPolygon" ? geom.coordinates : [];

    if (!byCountry[cca3]) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x1e3a5f,
        transparent: true,
        opacity: 0.0,
        side: THREE.FrontSide,
        depthWrite: false,
      });
      byCountry[cca3] = { group: new THREE.Group(), material: mat };
      byCountry[cca3].group.userData.cca3 = cca3;
    }

    const { group, material } = byCountry[cca3];

    for (const poly of polys) {
      const ring = poly[0]; if (!ring || ring.length < 3) continue;
      const pts = ring
        .filter(([, lat]) => lat > -85 && lat < 85)
        .map(([lng, lat]) => latLngToVec3(lat, lng, radius + 0.003));
      if (pts.length < 3) continue;
      let cx = 0, cy = 0, cz = 0;
      pts.forEach(p => { cx += p.x; cy += p.y; cz += p.z; });
      const c = new THREE.Vector3(cx / pts.length, cy / pts.length, cz / pts.length)
        .normalize().multiplyScalar(radius + 0.003);
      const pos = [];
      for (let i = 0; i < pts.length - 1; i++) {
        pos.push(c.x, c.y, c.z, pts[i].x, pts[i].y, pts[i].z, pts[i+1].x, pts[i+1].y, pts[i+1].z);
      }
      const buf = new THREE.BufferGeometry();
      buf.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      const mesh = new THREE.Mesh(buf, material);
      mesh.userData.cca3 = cca3;
      group.add(mesh);
    }
  }
  return byCountry;
}

/* ─── Color states ─────────────────────────────────────────── */
// selected countries → opacity 0 (normal Earth texture shows through)
// non-selected w/ active selection → heavy black overlay
// hover → soft blue tint
function updateColors(byCountry, selectedSet, hoveredCca3) {
  const hasSelection = selectedSet && selectedSet.size > 0;
  for (const [cca3, { material }] of Object.entries(byCountry)) {
    if (cca3 === hoveredCca3 && (!hasSelection || !selectedSet.has(cca3))) {
      // hover highlight (only if not already selected-normal)
      material.color.setHex(0x818cf8);
      material.opacity = 0.55;
    } else if (hasSelection && !selectedSet.has(cca3)) {
      // dim everything not selected
      material.color.setHex(0x000000);
      material.opacity = 0.80;
    } else {
      // selected OR no selection yet → completely transparent (normal texture)
      material.color.setHex(0x000000);
      material.opacity = 0.0;
    }
  }
}

/* ─── Component ────────────────────────────────────────────── */
export default function Globe3D({ countries, onToggleCountry, selectedSet, regionCca3Set }) {
  const mountRef  = useRef(null);
  const stateRef  = useRef({}); // mutable scene state
  const [loading, setLoading] = useState(true);
  const [hoveredName, setHoveredName] = useState("");
  const hoveredRef = useRef(null);

  const countryMap = useCallback(() => {
    const m = new Map();
    if (countries) countries.forEach(c => m.set(c.id, c));
    return m;
  }, [countries]);

  /* Load GeoJSON */
  useEffect(() => {
    fetch("https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson")
      .then(r => r.json())
      .then(geo => {
        stateRef.current.geoJson = geo;
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  /* Build + mount Three.js scene */
  useEffect(() => {
    const el  = mountRef.current;
    const geo = stateRef.current.geoJson;
    if (!el || !geo) return;

    const W = el.clientWidth, H = el.clientHeight, R = 1;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(window.devicePixelRatio);
    renderer.setSize(W, H);
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);

    const scene  = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, W / H, 0.1, 100);
    camera.position.z = 2.6;

    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(5, 3, 5);
    scene.add(sun);

    /* Globe */
    const loader   = new THREE.TextureLoader();
    const earthTex = loader.load("https://unpkg.com/three-globe@2.31.0/example/img/earth-blue-marble.jpg");
    const bumpTex  = loader.load("https://unpkg.com/three-globe@2.31.0/example/img/earth-topology.png");
    const specTex  = loader.load("https://unpkg.com/three-globe@2.31.0/example/img/earth-water.png");

    const globe = new THREE.Mesh(
      new THREE.SphereGeometry(R, 64, 64),
      new THREE.MeshPhongMaterial({ map: earthTex, bumpMap: bumpTex, bumpScale: 0.015, specularMap: specTex, specular: new THREE.Color(0x333333), shininess: 10 })
    );
    scene.add(globe);

    /* Atmosphere */
    scene.add(new THREE.Mesh(
      new THREE.SphereGeometry(R * 1.02, 64, 64),
      new THREE.MeshPhongMaterial({ color: 0x4466ff, transparent: true, opacity: 0.07, side: THREE.FrontSide })
    ));

    /* Stars */
    const starPos = [];
    for (let i = 0; i < 2000; i++) starPos.push((Math.random()-0.5)*80, (Math.random()-0.5)*80, (Math.random()-0.5)*80);
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
    scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.08 })));

    /* Country meshes + borders */
    const byCountry = buildCountryMeshes(geo, R);
    globe.add(buildBorderLines(geo, R));
    Object.values(byCountry).forEach(({ group }) => globe.add(group));

    /* All individual meshes for raycasting */
    const hitMeshes = Object.values(byCountry).flatMap(({ group }) => [...group.children]);

    /* Initial color state – nothing selected yet */
    updateColors(byCountry, stateRef.current.selectedSet, null);

    /* Store refs */
    stateRef.current = {
      ...stateRef.current,
      scene, camera, renderer, globe, byCountry, hitMeshes, R,
    };

    /* Interaction */
    const raycaster = new THREE.Raycaster();
    const mouse2D   = new THREE.Vector2();
    let isDragging = false, autoRotate = true;
    let prevMX = 0, prevMY = 0;
    let downX = 0, downY = 0;

    const canvasPos = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      return [
        ((e.clientX - rect.left) / rect.width)  *  2 - 1,
        ((e.clientY - rect.top)  / rect.height) * -2 + 1,
      ];
    };

    const onDown = (e) => { isDragging = true; autoRotate = false; prevMX = e.clientX; prevMY = e.clientY; downX = e.clientX; downY = e.clientY; };
    const onUp   = ()  => { isDragging = false; setTimeout(() => { autoRotate = true; }, 2500); };

    const onMove = (e) => {
      const [mx, my] = canvasPos(e);
      mouse2D.set(mx, my);
      raycaster.setFromCamera(mouse2D, camera);
      const hits = raycaster.intersectObjects(hitMeshes);
      const cca3 = hits.length ? hits[0].object.userData.cca3 : null;

      if (cca3 !== hoveredRef.current) {
        hoveredRef.current = cca3;
        const cMap = countryMap();
        setHoveredName(cca3 ? (cMap.get(cca3)?.name?.common || cca3) : "");
        updateColors(byCountry, stateRef.current.selectedSet, cca3);
      }
      renderer.domElement.style.cursor = cca3 ? "pointer" : isDragging ? "grabbing" : "grab";

      if (isDragging) {
        globe.rotation.y += (e.clientX - prevMX) * 0.005;
        globe.rotation.x = Math.max(-1.2, Math.min(1.2, globe.rotation.x + (e.clientY - prevMY) * 0.005));
        prevMX = e.clientX; prevMY = e.clientY;
      }
    };

    const onClick = (e) => {
      if (Math.abs(e.clientX - downX) + Math.abs(e.clientY - downY) > 5) return;
      const [mx, my] = canvasPos(e);
      mouse2D.set(mx, my);
      raycaster.setFromCamera(mouse2D, camera);
      const hits = raycaster.intersectObjects(hitMeshes);
      if (hits.length && onToggleCountry) {
        const cca3 = hits[0].object.userData.cca3;
        const country = countryMap().get(cca3);
        onToggleCountry(cca3, country);
      }
    };

    renderer.domElement.addEventListener("mousedown", onDown);
    renderer.domElement.addEventListener("mousemove", onMove);
    renderer.domElement.addEventListener("mouseup", onUp);
    renderer.domElement.addEventListener("click", onClick);
    renderer.domElement.style.cursor = "grab";

    let animId;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (autoRotate && !isDragging) globe.rotation.y += 0.0012;
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      const w = el.clientWidth, h = el.clientHeight;
      camera.aspect = w / h; camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("mousedown", onDown);
      renderer.domElement.removeEventListener("mousemove", onMove);
      renderer.domElement.removeEventListener("mouseup", onUp);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.dispose();
      if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement);
    };
  }, [loading, onToggleCountry, countryMap]); // eslint-disable-line

  /* React to selectedSet changes */
  useEffect(() => {
    const { byCountry } = stateRef.current;
    if (!byCountry) return;
    stateRef.current.selectedSet = selectedSet;
    updateColors(byCountry, selectedSet, hoveredRef.current);
  }, [selectedSet]);

  return (
    <div className={styles.wrapper}>
      {loading && (
        <div className={styles.loading}>
          <span className={styles.loadingSpinner} />
          Cargando globo terráqueo...
        </div>
      )}
      <div ref={mountRef} className={styles.canvas} />
      {hoveredName && !loading && (
        <div className={styles.tooltip}>📍 {hoveredName}</div>
      )}
      <div className={styles.hint}>🖱️ Arrastra para rotar · Clic para ver país</div>
    </div>
  );
}
