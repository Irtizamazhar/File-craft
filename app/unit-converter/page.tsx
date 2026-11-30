import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import UnitConverter from '@/components/new-tools/unit-converter/UnitConverter';

const slug='unit-converter';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><UnitConverter/></NewToolPage>;
}
