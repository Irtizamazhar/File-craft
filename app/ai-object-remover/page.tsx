import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import AiObjectRemover from '@/components/new-tools/ai-object-remover/AiObjectRemover';

const slug='ai-object-remover';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><AiObjectRemover/></NewToolPage>;
}
