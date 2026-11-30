import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ThumbnailMaker from '@/components/new-tools/youtube-thumbnail-maker/ThumbnailMaker';

const slug='youtube-thumbnail-maker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ThumbnailMaker/></NewToolPage>;
}
