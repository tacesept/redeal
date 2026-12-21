// Supported Yangon city subset, cross-checked against MIMU Yangon maps and Pcodes.
// https://themimu.info/states_regions/yangon
export const townships = [
  "Ahlon",
  "Bahan",
  "Botataung",
  "Dagon",
  "Hlaing",
  "Insein",
  "Kamayut",
  "Kyauktada",
  "Mayangone",
  "North Okkalapa",
  "Pazundaung",
  "Sanchaung",
  "South Okkalapa",
  "Tamwe",
  "Thingangyun",
  "Yankin",
] as const;

// A city-level range check. Reviewers confirm the pin matches the address and township.
export const yangonBounds = {
  south: 16.73,
  north: 17.05,
  west: 95.99,
  east: 96.33,
};
