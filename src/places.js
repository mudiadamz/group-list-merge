// How many places the list has, when it says so.

const STATED = /\b(?:maks|maksimal|max|maximal|maximum|kuota|quota|slot|limit)\b\.?([^\d\n]{0,12})(\d{1,3})\s*(?:orang|org|peserta|pemain|nama|slot|seat|kursi|tempat|$|[),.!*])(?!\d)/im;

/** { places, emptyUntil }: how many people fit (null when unknown), and up to which number empty lines are written. */
export function countPlaces(versions, newest, header) {
  const full = versions.filter(({ isPartial }) => !isPartial);
  const numbered = full.findLast(({ emptyCount }) => emptyCount > 1)?.lastNumber ?? null;
  const stated = readStated(header.join("\n"));
  // One empty number at the end can be the last place or only an invitation: it is kept, but nobody is called too many.
  const invited = newest.emptyCount === 1 ? newest.lastNumber : 0;
  return { places: numbered && stated ? Math.max(numbered, stated) : numbered ?? stated, emptyUntil: numbered ?? invited };
}

function readStated(text) {
  const match = text.match(STATED);
  return match && !/jam|pukul|tgl|tanggal|rp|sisa|kurang/i.test(match[1]) ? Number(match[2]) : null;
}
