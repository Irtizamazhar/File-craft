import ExtensionMarketplace from '@/components/ExtensionMarketplace';
import {extensions,publishedExtensions} from '@/lib/extension-marketplace';
import {pageMetadata} from '@/lib/seo';

export const metadata={
  ...pageMetadata({title:'Chrome Extensions',description:'Browse the free Chrome extensions Editgoo is preparing, with what each one does, the permissions it asks for and its Chrome Web Store status.',path:'/extensions'}),
  // Kept out of search results until something can be installed.
  ...(publishedExtensions?{}:{robots:{index:false,follow:true}}),
};

export default function ExtensionsPage(){
  return <>
    <section className="subpage-hero"><div className="container">
      <span className="eyebrow">EDITGOO / EXTENSIONS</span>
      <h1>Free Chrome extensions{publishedExtensions?'.':', coming soon.'}</h1>
      <p>{publishedExtensions?'Add an extension from the Chrome Web Store, then activate it with your free Editgoo account.'
        :'These extensions are not in the Chrome Web Store yet, so they cannot be installed today. An “Add to Chrome” link will appear here for each one after its listing is published.'}</p>
    </div></section>
    <ExtensionMarketplace entries={extensions}/>
  </>;
}
