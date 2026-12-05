import type {Metadata} from 'next';
import {siteUrl} from './site';

export const editgooUrl='https://www.editgoo.com';
export const editgooOrganizationId=editgooUrl+'/#organization';
export const editgooWebSiteId=editgooUrl+'/#website';

export function itemList(name:string,entries:readonly {name:string;path:string}[]){
  return {
    '@context':'https://schema.org','@type':'ItemList',name,
    itemListOrder:'https://schema.org/ItemListUnordered',
    numberOfItems:entries.length,
    itemListElement:entries.map(({name,path},index)=>({'@type':'ListItem',position:index+1,name,url:siteUrl+path})),
  };
}

export function breadcrumbs(entries:readonly {name:string;path:string}[]){
  return {
    '@context':'https://schema.org','@type':'BreadcrumbList',
    itemListElement:[{name:'Home',path:''},...entries].map(({name,path},index)=>({
      '@type':'ListItem',position:index+1,name,item:siteUrl+path,
    })),
  };
}

export const ogImage={url:'/og-image.png',width:1200,height:630,alt:'Editgoo — online tools for PDFs, images and documents'};

/**
 * Page metadata with a canonical URL and a complete Open Graph block.
 * A page-level openGraph object replaces the root one entirely, so it must repeat siteName, locale and image.
 * Twitter cards fall back to these og: tags; the root layout only sets the card type and image.
 */
export function pageMetadata({title,description,path,type='website'}:{title:string;description:string;path:string;type?:'website'|'article'}):Metadata{
  return {title,description,alternates:{canonical:path},openGraph:{title,description,url:path,type,siteName:'Editgoo',locale:'en_US',images:[ogImage]}};
}
