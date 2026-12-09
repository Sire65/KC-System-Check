// Prueft die Marktbereitschaft (9 Komponenten) gegen die echte Funktion aus
// js/market-mode.js - keine Nachbildung. Massgeblich ist Regel 11:
// UNKNOWN / fehlende Telemetrie darf nie als OK oder BEREIT erscheinen.
import test from "node:test";
import assert from "node:assert/strict";

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { evaluateMarket, readiness, heartbeatState } = await import("../js/market-mode.js");

const vor = s => new Date(Date.now() - s * 1000).toISOString();
const results = map => id => (map[id] ? { id, status: map[id] } : null);
const cloudOk = results({ kc_core: "healthy", mirror: "healthy", neon: "not_configured" });
const manager = { program_id: "kc-pc-manager", instance_id: "pc-1", status: "ONLINE", measured_at: vor(30) };

test("Zustand vom Screenshot: 3/9 messbar, nicht BEREIT", () => {
  const r = evaluateMarket({ active: true, heartbeats: [manager], result: cloudOk });
  assert.equal(r.components.length, 9);
  assert.equal(r.ready.measured, 3);
  assert.equal(r.ready.missing, 6);
  assert.equal(r.ready.text, "NOCH NICHT VOLLSTÄNDIG BEWERTBAR · 3/9 messbar");
  assert.equal(r.neon.text, "VORBEREITET");
  for (const k of ["kasse1", "kasse2", "router", "printer", "butler"]) assert.equal(r[k].text, "TELEMETRIE VORBEREITET", k);
});

test("Alle neun Komponenten frisch und gesund: BEREIT 9/9", () => {
  const hb = [
    manager,
    { program_id: "kc-kasse", kasse_no: 1, instance_id: "tab-a", status: "OK", measured_at: vor(20) },
    { program_id: "kc-kasse", kasse_no: 2, instance_id: "tab-b", status: "OK", measured_at: vor(25) },
    { program_id: "router", instance_id: "r1", status: "OK", latency_ms: 40, signal_percent: 80, measured_at: vor(30) },
    { program_id: "bondrucker", instance_id: "p1", status: "OK", paper_status: "OK", measured_at: vor(30) },
    { program_id: "money-butler", instance_id: "mb1", status: "OK", fill_percent: 60, measured_at: vor(30) },
  ];
  const r = evaluateMarket({ active: true, heartbeats: hb, result: results({ kc_core: "healthy", mirror: "healthy", neon: "healthy" }) });
  assert.equal(r.ready.text, "BEREIT · 9/9 messbar");
});

test("Unbekannter Status zaehlt nie als messbar oder OK", () => {
  const r = evaluateMarket({ active: true, heartbeats: [], result: results({ kc_core: "irgendwas" }) });
  assert.equal(r.supabase.text, "UNBEKANNT");
  assert.equal(r.ready.measured, 0);
  assert.doesNotMatch(r.ready.text, /^BEREIT/);
});

test("Veralteter Heartbeat: im Markt NICHT BEREIT, nicht OK", () => {
  const alt = { ...manager, measured_at: vor(600) };
  assert.equal(heartbeatState(alt).state, "idle");
  const r = evaluateMarket({ active: true, heartbeats: [alt], result: cloudOk });
  assert.match(r.ready.text, /^NICHT BEREIT · 1 Komponente\(n\) nicht aktiv/);
  const vorher = evaluateMarket({ active: false, heartbeats: [alt], result: cloudOk });
  assert.match(vorher.ready.text, /^VORBEREITUNG/);
});

test("90-180 s alter Heartbeat ist PRUEFEN", () => {
  assert.equal(heartbeatState({ ...manager, measured_at: vor(120) }).state, "warn");
});

test("Stoerung schlaegt alles andere", () => {
  const hb = [manager, { program_id: "router", instance_id: "r1", status: "OK", latency_ms: 5000, measured_at: vor(10) }];
  const r = evaluateMarket({ active: true, heartbeats: hb, result: cloudOk });
  assert.equal(r.router.state, "bad");
  assert.match(r.ready.text, /^NICHT BEREIT · 1 Störung/);
});

test("Zwei aktive Tablets mit derselben Kassennummer: Konflikt statt Kasse 2", () => {
  const hb = [
    { program_id: "kc-kasse", kasse_no: 1, instance_id: "tab-a", status: "OK", measured_at: vor(10) },
    { program_id: "kc-kasse", kasse_no: 1, instance_id: "tab-b", status: "OK", measured_at: vor(20) },
  ];
  const r = evaluateMarket({ active: true, heartbeats: hb, result: cloudOk });
  assert.equal(r.kasse1.state, "bad");
  assert.match(r.kasse1.text, /doppelte aktive Zuordnung/);
  assert.equal(r.kasse2.text, "TELEMETRIE VORBEREITET");
});

test("readiness: Reihenfolge Stoerung > inaktiv > Pruefen > fehlend", () => {
  const c = s => ({ state: s });
  assert.match(readiness([c("bad"), c("warn"), c("idle")], true).text, /^NICHT BEREIT · 1 Störung/);
  assert.match(readiness([c("warn"), c("idle")], true).text, /^NICHT BEREIT · 1 Komponente/);
  assert.match(readiness([c("warn"), c("prepared")], true).text, /^EINGESCHRÄNKT/);
  assert.match(readiness([c("ok"), c("prepared")], true).text, /^NOCH NICHT VOLLSTÄNDIG BEWERTBAR · 1\/2/);
});
