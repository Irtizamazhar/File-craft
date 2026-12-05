'use client';
import {usePathname} from 'next/navigation';
import Link from 'next/link';
import {Home,LayoutGrid,Clock,User} from 'lucide-react';
import {useSession} from '@/lib/session-client';

function WorkspaceNavigation(){
  const session=useSession();
  return <>
    <div className="mobile-tool-nav-space"/>
    <nav className="mobile-tool-nav" aria-label="Workspace navigation">
      <Link href="/"><Home size={21} aria-hidden="true"/>Home</Link>
      <Link href="/tools" className="active"><LayoutGrid size={21} aria-hidden="true"/>Tools</Link>
      {session.status==='user'?<>
        <Link href="/dashboard#recent-activity"><Clock size={21} aria-hidden="true"/>Recent</Link>
        <Link href="/dashboard"><User size={21} aria-hidden="true"/>Account</Link>
      </>:<Link href="/login"><User size={21} aria-hidden="true"/>Log in</Link>}
    </nav>
  </>;
}

export default function MobileToolsNav(){
  const path=usePathname();
  if(!path.startsWith('/tools')&&!['/edit-pdf','/remove-background','/file-compressor'].includes(path))return null;
  return <WorkspaceNavigation/>;
}
