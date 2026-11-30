import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ImageToExcel from '@/components/new-tools/image-to-excel/ImageToExcel';

const slug='image-to-excel';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ImageToExcel/></NewToolPage>;
}
