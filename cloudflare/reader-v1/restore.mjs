// Call only from an authenticated, private maintenance job.
// Bind source to the private snapshot, target to a fresh empty recovery bucket.
export async function restoreObject(source,target,bucketIndex,page,index) {
 if (target===source || ![0,1,2].includes(bucketIndex) ||
     ![page,index].every(i=>Number.isSafeInteger(i)&&i>=0)) throw Error('Invalid recovery target');
 const manifest=await source.get('manifest/'+bucketIndex+'/'+page);
 if(!manifest)throw Error('Missing inventory');
 const {rows}=await manifest.json();
 const item=rows[index];
 if(!item)throw Error('Unknown object');
 const copy=await source.get('data/'+bucketIndex+'/'+item.key,{onlyIf:{etagMatches:item.etag}});
 if(!copy?.body || copy.size!==item.size)throw Error('Snapshot mismatch');
 const sha256=await crypto.subtle.digest('SHA-256',await copy.arrayBuffer());
 const src=await source.get('data/'+bucketIndex+'/'+item.key,{onlyIf:{etagMatches:item.etag}});
 const put=await target.put(item.key,src.body,{onlyIf:{etagDoesNotMatch:'*'},sha256,
   httpMetadata:copy.httpMetadata,customMetadata:copy.customMetadata});
 if(!put)throw Error('Destination already exists');
 const check=await target.get(item.key);
 if(!check||check.size!==item.size||check.etag!==item.etag)throw Error('Verification failed');
 const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',await check.arrayBuffer()));
 if(!new Uint8Array(sha256).every((v,i)=>v===hash[i]))throw Error('Digest mismatch');
 return {verified:true,bytes:item.size};
}
