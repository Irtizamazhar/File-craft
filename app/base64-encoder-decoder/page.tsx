import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import Base64Tool from '@/components/new-tools/base64-encoder-decoder/Base64Tool';

const slug='base64-encoder-decoder';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><Base64Tool/></NewToolPage>;
}
