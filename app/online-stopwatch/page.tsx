import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import OnlineStopwatch from '@/components/new-tools/online-stopwatch/OnlineStopwatch';

const slug='online-stopwatch';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><OnlineStopwatch/></NewToolPage>;
}
