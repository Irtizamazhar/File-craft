import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ChatbotBuilder from '@/components/new-tools/ai-chatbot-builder/ChatbotBuilder';
import {PRO_PRICE_USD} from '@/lib/chatbot/config';

const slug='ai-chatbot-builder';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug} offer={{price:PRO_PRICE_USD,description:'Editgoo Pro, one month'}}><ChatbotBuilder/></NewToolPage>;
}
