import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import PdfSummarizer from '@/components/new-tools/ai-pdf/PdfSummarizer';
import {PRO_PRICE_USD} from '@/lib/chatbot/config';

const slug='pdf-summarizer';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug} offer={{price:PRO_PRICE_USD,description:'Editgoo Pro, one month'}}><PdfSummarizer/></NewToolPage>;
}
