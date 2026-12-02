import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import DnsChecker from '@/components/new-tools/dns-checker/DnsChecker';

const slug='dns-checker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><DnsChecker/></NewToolPage>;
}
