import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import ChartMaker from '@/components/new-tools/chart-maker/ChartMaker';

const slug='chart-maker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><ChartMaker/></NewToolPage>;
}
