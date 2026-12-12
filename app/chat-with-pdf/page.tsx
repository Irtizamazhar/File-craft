import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ChatWithPdf from '@/components/new-tools/ai-pdf/ChatWithPdf';
import {PRO_PRICE_USD} from '@/lib/chatbot/config';

const slug='chat-with-pdf';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug} offer={{price:PRO_PRICE_USD,description:'Editgoo Pro, one month'}}><ChatWithPdf/></NewToolPage>;
}
