import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import FontGenerator from '@/components/new-tools/font-generator/FontGenerator';

const slug='font-generator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><FontGenerator/></NewToolPage>;
}
