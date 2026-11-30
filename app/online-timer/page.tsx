import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import OnlineTimer from '@/components/new-tools/online-timer/OnlineTimer';

const slug='online-timer';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><OnlineTimer/></NewToolPage>;
}
