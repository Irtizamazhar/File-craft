import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import CurrencyConverter from '@/components/new-tools/currency-converter/CurrencyConverter';

const slug='currency-converter';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><CurrencyConverter/></NewToolPage>;
}
