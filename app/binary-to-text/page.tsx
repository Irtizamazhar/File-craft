import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import BinaryToText from '@/components/new-tools/binary-to-text/BinaryToText';

const slug='binary-to-text';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><BinaryToText/></NewToolPage>;
}
