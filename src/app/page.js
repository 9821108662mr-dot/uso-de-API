import HomePage from "./HomePage";

export const metadata = {
  title: "Países del Mundo | Explorer",
  description:
    "Explora información detallada de todos los países del mundo: capital, población, idiomas, monedas, coordenadas y más.",
};

// restcountries.com allows max 10 fields
const FIELDS = [
  "name", "capital", "population", "flags",
  "languages", "currencies", "region",
  "latlng", "timezones", "cca3",
].join(",");

async function getCountries() {
  try {
    const res = await fetch(
      `https://restcountries.com/v3.1/all?fields=${FIELDS}`,
      { next: { revalidate: 3600 } }
    );

    if (!res.ok) {
      return { countries: [], error: "Error al obtener datos de la API de países." };
    }

    const data = await res.json();

    const countries = data.map((country) => ({
      id: country.cca3,
      name: {
        common: country.name?.common ?? "N/A",
        official: country.name?.official ?? "N/A",
        spanish: country.translations?.spa?.common ?? country.name?.common ?? "N/A",
      },
      capital: country.capital?.[0] ?? "N/A",
      population: country.population ?? 0,
      flag: country.flags?.svg ?? country.flags?.png ?? "",
      flagAlt: country.flags?.alt ?? `Bandera de ${country.name?.common}`,
      languages: country.languages
        ? Object.values(country.languages).join(", ")
        : "N/A",
      currencies: country.currencies
        ? Object.values(country.currencies)
            .map((c) => `${c.name} (${c.symbol ?? ""})`)
            .join(", ")
        : "N/A",
      region: country.region ?? "N/A",
      subregion: "N/A",
      coordinates: country.latlng?.length === 2 ? country.latlng : [0, 0],
      timezones: country.timezones ?? [],
    }));

    countries.sort((a, b) => a.name.common.localeCompare(b.name.common));

    return { countries, error: null };
  } catch (err) {
    console.error("Error fetching countries:", err);
    return { countries: [], error: "No se pudo conectar con la API de países." };
  }
}

export default async function Page() {
  const { countries, error } = await getCountries();
  return <HomePage initialCountries={countries} error={error} />;
}

