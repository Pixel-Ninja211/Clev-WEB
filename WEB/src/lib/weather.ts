export interface Weather {
  place: string;
  temperature: number;
  feelsLike: number;
  condition: string;
  wind: number;
  high: number;
  low: number;
  rainChance: number;
}

const describe = (code: number) =>
  code === 0 ? 'Clear'
  : code <= 3 ? 'Partly cloudy'
  : code <= 48 ? 'Fog'
  : code <= 57 ? 'Drizzle'
  : code <= 67 ? 'Rain'
  : code <= 77 ? 'Snow'
  : code <= 82 ? 'Showers'
  : code <= 86 ? 'Snow showers'
  : 'Thunderstorm';

const getJson = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather service error ${res.status}`);
  return res.json();
};

const position = () =>
  new Promise<GeolocationPosition>((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, () => reject(new Error('Location not shared. Name a city instead.')), { timeout: 8000 }),
  );

/** Weather from Open-Meteo (free, no key). With no city, uses the device location. */
export async function getWeather(city?: string): Promise<Weather> {
  let lat: number, lon: number, place: string;
  if (city?.trim()) {
    const geo = await getJson(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(city.trim())}`);
    const hit = geo.results?.[0];
    if (!hit) throw new Error(`No place called "${city}" found`);
    lat = hit.latitude; lon = hit.longitude;
    place = [hit.name, hit.country_code].filter(Boolean).join(', ');
  } else {
    const p = await position();
    lat = p.coords.latitude; lon = p.coords.longitude;
    place = 'Your location';
  }
  const d = await getJson(
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&timezone=auto&forecast_days=1` +
    '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m' +
    '&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max',
  );
  return {
    place,
    temperature: Math.round(d.current.temperature_2m),
    feelsLike: Math.round(d.current.apparent_temperature),
    condition: describe(d.current.weather_code),
    wind: Math.round(d.current.wind_speed_10m),
    high: Math.round(d.daily.temperature_2m_max[0]),
    low: Math.round(d.daily.temperature_2m_min[0]),
    rainChance: d.daily.precipitation_probability_max[0] ?? 0,
  };
}
