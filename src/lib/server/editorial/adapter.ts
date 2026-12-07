import "server-only";
import { readJsonBlobVersioned, writeJsonBlob } from "@/lib/server/json-blob";
import { invalidatePublicPortfolio } from "@/lib/server/portfolio-db";
import {queueEnglish} from "../english-jobs";
import { assertEnabled } from "./config";
import { EditorialService, type EditorialStore } from "./service";
import { EditorialOAuth } from "./oauth";

export const editorialStore: EditorialStore = {
  read: readJsonBlobVersioned,
  write: (name,value,etag) => writeJsonBlob(name,value,{etag}),
};
export const editorialService = new EditorialService(editorialStore,()=>assertEnabled(true),()=>{invalidatePublicPortfolio();queueEnglish(true);});
export const editorialOAuth = new EditorialOAuth(editorialStore);
