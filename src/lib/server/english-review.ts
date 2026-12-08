import type { SocialPost } from "@/lib/types";
import { textKey } from "@/lib/editions/text";
const fields=["title","subtitle","articleSubtitle","description","noticeIntro","noticeReply"] as const;
export function trackEnglishReviews(before:SocialPost|undefined|null,after:SocialPost):SocialPost{
  const stamps={...before?.englishSources};
  let changed=false;
  for(const field of fields){
    const value=after[field], previous=before?.[field];
    if(!value || typeof value!=="object" || !value.en)continue;
    const previousEnglish=typeof previous==="object"?previous?.en:null;
    const previousFrench=typeof previous==="object"?previous?.fr:previous;
    if(value.en!==previousEnglish || (!stamps[field] && previousFrench!==value.fr)){
      stamps[field]=textKey(value.en!==previousEnglish?value.fr||"":previousFrench||"");changed=true;
    }
  }
  return changed?{...after,englishSources:stamps}:after;
}
