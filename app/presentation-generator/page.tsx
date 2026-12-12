import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import PresentationGenerator from '@/components/new-tools/presentation-generator/PresentationGenerator';

const slug='presentation-generator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><PresentationGenerator/></NewToolPage>;
}
