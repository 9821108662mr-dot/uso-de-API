"use client";
import { useState, useMemo } from "react";
import styles from "./page.module.css";
import CountryCard from "@/components/CountryCard";

const REGIONES = [
  { valor: "Todas",     etiqueta: "🌐 Todas" },
  { valor: "Africa",    etiqueta: "🌍 África" },
  { valor: "Americas",  etiqueta: "🌎 Américas" },
  { valor: "Antarctic", etiqueta: "🧊 Antártida" },
  { valor: "Asia",      etiqueta: "🌏 Asia" },
  { valor: "Europe",    etiqueta: "🏰 Europa" },
  { valor: "Oceania",   etiqueta: "🏝️ Oceanía" },
];

export default function HomePage({ initialCountries, error }) {
  const [region, setRegion]   = useState("Todas");
  const [busqueda, setBusqueda] = useState("");

  const countriesFiltrados = useMemo(() => {
    let lista = initialCountries ?? [];
    if (region !== "Todas") {
      lista = lista.filter((c) => c.region === region);
    }
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      lista = lista.filter(
        (c) =>
          c.name.common.toLowerCase().includes(q) ||
          (c.name.spanish && c.name.spanish.toLowerCase().includes(q)) ||
          (c.capital && c.capital.toLowerCase().includes(q))
      );
    }
    return lista;
  }, [region, busqueda, initialCountries]);

  return (
    <div className={styles.wrapper}>
      {/* ── HERO ── */}
      <header className={styles.hero}>
        <div className={styles.heroBg} aria-hidden="true" />
        <div className={styles.heroInner}>
          <h1 className={styles.heroTitle}>
            <span className={styles.globe}>🌍</span>&nbsp;Países del Mundo
          </h1>
          <p className={styles.heroSubtitle}>
            Explora <strong>{initialCountries?.length ?? 0}</strong> países —
            filtra por región o busca por nombre
          </p>

          {/* ── BÚSQUEDA ── */}
          <div className={styles.searchWrapper}>
            <div className={styles.searchBar}>
              <span className={styles.searchIcon}>🔍</span>
              <input
                id="buscar-pais"
                type="text"
                className={styles.searchInput}
                placeholder="Buscar país o capital..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                aria-label="Buscar país"
              />
              {busqueda && (
                <button
                  className={styles.clearSearchBtn}
                  onClick={() => setBusqueda("")}
                  aria-label="Limpiar búsqueda"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── FILTROS DE REGIÓN ── */}
      <section className={styles.filtersSection}>
        <div className={styles.regionButtons}>
          {REGIONES.map(({ valor, etiqueta }) => (
            <button
              key={valor}
              className={`${styles.regionBtn} ${region === valor ? styles.regionBtnActive : ""}`}
              onClick={() => { setRegion(valor); setBusqueda(""); }}
            >
              {etiqueta}
            </button>
          ))}
        </div>
        <p className={styles.regionHint}>
          {countriesFiltrados.length === 0
            ? "😶 Sin resultados para tu búsqueda"
            : <>Mostrando <strong>{countriesFiltrados.length}</strong> país{countriesFiltrados.length !== 1 ? "es" : ""}{region !== "Todas" ? ` en ${REGIONES.find(r=>r.valor===region)?.etiqueta ?? region}` : ""}</>
          }
        </p>
      </section>

      {/* ── GRID DE TARJETAS ── */}
      <section className={styles.cardsSection} aria-label="Lista de países">
        {countriesFiltrados.length > 0 ? (
          <div className={styles.cardsGrid}>
            {countriesFiltrados.map((country) => (
              <CountryCard key={country.id} country={country} isSelected={false} />
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>🌐</span>
            <p>No se encontraron países con ese criterio.</p>
            <button className={styles.btnReset} onClick={() => { setRegion("Todas"); setBusqueda(""); }}>
              Restablecer filtros
            </button>
          </div>
        )}
      </section>

      {error && <div className={styles.error}>⚠️ {error}</div>}

      <footer className={styles.footer}>
        <p>Datos por <a href="https://restcountries.com" target="_blank" rel="noopener noreferrer">REST Countries API</a></p>
      </footer>
    </div>
  );
}
