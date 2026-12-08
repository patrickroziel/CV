import {ScopeLanding} from "@/components/air/ScopeLanding";
import {pageMetadata} from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default async function ScopePage({params}:{params:Promise<{id:string}>}) { return <ScopeLanding view={{work:(await params).id}}/>; }
