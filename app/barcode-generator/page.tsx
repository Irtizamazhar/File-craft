import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import BarcodeGenerator from '@/components/new-tools/barcode-generator/BarcodeGenerator';

const slug='barcode-generator';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><BarcodeGenerator/></NewToolPage>;
}
