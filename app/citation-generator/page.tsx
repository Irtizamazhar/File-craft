import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import CitationGenerator from '@/components/new-tools/citation-generator/CitationGenerator';

const slug='citation-generator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><CitationGenerator/></NewToolPage>;
}
