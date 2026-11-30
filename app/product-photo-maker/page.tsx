import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ProductPhotoMaker from '@/components/new-tools/product-photo-maker/ProductPhotoMaker';

const slug='product-photo-maker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ProductPhotoMaker/></NewToolPage>;
}
