import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import TextToGif from '@/components/new-tools/text-to-gif/TextToGif';

const slug='text-to-gif';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><TextToGif/></NewToolPage>;
}
