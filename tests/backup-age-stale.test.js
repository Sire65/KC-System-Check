// Regel 11: veraltete Messdaten muessen sichtbar markiert sein. Der PC Backup
// Vault laeuft manuell, daher faerbt das Alter nicht die Ampel - die Anzeige
// muss es aber ab 7 Tagen als VERALTET ausweisen.
import test from "node:test";
import assert from "node:assert/strict";

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { backupAgeInfo, STALE_DAYS } = await import("../js/recovery-readiness.js");

test("Schwelle ist 7 Tage", () => assert.equal(STALE_DAYS, 7));

test("Screenshot-Fall 1974 h wird als VERALTET in Tagen angezeigt", () => {
  assert.deepEqual(backupAgeInfo(1974), { text: "vor 82 Tagen · VERALTET", stale: true });
});

test("Frische Sicherung bleibt unmarkiert", () => {
  assert.deepEqual(backupAgeInfo(5), { text: "vor 5 h", stale: false });
  assert.deepEqual(backupAgeInfo(72), { text: "vor 3 Tagen", stale: false });
  assert.equal(backupAgeInfo(168).stale, false);
  assert.equal(backupAgeInfo(169).stale, true);
});

test("Fehlender Wert erfindet kein Alter", () => {
  for (const v of [null, undefined, "", "abc", -1]) assert.equal(backupAgeInfo(v), null);
});
