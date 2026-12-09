import {ScopeLanding} from "@/components/air/ScopeLanding";
import {pageMetadata} from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function ScopePage() { return <ScopeLanding view={{rubric:"power-influence"}}/>; }
