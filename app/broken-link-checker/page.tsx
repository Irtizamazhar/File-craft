import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import BrokenLinkChecker from '@/components/new-tools/broken-link-checker/BrokenLinkChecker';

const slug='broken-link-checker';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><BrokenLinkChecker/></NewToolPage>;
}
