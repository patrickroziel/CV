import 'server-only';
import { readJsonBlobVersioned, writeJsonBlob } from '../json-blob';
import { GitHubOwnerSetup } from './github-setup';
import { editorialBase } from './config';
export const ownerSetup=()=>new GitHubOwnerSetup({read:readJsonBlobVersioned,write:(name,value,etag)=>writeJsonBlob(name,value,{etag})},editorialBase());
export async function ownerOAuthCredentials(){
  const clientId=process.env.GITHUB_OAUTH_CLIENT_ID?.trim(),clientSecret=process.env.GITHUB_OAUTH_CLIENT_SECRET?.trim();
  return clientId&&clientSecret?{clientId,clientSecret}:ownerSetup().credentials();
}
