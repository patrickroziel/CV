import type {ReactNode} from "react";
import { pageMetadata } from "@/lib/server/share-edition";
export const generateMetadata = () => pageMetadata();
export default function Layout({children}:{children:ReactNode}){return children;}
