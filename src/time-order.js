// The order in which messages were sent, from the times WhatsApp puts in front. In any doubt there is none.

/** Numbers that sort like the times of these stamps, or null when they can be read in more than one way. */
export function readTimes(stamps) {
  if (stamps.length === 0 || stamps.some((stamp) => !stamp)) return null;
  // Copies from two phones can mean two different things by one number.
  const shapes = new Set(stamps.map((stamp) => stamp.toLowerCase().replace(/\d+/g, "0").replace(/[ap]\.?m\.?/, "m").replace(/\s+/g, " ").trim()));
  if (shapes.size > 1) return null;
  const parts = stamps.map(readStamp);
  if (parts.some((part) => !part) || !isClockClear(parts)) return null;
  const readings = [(a, b) => [b, a], (a, b) => [a, b]].map((read) => readDays(parts, read)).filter(Boolean);
  if (readings.length === 0) return null;
  const orders = readings.map((times) => stamps.map((_, i) => i).sort((a, b) => times[a] - times[b] || a - b).join());
  return new Set(orders).size === 1 ? readings[0] : null;
}

function readStamp(stamp) {
  const date = stamp.match(/(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?!\d)/);
  const clock = stamp.replace(date?.[0] ?? "", " ").match(/(\d{1,2})[.:](\d\d)(?:[.:](\d\d))?\s*([ap])?/i);
  if (!date || !clock) return null;
  const [hour, minute, second] = [clock[1], clock[2], clock[3] ?? 0].map(Number);
  const half = clock[4]?.toLowerCase();
  if (minute > 59 || second > 59 || (half ? hour < 1 || hour > 12 : hour > 23)) return null;
  const year = date[3] ? Number(date[3]) % 100 : null;
  return { first: Number(date[1]), second: Number(date[2]), year, half, hour, isPadded: clock[1].startsWith("0"), seconds: ((half ? (hour % 12) + (half === "p" ? 12 : 0) : hour) * 60 + minute) * 60 + second };
}

// "7.02" without am or pm is the morning only where hours up to 23 are written.
const isClockClear = (parts) => parts.every(({ half }) => half) || parts.some(({ hour, isPadded }) => hour > 12 || isPadded);

function readDays(parts, read) {
  const dates = parts.map(({ first, second, year }) => [year, ...read(first, second)]);
  if (dates.some(([year, month, day]) => month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(2000 + (year ?? 0), month, 0)).getUTCDate())) return null;
  const days = dates.map(([year, month, day]) => Date.UTC(2000 + (year ?? 0), month - 1, day) / 1000);
  // Without a year, January can be after December.
  if (dates[0][0] === null && Math.max(...days) - Math.min(...days) > 180 * 86400) return null;
  return days.map((day, i) => day + parts[i].seconds);
}
