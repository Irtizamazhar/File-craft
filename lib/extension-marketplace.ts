import catalog from './extension-catalog.json';

/** Generated from the extension manifests by extensions/scripts/release.mjs (branch release/extensions-free-beta). */
export type Extension={slug:string;name:string;short:string;description:string;category:string;version:string;permissions:string[];storeUrl:string|null};

// Add an entry only after checking the published listing and its publisher in the Chrome Web Store.
const verifiedListings:Readonly<Record<string,string>>={};
export const extensions:Extension[]=catalog.map(entry=>({...entry,storeUrl:verifiedListings[entry.slug]??null}));
export const publishedExtensions=extensions.filter(entry=>entry.storeUrl).length;
const bySlug=new Map(extensions.map(entry=>[entry.slug,entry]));
export const extensionBySlug=(slug:string)=>bySlug.get(slug);
