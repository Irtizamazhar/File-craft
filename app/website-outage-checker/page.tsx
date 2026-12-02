import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import WebsiteOutageChecker from '@/components/new-tools/website-outage-checker/WebsiteOutageChecker';

const slug='website-outage-checker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><WebsiteOutageChecker/></NewToolPage>;
}
