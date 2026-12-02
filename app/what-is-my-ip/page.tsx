import NewToolPage,{newToolMetadata} from '@/components/new-tools/NewToolPage';
import WhatIsMyIp from '@/components/new-tools/what-is-my-ip/WhatIsMyIp';

const slug='what-is-my-ip';
export const metadata=newToolMetadata(slug);

export default function Page(){
  return <NewToolPage slug={slug}><WhatIsMyIp/></NewToolPage>;
}
