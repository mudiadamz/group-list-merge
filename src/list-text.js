// The list as text, ready for the group.

export function listText({ people, header, footer, inner, emptyUntil }) {
  if (people.length === 0) return "";
  const lines = [...header];
  let shown = 0;
  const showInner = (until) => {
    while (shown < inner.length && inner[shown].after <= until) lines.push(inner[shown++].text);
  };
  people.forEach((person, i) => {
    if (person.newestPosition >= 0) showInner(person.newestPosition);
    lines.push(`${i + 1}. ${person.text}`);
  });
  showInner(Infinity);
  for (let number = people.length + 1; number <= emptyUntil; number++) lines.push(`${number}. `);
  if (footer.length > 0) lines.push("", ...footer);
  return lines.join("\n");
}
