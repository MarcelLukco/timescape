// Hand-curated names people actually type. Lookup keys are normalised
// (lowercase, no diacritics). A capitalised alias is also a display name
// ("Seattle"); a lowercase one (abbreviation, Slovak form) shows the group
// label ("Pacific Time"). Generic and specific abbreviations both map to the IANA zone,
// so "PST" in July still means "what Los Angeles uses".

export interface ZoneRef {
  tz: string;
  label: string;
}

const groups: Array<[string, string, string[]]> = [
  // [IANA, label, aliases]
  ['America/Los_Angeles', 'Pacific Time', ['pt', 'pst', 'pdt', 'pacific', 'pacific time', 'la', 'l.a.', 'sf', 'San Francisco', 'Seattle', 'Silicon Valley', 'Vancouver']],
  ['America/Denver', 'Mountain Time', ['mt', 'mst', 'mdt', 'mountain', 'mountain time', 'Denver', 'Salt Lake City']],
  ['America/Phoenix', 'Arizona', ['Arizona', 'Phoenix']],
  ['America/Chicago', 'Central Time', ['ct', 'cst', 'cdt', 'central', 'central time', 'Chicago', 'Dallas', 'Houston', 'Austin']],
  ['America/New_York', 'Eastern Time', ['et', 'est', 'edt', 'eastern', 'eastern time', 'ny', 'nyc', 'New York', 'Boston', 'Miami', 'Atlanta', 'Washington', 'dc', 'Toronto', 'Montreal', 'Philadelphia']],
  ['America/Anchorage', 'Alaska Time', ['akt', 'akst', 'akdt', 'Alaska']],
  ['Pacific/Honolulu', 'Hawaii Time', ['ht', 'hst', 'Hawaii', 'Honolulu']],
  ['America/Halifax', 'Atlantic Time', ['ast', 'adt', 'atlantic', 'Halifax']],
  ['America/St_Johns', 'Newfoundland Time', ['nt', 'nst', 'ndt', 'Newfoundland']],
  ['America/Mexico_City', 'Mexico City', ['mexico', 'Mexico City', 'cdmx']],
  ['America/Sao_Paulo', 'Brasília Time', ['brt', 'brazil', 'Sao Paulo', 'rio', 'Rio de Janeiro']],
  ['America/Argentina/Buenos_Aires', 'Argentina Time', ['art', 'argentina', 'Buenos Aires']],
  ['America/Bogota', 'Bogotá', ['colombia', 'Bogota']],
  ['America/Lima', 'Lima', ['peru', 'Lima']],
  ['America/Santiago', 'Santiago', ['chile', 'Santiago']],
  ['UTC', 'UTC', ['utc', 'gmt', 'z', 'zulu', 'ut', 'greenwich']],
  ['Europe/London', 'UK Time', ['bst', 'uk', 'London', 'londyn', 'londyne', 'britain', 'england', 'Edinburgh', 'Manchester']],
  ['Europe/Dublin', 'Ireland', ['ireland', 'Dublin', 'irsko']],
  ['Europe/Lisbon', 'Western European Time', ['wet', 'west', 'portugal', 'Lisbon', 'lisabon']],
  ['Europe/Berlin', 'Central European Time', ['cet', 'cest', 'mez', 'central european', 'germany', 'nemecko', 'Berlin', 'berline', 'Munich', 'mnichov']],
  ['Europe/Bratislava', 'Bratislava', ['sk', 'slovakia', 'slovensko', 'Bratislava', 'bratislave', 'ba', 'Kosice', 'kosiciach', 'Zilina', 'ziline']],
  ['Europe/Prague', 'Prague', ['cz', 'czechia', 'cesko', 'Prague', 'praha', 'prahe', 'Brno']],
  ['Europe/Vienna', 'Vienna', ['austria', 'rakusko', 'Vienna', 'wien', 'vieden', 'viedni']],
  ['Europe/Budapest', 'Budapest', ['hungary', 'madarsko', 'Budapest', 'budapesti']],
  ['Europe/Warsaw', 'Warsaw', ['poland', 'polsko', 'Warsaw', 'varsava', 'varsave', 'Krakow']],
  ['Europe/Paris', 'Paris', ['france', 'francuzsko', 'Paris', 'pariz', 'parizi']],
  ['Europe/Madrid', 'Madrid', ['spain', 'spanielsko', 'Madrid', 'madride', 'Barcelona', 'barcelone']],
  ['Europe/Rome', 'Rome', ['italy', 'taliansko', 'Rome', 'rim', 'rime', 'Milan', 'milano']],
  ['Europe/Amsterdam', 'Amsterdam', ['netherlands', 'holandsko', 'Amsterdam', 'amsterdame']],
  ['Europe/Zurich', 'Zürich', ['switzerland', 'svajciarsko', 'Zurich', 'Geneva', 'zeneva']],
  ['Europe/Stockholm', 'Stockholm', ['sweden', 'svedsko', 'Stockholm']],
  ['Europe/Copenhagen', 'Copenhagen', ['denmark', 'dansko', 'Copenhagen', 'kodan']],
  ['Europe/Athens', 'Eastern European Time', ['eet', 'eest', 'greece', 'grecko', 'Athens', 'ateny', 'atenach']],
  ['Europe/Kyiv', 'Kyiv', ['ukraine', 'ukrajina', 'Kyiv', 'kiev', 'kyjev', 'kyjeve']],
  ['Europe/Istanbul', 'Istanbul', ['trt', 'turkey', 'turecko', 'Istanbul', 'istanbule']],
  ['Europe/Moscow', 'Moscow Time', ['msk', 'Moscow', 'moskva', 'moskve', 'russia', 'rusko']],
  ['Africa/Cairo', 'Cairo', ['egypt', 'Cairo', 'kahira']],
  ['Africa/Lagos', 'West Africa Time', ['wat', 'nigeria', 'Lagos']],
  ['Africa/Maputo', 'Central Africa Time', ['cat']],
  ['Africa/Johannesburg', 'South Africa', ['sast', 'south africa', 'Johannesburg', 'Cape Town']],
  ['Africa/Nairobi', 'East Africa Time', ['eat', 'kenya', 'Nairobi']],
  ['Asia/Dubai', 'Gulf Time', ['gst', 'uae', 'Dubai', 'dubaji', 'Abu Dhabi']],
  ['Asia/Tehran', 'Iran', ['irst', 'iran', 'Tehran', 'teheran']],
  ['Asia/Karachi', 'Pakistan Time', ['pkt', 'pakistan', 'Karachi']],
  ['Asia/Kolkata', 'India Time', ['ist', 'india', 'Mumbai', 'bombay', 'Delhi', 'New Delhi', 'Bangalore', 'Bengaluru', 'Kolkata', 'calcutta', 'Chennai']],
  ['Asia/Kathmandu', 'Nepal Time', ['npt', 'nepal', 'Kathmandu']],
  ['Asia/Dhaka', 'Bangladesh', ['bangladesh', 'Dhaka']],
  ['Asia/Bangkok', 'Indochina Time', ['ict', 'thailand', 'Bangkok', 'vietnam', 'Hanoi']],
  ['Asia/Jakarta', 'Western Indonesia', ['wib', 'indonesia', 'Jakarta', 'Bali']],
  ['Asia/Singapore', 'Singapore', ['sgt', 'Singapore', 'singapur', 'singapure']],
  ['Asia/Hong_Kong', 'Hong Kong', ['hkt', 'Hong Kong', 'hk']],
  ['Asia/Shanghai', 'China Time', ['china', 'cina', 'Beijing', 'peking', 'Shanghai', 'sanghaj', 'Shenzhen']],
  ['Asia/Taipei', 'Taipei', ['taiwan', 'Taipei']],
  ['Asia/Manila', 'Manila', ['philippines', 'Manila']],
  ['Asia/Tokyo', 'Japan Time', ['jst', 'japan', 'japonsko', 'Tokyo', 'tokio', 'tokiu', 'Osaka', 'Kyoto']],
  ['Asia/Seoul', 'Korea Time', ['kst', 'korea', 'south korea', 'Seoul', 'soul']],
  ['Australia/Perth', 'Western Australia', ['awst', 'Perth']],
  ['Australia/Adelaide', 'Central Australia', ['acst', 'acdt', 'Adelaide']],
  ['Australia/Brisbane', 'Brisbane', ['Brisbane', 'queensland']],
  ['Australia/Sydney', 'Eastern Australia', ['aest', 'aedt', 'aet', 'australia', 'Sydney', 'Melbourne', 'Canberra']],
  ['Pacific/Auckland', 'New Zealand Time', ['nzst', 'nzdt', 'nzt', 'new zealand', 'nz', 'Auckland', 'Wellington']],
];

export const ZONE_ALIASES: Record<string, ZoneRef> = {};
export function normalizeName(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

for (const [tz, label, names] of groups) {
  for (const n of names) {
    const display = n !== n.toLowerCase() ? n : label;
    ZONE_ALIASES[normalizeName(n)] = { tz, label: display };
  }
}

/** Cities offered in the "add city" suggestions and used as map dots. */
export const MAP_CITIES: Array<{ name: string; tz: string; lon: number; lat: number }> = [
  { name: 'Bratislava', tz: 'Europe/Bratislava', lon: 17.11, lat: 48.15 },
  { name: 'London', tz: 'Europe/London', lon: -0.13, lat: 51.51 },
  { name: 'New York', tz: 'America/New_York', lon: -74.0, lat: 40.71 },
  { name: 'San Francisco', tz: 'America/Los_Angeles', lon: -122.42, lat: 37.77 },
  { name: 'Chicago', tz: 'America/Chicago', lon: -87.63, lat: 41.88 },
  { name: 'Denver', tz: 'America/Denver', lon: -104.99, lat: 39.74 },
  { name: 'Honolulu', tz: 'Pacific/Honolulu', lon: -157.86, lat: 21.31 },
  { name: 'Anchorage', tz: 'America/Anchorage', lon: -149.9, lat: 61.22 },
  { name: 'Mexico City', tz: 'America/Mexico_City', lon: -99.13, lat: 19.43 },
  { name: 'São Paulo', tz: 'America/Sao_Paulo', lon: -46.63, lat: -23.55 },
  { name: 'Buenos Aires', tz: 'America/Argentina/Buenos_Aires', lon: -58.38, lat: -34.6 },
  { name: 'Reykjavík', tz: 'Atlantic/Reykjavik', lon: -21.94, lat: 64.15 },
  { name: 'Lagos', tz: 'Africa/Lagos', lon: 3.38, lat: 6.52 },
  { name: 'Cairo', tz: 'Africa/Cairo', lon: 31.24, lat: 30.04 },
  { name: 'Johannesburg', tz: 'Africa/Johannesburg', lon: 28.05, lat: -26.2 },
  { name: 'Nairobi', tz: 'Africa/Nairobi', lon: 36.82, lat: -1.29 },
  { name: 'Moscow', tz: 'Europe/Moscow', lon: 37.62, lat: 55.76 },
  { name: 'Istanbul', tz: 'Europe/Istanbul', lon: 28.98, lat: 41.01 },
  { name: 'Dubai', tz: 'Asia/Dubai', lon: 55.27, lat: 25.2 },
  { name: 'Mumbai', tz: 'Asia/Kolkata', lon: 72.88, lat: 19.08 },
  { name: 'Kathmandu', tz: 'Asia/Kathmandu', lon: 85.32, lat: 27.72 },
  { name: 'Bangkok', tz: 'Asia/Bangkok', lon: 100.5, lat: 13.76 },
  { name: 'Singapore', tz: 'Asia/Singapore', lon: 103.82, lat: 1.35 },
  { name: 'Shanghai', tz: 'Asia/Shanghai', lon: 121.47, lat: 31.23 },
  { name: 'Tokyo', tz: 'Asia/Tokyo', lon: 139.69, lat: 35.69 },
  { name: 'Seoul', tz: 'Asia/Seoul', lon: 126.98, lat: 37.57 },
  { name: 'Perth', tz: 'Australia/Perth', lon: 115.86, lat: -31.95 },
  { name: 'Sydney', tz: 'Australia/Sydney', lon: 151.21, lat: -33.87 },
  { name: 'Auckland', tz: 'Pacific/Auckland', lon: 174.76, lat: -36.85 },
  { name: 'Paris', tz: 'Europe/Paris', lon: 2.35, lat: 48.86 },
  { name: 'Berlin', tz: 'Europe/Berlin', lon: 13.4, lat: 52.52 },
  { name: 'Madrid', tz: 'Europe/Madrid', lon: -3.7, lat: 40.42 },
  { name: 'Rome', tz: 'Europe/Rome', lon: 12.5, lat: 41.9 },
  { name: 'Lisbon', tz: 'Europe/Lisbon', lon: -9.14, lat: 38.72 },
  { name: 'Helsinki', tz: 'Europe/Helsinki', lon: 24.94, lat: 60.17 },
  { name: 'Athens', tz: 'Europe/Athens', lon: 23.73, lat: 37.98 },
  { name: 'Kyiv', tz: 'Europe/Kyiv', lon: 30.52, lat: 50.45 },
  { name: 'Casablanca', tz: 'Africa/Casablanca', lon: -7.59, lat: 33.57 },
  { name: 'Kinshasa', tz: 'Africa/Kinshasa', lon: 15.27, lat: -4.44 },
  { name: 'Addis Ababa', tz: 'Africa/Addis_Ababa', lon: 38.75, lat: 9.03 },
  { name: 'Riyadh', tz: 'Asia/Riyadh', lon: 46.68, lat: 24.71 },
  { name: 'Tehran', tz: 'Asia/Tehran', lon: 51.39, lat: 35.69 },
  { name: 'Karachi', tz: 'Asia/Karachi', lon: 67.0, lat: 24.86 },
  { name: 'Dhaka', tz: 'Asia/Dhaka', lon: 90.41, lat: 23.81 },
  { name: 'Yekaterinburg', tz: 'Asia/Yekaterinburg', lon: 60.6, lat: 56.84 },
  { name: 'Novosibirsk', tz: 'Asia/Novosibirsk', lon: 82.93, lat: 55.03 },
  { name: 'Ulaanbaatar', tz: 'Asia/Ulaanbaatar', lon: 106.92, lat: 47.89 },
  { name: 'Jakarta', tz: 'Asia/Jakarta', lon: 106.85, lat: -6.21 },
  { name: 'Hong Kong', tz: 'Asia/Hong_Kong', lon: 114.17, lat: 22.32 },
  { name: 'Manila', tz: 'Asia/Manila', lon: 120.98, lat: 14.6 },
  { name: 'Taipei', tz: 'Asia/Taipei', lon: 121.57, lat: 25.03 },
  { name: 'Vladivostok', tz: 'Asia/Vladivostok', lon: 131.89, lat: 43.12 },
  { name: 'Adelaide', tz: 'Australia/Adelaide', lon: 138.6, lat: -34.93 },
  { name: 'Brisbane', tz: 'Australia/Brisbane', lon: 153.03, lat: -27.47 },
  { name: 'Toronto', tz: 'America/Toronto', lon: -79.38, lat: 43.65 },
  { name: 'Vancouver', tz: 'America/Vancouver', lon: -123.12, lat: 49.28 },
  { name: 'Phoenix', tz: 'America/Phoenix', lon: -112.07, lat: 33.45 },
  { name: 'Halifax', tz: 'America/Halifax', lon: -63.58, lat: 44.65 },
  { name: "St. John's", tz: 'America/St_Johns', lon: -52.71, lat: 47.56 },
  { name: 'Bogotá', tz: 'America/Bogota', lon: -74.07, lat: 4.71 },
  { name: 'Lima', tz: 'America/Lima', lon: -77.04, lat: -12.05 },
  { name: 'Santiago', tz: 'America/Santiago', lon: -70.67, lat: -33.45 },
  { name: 'Nuuk', tz: 'America/Nuuk', lon: -51.72, lat: 64.18 },
  { name: 'Suva', tz: 'Pacific/Fiji', lon: 178.44, lat: -18.14 },
];
