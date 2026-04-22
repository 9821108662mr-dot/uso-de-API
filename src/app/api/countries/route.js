// restcountries.com allows max 10 fields
const FIELDS = [
  "name",
  "capital",
  "population",
  "flags",
  "languages",
  "currencies",
  "region",
  "latlng",
  "timezones",
  "cca3",
].join(",");

export async function GET() {
  try {
    const res = await fetch(
      `https://restcountries.com/v3.1/all?fields=${FIELDS}`,
      { next: { revalidate: 3600 } } // Cache for 1 hour
    );

    if (!res.ok) {
      return Response.json(
        { error: "Error al obtener datos de la API de países." },
        { status: res.status }
      );
    }

    const data = await res.json();

    // Normalize and structure the data
    const countries = data.map((country) => ({
      id: country.cca3,
      name: {
        common: country.name?.common ?? "N/A",
        official: country.name?.official ?? "N/A",
        nativeName:
          Object.values(country.name?.nativeName ?? {})[0]?.common ?? "N/A",
        spanish:
          country.translations?.spa?.common ?? country.name?.common ?? "N/A",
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
      subregion: country.subregion ?? "N/A",
      coordinates: country.latlng?.length === 2 ? country.latlng : [0, 0],
      timezones: country.timezones ?? [],
    }));

    // Sort alphabetically by Spanish name
    countries.sort((a, b) => a.name.common.localeCompare(b.name.common));

    return Response.json(countries);
  } catch (error) {
    console.error("Error en la ruta /api/countries:", error);
    return Response.json(
      { error: "Error interno del servidor." },
      { status: 500 }
    );
  }
}
