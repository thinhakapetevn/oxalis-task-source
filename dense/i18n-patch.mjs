// Strings and lists Flowplan's own build leaves as they are.

// Archived pages leave the tree and the search but were still listed below
// their parent. Keep them out of the sub-page list; the Archive restores them.
export function patchArchivedSubpages(s) {
  return s.replace(
    /([\w$]+)\.parent_id===([\w$]+)\.id&&!\1\.journal_date/g,
    (_, page, parent) => `${page}.parent_id===${parent}.id&&!${page}.archived_at&&!${page}.journal_date`,
  );
}

// The same archived pages were offered as destinations when moving a page.
export function patchMoveTargets(s) {
  return s.replace(
    /([\w$]+)=([\w$]+)\.filter\(([\w$]+)=>!\3\.deleted_at&&!([\w$]+)\.has\(\3\.id\)\)/g,
    (_, out, pages, page, exclude) =>
      `${out}=${pages}.filter(${page}=>!${page}.deleted_at&&!${page}.archived_at&&!${exclude}.has(${page}.id))`,
  );
}

// Relation fields and other database pickers should not offer archived
// databases. The archived database stays readable from the Archive.
export function patchDatabaseLists(s) {
  return s.replace(
    /"database"===([\w$]+)\.kind&&!\1\.deleted_at/g,
    (_, page) => `"database"===${page}.kind&&!${page}.archived_at&&!${page}.deleted_at`,
  );
}

// The stored document HTML uses this German sentence while the linked
// database has not been rendered yet. English is the workspace fallback.
export function patchLinkedPlaceholder(s) {
  return s.replaceAll(
    "Verknüpfte Datenbank · Zugriff im Arbeitsbereich erforderlich",
    "Linked database · Access in the workspace required",
  );
}

// Existing documents already store the German fallback in documents.html.
// Translate it while the page is read, so the first paint is English without
// rewriting stored content.
export function patchStoredLinkedHtml(s) {
  return s.replace(
    /html:([\w$]+)\?\.html\|\|"",generation:/g,
    (_, doc) =>
      `html:(${doc}?.html||"").replaceAll("Verknüpfte Datenbank · Zugriff im Arbeitsbereich erforderlich","Linked database · Access in the workspace required"),generation:`,
  );
}

// Link previews, page embeds and exports read documents.html through this
// query. Translate the stored fallback at the source so the hover card does
// not show the German sentence.
export function patchStoredHtmlQueries(s) {
  return s.replaceAll(
    "SELECT html FROM documents WHERE page_id=?",
    "SELECT replace(html,'Verknüpfte Datenbank · Zugriff im Arbeitsbereich erforderlich','Linked database · Access in the workspace required') AS html FROM documents WHERE page_id=?",
  );
}

// A single-series chart has no second dimension that colour could encode.
// Flowplan still gives every group its own palette colour, so an eight-person
// bar chart becomes an eight-colour rainbow. Use one data colour for bars,
// columns and lines; keep the categorical palette only for donuts, flows and
// charts with an actual series/measure.
const directPalette = /([\w$]+)=([\w$.]+)\[([\w$.]+)\.palette\|\|"default"\]/g;
const arrowPalette = /([\w$]+)=([\w$]+)=>([\w$.]+)\[([\w$]+)\.palette\|\|"default"\]/g;
const oneColour = (config, palette) =>
  `${config}.kind==="donut"||${config}.kind==="flow"||${config}.seriesField||${config}.measures?.length?${palette}:["var(--chart-1)"]`;

export function patchSingleSeriesPalette(s) {
  s = s.replace(directPalette, (_, variable, palettes, config) => {
    const palette = `${palettes}[${config}.palette||"default"]`;
    return `${variable}=${oneColour(config, palette)}`;
  });
  return s.replace(arrowPalette, (_, fn, config, palettes, config2) => {
    const palette = `${palettes}[${config2}.palette||"default"]`;
    return `${fn}=${config}=>${oneColour(config2, palette)}`;
  });
}
