import {readFileSync} from "node:fs";
import {prepareHistory} from "./reactions-history.mjs";
try{
 if(process.stdin.isTTY||process.argv.length!==3)throw Error();
 const key=readFileSync(0,"utf8").trim();
 if(!/^[A-Za-z0-9+/]{43}=$/.test(key))throw Error();
 process.env.EDITORIAL_CRYPTO_KEY=key;
 const source=JSON.parse(readFileSync(process.argv[2],"utf8"));
 // No ID mapping assumed. Count only, do not export visitor records.
 const {revision,likes,comments}=prepareHistory(source,new Set()).counts;
 console.log(JSON.stringify({authenticated:true,revision,likes,comments}));
}catch{
 console.error("Contrôle interrompu. Vérifier la clé historique, le fichier chiffré et sa version.");
 process.exitCode=1;
}finally{delete process.env.EDITORIAL_CRYPTO_KEY}
