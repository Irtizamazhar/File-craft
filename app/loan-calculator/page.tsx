import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import LoanCalculator from '@/components/new-tools/loan-calculator/LoanCalculator';

const slug='loan-calculator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><LoanCalculator/></NewToolPage>;
}
