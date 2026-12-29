import {createHash} from "node:crypto";
import {unseal} from "../workers/owner/crypto.mjs";

export const context="patrick-roziel/stores/reactions.json";
export const baseline="a5b5a25071581f2cb2b9fe8e16cf42becab44b86d6a2641ca6f40f93c1196b40";

// Only the encrypted envelope is hashed. Never log visitor data or write to R2.
export function fingerprint(value) {
  if(value?.encrypted!=="pr-aes256gcm-v1"||![value.iv,value.tag,value.ciphertext].every(s=>typeof s==="string"&&s.length>0))throw Error("Invalid encrypted snapshot");
  return createHash("sha256").update(JSON.stringify([value.encrypted,value.iv,value.tag,value.ciphertext])).digest("hex");
}
export function checkSnapshot(value,expected=baseline) {
  if(fingerprint(value)!==expected)throw Error("Source changed, reconcile before importing");
  let raw;
  try {raw=unseal(value,context)}catch{throw Error("Snapshot authentication failed")}
  if(!raw||typeof raw!=="object")throw Error("Unexpected data format");
  return {authenticated:true,topLevelEntries:Object.keys(raw).length};
}
