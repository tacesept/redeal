const money = new Intl.NumberFormat("en-US");
const yangonTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Yangon",
  dateStyle: "medium",
  timeStyle: "short",
});

export const formatMMK = (amount: number) => `${money.format(amount)} MMK`;
export const discountPercent = (original: number, discounted: number) =>
  Math.round(((original - discounted) * 100) / original);
export const formatYangon = (date: Date) => yangonTime.format(date);
export const mapsDirections = (latitude: number, longitude: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
export const mapsPreview = (latitude: number, longitude: number) =>
  `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

const yangonOffset = 390 * 60_000;

export function toYangonInput(date: Date) {
  return new Date(date.getTime() + yangonOffset).toISOString().slice(0, 16);
}

export function parseYangonInput(input: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(input)) return null;
  const date = new Date(`${input}:00+06:30`);
  if (Number.isNaN(date.getTime()) || toYangonInput(date) !== input)
    return null;
  return date;
}
