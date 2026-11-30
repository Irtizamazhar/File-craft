import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import EpubToPdf from '@/components/new-tools/epub-to-pdf/EpubToPdf';

const slug='epub-to-pdf';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><EpubToPdf/></NewToolPage>;
}
