import assert from "node:assert/strict";
import test from "node:test";
import { createCipheriv, createHash, generateKeyPairSync, privateDecrypt, randomBytes, constants } from "node:crypto";
import { verifyExistingKey, wrapForRecipient } from "../scripts/prepare-cloudflare-key-transfer.mjs";
const key=randomBytes(32);
const other=randomBytes(32);
const context="patrick-roziel/stores/portfolio.json";
const data={revision:113,data:{socialPosts:[{id:"synthetic"}]}};
const iv=randomBytes(12);
const cipher=createCipheriv("aes-256-gcm",key,iv);
cipher.setAAD(Buffer.from(context));
const body=Buffer.concat([cipher.update(JSON.stringify(data)),cipher.final()]);
const envelope={encrypted:"pr-aes256gcm-v1",iv:iv.toString("base64"),tag:cipher.getAuthTag().toString("base64"),ciphertext:body.toString("base64")};
const {publicKey,privateKey}=generateKeyPairSync("rsa",{modulusLength:3072});
const pem=publicKey.export({type:"spki",format:"pem"});
const fingerprint=createHash("sha256").update(publicKey.export({type:"spki",format:"der"})).digest("hex");
test("decrypts a synthetic portfolio using authenticated original object path",()=>assert.deepEqual(verifyExistingKey(key,envelope,context),data));
test("rejects a wrong key, wrong path or altered authentication tag",()=>{
 assert.throws(()=>verifyExistingKey(other,envelope,context));
 assert.throws(()=>verifyExistingKey(key,envelope,context+"2"));
 const bad=Buffer.from(envelope.tag,"base64");bad[0]^=1;
 assert.throws(()=>verifyExistingKey(key,{...envelope,tag:bad.toString("base64")},context));
});
test("wraps only for the pinned RSA recipient, preserving the original AES key",()=>{
 const wrapped=wrapForRecipient(key,pem,fingerprint);
 assert.equal(wrapped.recipient,fingerprint);
 assert.deepEqual(privateDecrypt({key:privateKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:"sha256"},Buffer.from(wrapped.ciphertext,"base64")),key);
 assert.throws(()=>wrapForRecipient(key,pem,"0".repeat(64)));
});
