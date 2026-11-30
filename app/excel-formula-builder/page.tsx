import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ExcelFormulaBuilder from '@/components/new-tools/excel-formula-builder/ExcelFormulaBuilder';

const slug='excel-formula-builder';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ExcelFormulaBuilder/></NewToolPage>;
}
