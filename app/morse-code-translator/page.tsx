import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import MorseTranslator from '@/components/new-tools/morse-code-translator/MorseTranslator';

const slug='morse-code-translator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><MorseTranslator/></NewToolPage>;
}
