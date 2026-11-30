import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import GpaCalculator from '@/components/new-tools/gpa-calculator/GpaCalculator';

const slug='gpa-calculator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><GpaCalculator/></NewToolPage>;
}
