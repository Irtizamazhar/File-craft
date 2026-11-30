import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import TimeZoneConverter from '@/components/new-tools/time-zone-converter/TimeZoneConverter';

const slug='time-zone-converter';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><TimeZoneConverter/></NewToolPage>;
}
