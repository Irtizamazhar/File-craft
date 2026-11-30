import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import PhotoToSticker from '@/components/new-tools/photo-to-sticker/PhotoToSticker';

const slug='photo-to-sticker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><PhotoToSticker/></NewToolPage>;
}
