// The list as text, ready for the group.

export function listText({ people, header, footer, sections }) {
  if (people.length === 0) return "";
  const lines = [...header];
  let total = 0;
  for (const section of sections) {
    lines.push(...section.heading);
    const offset = section.isContinued ? total : 0;
    let shown = 0;
    const showInner = (until) => {
      while (shown < section.inner.length && section.inner[shown].after <= until) lines.push(section.inner[shown++].text);
    };
    section.people.forEach((person, i) => {
      if (person.newestPosition >= 0 && !person.isPlaced) showInner(person.newestPosition);
      lines.push(`${offset + i + 1}. ${person.text}`);
    });
    showInner(Infinity);
    for (let number = section.people.length + 1; number <= section.emptyUntil; number++) lines.push(`${offset + number}. `);
    total += Math.max(section.people.length, section.emptyUntil);
  }
  if (footer.length > 0) lines.push("", ...footer);
  return lines.join("\n");
}
