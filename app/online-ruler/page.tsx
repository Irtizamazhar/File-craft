import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import OnlineRuler from '@/components/new-tools/online-ruler/OnlineRuler';

const slug='online-ruler';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><OnlineRuler/></NewToolPage>;
}
