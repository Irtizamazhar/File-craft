import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ScientificCalculator from '@/components/new-tools/scientific-calculator/ScientificCalculator';

const slug='scientific-calculator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ScientificCalculator/></NewToolPage>;
}
