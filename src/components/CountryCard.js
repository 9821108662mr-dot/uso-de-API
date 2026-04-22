"use client";
import { useState } from "react";
import styles from "./CountryCard.module.css";

const formatPopulation = (num) => {
  if (num >= 1_000_000_000) return (num / 1_000_000_000).toFixed(1) + "B";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M";
  if (num >= 1_000) return (num / 1_000).toFixed(1) + "K";
  return num.toString();
};

const InfoRow = ({ icon, label, value }) => (
  <div className={styles.infoRow}>
    <span className={styles.infoIcon}>{icon}</span>
    <span className={styles.infoLabel}>{label}:</span>
    <span className={styles.infoValue}>{value}</span>
  </div>
);

export default function CountryCard({ country, isSelected }) {
  const [expanded, setExpanded] = useState(false);
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${country.coordinates[0]},${country.coordinates[1]}`;

  return (
    <article className={`${styles.card} ${isSelected ? styles.cardSelected : ""}`}>
      <div className={styles.flagWrapper}>
        <img
          src={country.flag}
          alt={country.flagAlt}
          className={styles.flag}
          loading="lazy"
        />
        <div className={styles.regionBadge}>{country.region}</div>
      </div>

      <div className={styles.content}>
        <h2 className={styles.name}>{country.name.common}</h2>
        <p className={styles.officialName}>{country.name.official}</p>

        <div className={styles.infoGrid}>
          <InfoRow icon="🏛️" label="Capital" value={country.capital} />
          <InfoRow
            icon="👥"
            label="Población"
            value={formatPopulation(country.population)}
          />
          <InfoRow icon="🗺️" label="Región" value={country.region} />
          <InfoRow icon="💬" label="Idiomas" value={country.languages} />
          <InfoRow icon="💰" label="Moneda" value={country.currencies} />
        </div>

        {expanded && (
          <div className={styles.extra}>
            <InfoRow
              icon="📍"
              label="Coordenadas"
              value={`${country.coordinates[0].toFixed(2)}°, ${country.coordinates[1].toFixed(2)}°`}
            />
            <InfoRow
              icon="🕐"
              label="Zona horaria"
              value={country.timezones[0] ?? "N/A"}
            />
            {country.timezones.length > 1 && (
              <p className={styles.extraTimezones}>
                +{country.timezones.length - 1} zona(s) más
              </p>
            )}
          </div>
        )}

        <div className={styles.actions}>
          <button
            className={styles.btnToggle}
            onClick={() => setExpanded(!expanded)}
            aria-expanded={expanded}
          >
            {expanded ? "Ver menos ▲" : "Ver más ▼"}
          </button>
          <a
            href={mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={styles.btnMap}
          >
            🗾 Ver mapa
          </a>
        </div>
      </div>
    </article>
  );
}
