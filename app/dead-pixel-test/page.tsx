import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import DeadPixelTest from '@/components/new-tools/dead-pixel-test/DeadPixelTest';

const slug='dead-pixel-test';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><DeadPixelTest/></NewToolPage>;
}
