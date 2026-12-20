const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const dataSource = fs.readFileSync("public/phase184-ethiopia-map-data.js", "utf8");
const sandbox = { window: {} };
vm.runInNewContext(dataSource, sandbox);
const data = sandbox.window.WALTAJJII_ETHIOPIA_MAP_DATA;

test("map data includes all 14 current regional and city administrations", () => {
  assert.equal(data.regions.length, 14);
  assert.equal(new Set(data.regions.map(region => region.code)).size, 14);
  for (const region of data.regions) {
    assert.ok(region.d.length > 100, region.name + " geometry missing");
    assert.equal(region.centroid.length, 2);
  }
});

test("public destination catalogue includes requested heritage and natural places", () => {
  const names = new Set(data.places.map(place => place.name));
  for (const name of [
    "Jimma Abajifar Palace", "Sof Omar Cave", "Lalibela", "Axum",
    "Harar Jugol", "Fasil Ghebbi, Gondar", "Tiya", "Konso Cultural Landscape",
    "Simien Mountains", "Bale Mountains National Park", "Danakil Depression",
    "Erta Ale", "Lake Tana", "Blue Nile Falls", "Ethiopian Airlines · Bole"
  ]) assert.ok(names.has(name), name + " is missing");
  assert.ok(data.places.length >= 30);
});

test("Assab is explicitly represented as a historical coastal reference in present-day Eritrea", () => {
  const assab = data.places.find(place => place.id === "assab");
  assert.ok(assab);
  assert.equal(assab.kind, "coastal");
  assert.match(assab.area, /Eritrea/);
  assert.match(assab.description, /present-day Eritrea/);
  assert.match(assab.description, /not part of Ethiopia/);
  assert.ok(assab.x > 1000, "Assab marker must sit beyond the present-day Ethiopia map outline");
  assert.equal(data.viewBox.width, 1100);
});

test("public map entry points are available before authentication", () => {
  const html = fs.readFileSync("public/index.html", "utf8");
  const mapIndex = html.indexOf('id="wt-ethiopia-origins"');
  const authIndex = html.indexOf('id="auth-panel"');
  assert.ok(mapIndex >= 0 && mapIndex < authIndex);
  assert.match(html, /id="wt-ethiopia-origins" hidden/);
  assert.match(html, /id="wt-ethiopia-open"[^>]*href="#wt-ethiopia-origins"/);
  assert.match(html, /href="#wt-ethiopia-origins"[^>]*>[^<]*<span/);
  assert.match(html, /phase184-ethiopia-map-data\.js/);
  assert.match(html, /phase184-ethiopia-map\.js/);
  assert.match(html, /phase184-ethiopia-map\.css/);
});

test("map client supports region selection, keyboard activation, search, filters, pan and zoom", () => {
  const js = fs.readFileSync("public/phase184-ethiopia-map.js", "utf8");
  for (const feature of [
    "selectRegion", "selectPlace", "addEventListener(\"keydown\"",
    'addEventListener("input",renderList)', "data-map-filter",
    "pointerdown", "pointermove", "wt-ethiopia-zoom-in", "addEventListener(\"wheel\"", "openstreetmap.org/search?query="
  ]) assert.ok(js.includes(feature), feature + " interaction missing");
});

test("Phase 185 adds the requested Oromia cities and Kersa hometown legacy entry", () => {
  const byId = new Map(data.places.map(place => [place.id, place]));
  for (const id of ["asella", "shashemene", "bale-robe", "munessa-kersa"]) {
    assert.ok(byId.has(id), id + " is missing");
    assert.equal(byId.get(id).kind, "city");
    assert.ok(byId.get(id).description.length > 35);
    assert.ok(byId.get(id).x >= 0 && byId.get(id).x <= data.viewBox.width);
    assert.ok(byId.get(id).y >= 0 && byId.get(id).y <= data.viewBox.height);
  }
  assert.match(byId.get("asella").name, /Asella/);
  assert.match(byId.get("munessa-kersa").name, /Kersa/);
  assert.match(byId.get("munessa-kersa").description, /hometown/i);
  assert.match(byId.get("munessa-kersa").description, /personal legacy/i);
});
