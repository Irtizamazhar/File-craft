import Link from 'next/link';
import {workflowLinks} from '@/lib/workflow-links';

export default function WorkflowLinks({path,children}:{path:string;children?:React.ReactNode}){
  const links=workflowLinks[path];
  if(!links?.length)return null;

  return <section className="container advanced-related" aria-label="Related workflows">
    <h2>Related workflows</h2>
    {links.map(([href,label])=><Link key={href} href={href} prefetch={false}>{label}</Link>)}
    {children}
  </section>;
}
