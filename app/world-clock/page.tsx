import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import WorldClock from '@/components/new-tools/world-clock/WorldClock';

const slug='world-clock';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><WorldClock/></NewToolPage>;
}
