import{latestResult,subscribe}from"./state.js";

function norm(v){return String(v||"").toLowerCase()}
function yes(v){return ["ok","pass","passed","success","healthy"].includes(norm(v))}
// Regel 11: Veraltete Messdaten sichtbar markieren. Der PC Backup Vault laeuft
// manuell; das Alter faerbt deshalb bewusst nicht die Ampel, wird ab
// STALE_DAYS aber deutlich als VERALTET ausgewiesen.
export const STALE_DAYS=7;
export function backupAgeInfo(hours){
  if(hours===null||hours===undefined||hours==="")return null;
  const h=Number(hours);if(!Number.isFinite(h)||h<0)return null;
  const base=h<48?`vor ${Math.round(h)} h`:`vor ${Math.round(h/24)} Tagen`;
  const stale=h>STALE_DAYS*24;
  return{text:stale?`${base} · VERALTET`:base,stale};
}
function findCard(){return [...document.querySelectorAll("#operationsOverview .kc-ops-card")].find(c=>c.textContent?.includes("Backup & Sicherheit"))||null}
function row(label,value){const d=document.createElement("div");d.className="kc-ops-fact";const a=document.createElement("span");a.className="muted";a.textContent=label;const b=document.createElement("span");b.textContent=value;d.append(a,b);return d}
function render(){
  if(typeof document==="undefined")return;
  const card=findCard();if(!card)return;
  card.querySelector(".kc-recovery-facts")?.remove();
  const b2=latestResult("b2");
  const backup=latestResult("backup");
  const integrity=b2?.metrics?.integrity||b2?.metrics?.verification_status||null;
  const restore=b2?.metrics?.restore||b2?.metrics?.restore_status||null;
  const verify=backup?.metrics?.verification_status||integrity||null;
  const recoveryOk=(yes(verify)||yes(integrity))&&(!restore||yes(restore));
  const box=document.createElement("div");box.className="kc-ops-facts kc-recovery-facts";
  box.append(row("Recovery geprüft",recoveryOk?"JA":(verify||integrity||restore)?"PRÜFEN":"NOCH KEINE TELEMETRIE"));
  if(verify||integrity)box.append(row("Integrität / Verify",String(verify||integrity).toUpperCase()));
  if(restore)box.append(row("Restore-Test",String(restore).toUpperCase()));
  const age=backupAgeInfo(b2?.metrics?.backup_age_hours);
  if(age){
    const r=row("Letzter Backup-Lauf",age.text);
    if(age.stale){r.dataset.stale="1";r.lastChild.style.color="var(--warn, #f5b942)";r.lastChild.style.fontWeight="700"}
    box.append(r);
    if(age.stale){const hint=document.createElement("div");hint.className="muted small kc-backup-stale";hint.textContent=`Veraltet: Die letzte manuelle Sicherung ist älter als ${STALE_DAYS} Tage. Das ist kein Alarm – bitte bei Gelegenheit den PC Backup Vault starten.`;box.append(hint)}
  }
  const note=document.createElement("div");note.className="muted small";note.textContent="Manuell gestartete Backups werden nur nach gemeldetem Ergebnis bewertet; fehlender täglicher Lauf ist kein Vorfall.";box.append(note);
  card.append(box);
}
if(typeof document!=="undefined")subscribe(render);
