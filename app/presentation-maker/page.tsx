import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import PresentationMaker from '@/components/new-tools/presentation-maker/PresentationMaker';

const slug='presentation-maker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><PresentationMaker/></NewToolPage>;
}
