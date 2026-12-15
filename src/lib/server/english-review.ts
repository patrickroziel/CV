import type { SocialPost } from "@/lib/types";
import { textKey } from "@/lib/editions/text";
const fields=["title","subtitle","articleSubtitle","description","noticeIntro","noticeReply"] as const;
export function trackEnglishReviews(before:SocialPost|undefined|null,after:SocialPost,explicitEnglish:readonly (typeof fields[number])[]=[]):SocialPost{
  const stamps={...before?.englishSources};
  let changed=false;
  for(const field of fields){
    const value=after[field], previous=before?.[field];
    if(!value || typeof value!=="object" || !value.en)continue;
    const previousEnglish=typeof previous==="object"?previous?.en:null;
    const previousFrench=typeof previous==="object"?previous?.fr:previous;
    // A caller explicitly supplying the English edition confirms it against the current French source.
    if(explicitEnglish.includes(field) || value.en!==previousEnglish){
      const stamp=textKey(value.fr||"");
      if(stamps[field]!==stamp){stamps[field]=stamp;changed=true;}
    }else if(!stamps[field] && previousFrench!==value.fr){
      stamps[field]=textKey(previousFrench||"");changed=true;
    }
  }
  return changed?{...after,englishSources:stamps}:after;
}
