import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import MouseTester from '@/components/new-tools/mouse-tester/MouseTester';

const slug='mouse-tester';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><MouseTester/></NewToolPage>;
}
