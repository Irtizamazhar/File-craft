import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import FlowchartMaker from '@/components/new-tools/flowchart-maker/FlowchartMaker';

const slug='flowchart-maker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><FlowchartMaker/></NewToolPage>;
}
