import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import SpellChecker from '@/components/new-tools/spell-checker/SpellChecker';

const slug='spell-checker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><SpellChecker/></NewToolPage>;
}
