import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import AddTextToImage from '@/components/new-tools/add-text-to-image/AddTextToImage';

const slug='add-text-to-image';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><AddTextToImage/></NewToolPage>;
}
