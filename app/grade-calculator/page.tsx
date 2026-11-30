import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import GradeCalculator from '@/components/new-tools/grade-calculator/GradeCalculator';

const slug='grade-calculator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><GradeCalculator/></NewToolPage>;
}
