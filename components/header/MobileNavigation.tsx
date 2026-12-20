'use client';

import {useEffect,useRef,useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,ArrowRight,ArrowLeftRight,ChevronRight,Crop,Eraser,FileImage,FilePen,FileText,Files,Grid2X2,Image as ImageIcon,Layers,Maximize2,Minimize2,Puzzle,RotateCw,ScanText,Search,Sparkles,Split,Tag,Type,X,type LucideIcon} from 'lucide-react';
import Brand from '../Brand';
import {directoryTools,inDirectoryCategory,type DirectoryTool} from '@/lib/directory';
import styles from './mobile-navigation.module.css';

const groups=[
  {label:'PDF',title:'PDF Tools',icon:FileText},
  {label:'Image',title:'Image Tools',icon:ImageIcon},
  {label:'Convert',title:'Convert Tools',icon:ArrowLeftRight},
  {label:'Text',title:'Text Tools',icon:Type},
  {label:'Other',title:'Other Tools',icon:Grid2X2}
] as const;
type Category=(typeof groups)[number]['label'];
type Filter='All'|Category;
type Menu={label:string;links:string[][]};
type Featured={category:Category;icon:LucideIcon;tone:string;alias?:string};
const featured:Partial<Record<string,Featured>>={
  'merge-pdf':{category:'PDF',icon:Files,tone:'rose'},
  'split-pdf':{category:'PDF',icon:Split,tone:'purple'},
  'compress-pdf':{category:'PDF',icon:Minimize2,tone:'blue'},
  'edit-pdf':{category:'PDF',icon:FilePen,tone:'green'},
  'pdf-to-jpg':{category:'PDF',icon:FileImage,tone:'orange',alias:'pdf to image'},
  'image-to-pdf':{category:'PDF',icon:FileImage,tone:'blue'},
  'resize-image':{category:'Image',icon:Maximize2,tone:'purple'},
  'crop-image':{category:'Image',icon:Crop,tone:'rose'},
  'remove-background':{category:'Image',icon:Eraser,tone:'green'},
  'rotate-image':{category:'Image',icon:RotateCw,tone:'blue'},
  'compress-image':{category:'Image',icon:ImageIcon,tone:'green'},
  'png-to-webp':{category:'Image',icon:ArrowLeftRight,tone:'blue',alias:'convert image image converter'},
  'ai-photo-enhancer':{category:'Image',icon:Sparkles,tone:'orange'}
};
const textSlugs=new Set(['typing-test','word-counter','citation-generator','spell-checker','text-difference-checker','font-generator']);
function categoryOf(tool:DirectoryTool):Category{
  const pinned=featured[tool.slug];
  if(pinned)return pinned.category;
  if(inDirectoryCategory(tool,'Images'))return 'Image';
  if(inDirectoryCategory(tool,'Convert')||tool.name.includes('Converter'))return 'Convert';
  if(inDirectoryCategory(tool,'PDF'))return 'PDF';
  if(textSlugs.has(tool.slug))return 'Text';
  return 'Other';
}
const orderedTools=[
  ...Object.keys(featured).flatMap(slug=>directoryTools.filter(tool=>tool.slug===slug)),
  ...directoryTools.filter(tool=>!featured[tool.slug])
].map(tool=>({tool,category:categoryOf(tool)}));
const normalize=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

export default function MobileNavigation({menus,guest,onDismiss}:{menus:Menu[];guest:boolean;onDismiss:()=>void}){
  const [showTools,setShowTools]=useState(false);
  const [filter,setFilter]=useState<Filter>('All');
  const [search,setSearch]=useState('');
  const dialog=useRef<HTMLDialogElement>(null);
  const body=useRef<HTMLDivElement>(null);
  const allTools=useRef<HTMLButtonElement>(null);
  const back=useRef<HTMLButtonElement>(null);
  const terms=normalize(search).split(' ').filter(Boolean);
  const matching=orderedTools.filter(({tool,category})=>{
    if(filter!=='All'&&category!==filter)return false;
    const haystack=normalize([tool.name,tool.slug,tool.category,tool.description,tool.keywords,category,featured[tool.slug]?.alias].join(' '));
    return terms.every(term=>haystack.includes(term));
  });

  useEffect(()=>{
    const panel=dialog.current;
    if(!panel)return;
    const previousOverflow=document.body.style.overflow;
    const viewport=window.visualViewport;
    const resizeTarget=viewport??window;
    const updateViewport=()=>{
      panel.style.setProperty('--mobile-visible-height',`${viewport?.height??window.innerHeight}px`);
      panel.style.setProperty('--mobile-visible-top',`${viewport?.offsetTop??0}px`);
    };
    updateViewport();
    resizeTarget.addEventListener('resize',updateViewport);
    viewport?.addEventListener('scroll',updateViewport);
    panel.showModal();
    document.body.style.overflow='hidden';
    return ()=>{
      resizeTarget.removeEventListener('resize',updateViewport);
      viewport?.removeEventListener('scroll',updateViewport);
      panel.close();
      document.body.style.overflow=previousOverflow;
      if(window.matchMedia('(max-width: 900px)').matches&&!document.activeElement?.closest('.acct-menu')){
        document.querySelector<HTMLButtonElement>('.site-header .mobile-menu')?.focus({preventScroll:true});
      }
    };
  },[]);
  useEffect(()=>{
    body.current?.scrollTo(0,0);
    (showTools?back:allTools).current?.focus({preventScroll:true});
  },[showTools]);

  function chooseCategory(next:Filter){
    setFilter(next);
    body.current?.scrollTo(0,0);
  }

  return <dialog ref={dialog} id="mobile-navigation" className={styles.dialog} data-tools={showTools} aria-labelledby="mobile-navigation-heading"
    onCancel={event=>{event.preventDefault();onDismiss()}}
    onClick={event=>{if(event.target===event.currentTarget)onDismiss()}}>
    <div className={styles.surface}>
      <div className={styles.header}>
        <svg className={styles.topWave} viewBox="0 0 420 114" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="mobile-nav-wave" x2=".8" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#f80032"/><stop offset="1" stopColor="#ffb1c3"/></linearGradient></defs>
          <path fill="#ffdce4" d="M174 0H420V105C307 101 282 29 174 0Z"/>
          <path fill="url(#mobile-nav-wave)" d="M193 0H420V100C323 88 292 25 193 0Z"/>
        </svg>
        <div className={styles.identity}><Brand/><p>All-in-One Online Tools</p></div>
        <button type="button" className={styles.close} aria-label="Close navigation" onClick={onDismiss}><X aria-hidden="true"/></button>
      </div>
      <div ref={body} className={styles.body}>
        {showTools?<div>
          <div className={styles.heading}>
            <button ref={back} type="button" aria-label="Back to mobile navigation" onClick={()=>setShowTools(false)}><ArrowLeft aria-hidden="true"/></button>
            <h2 id="mobile-navigation-heading">All Tools</h2>
          </div>
          <label className={styles.search}>
            <Search aria-hidden="true"/>
            <input type="search" aria-label="Search tools" placeholder="Search tools..." value={search} onChange={event=>setSearch(event.target.value)}/>
          </label>
          <div className={styles.filters} role="group" aria-label="Tool categories">
            <button type="button" aria-pressed={filter==='All'} onClick={()=>chooseCategory('All')}>All</button>
            {groups.map(({label,icon:Icon})=><button key={label} type="button" aria-pressed={filter===label} onClick={()=>chooseCategory(label)}><Icon aria-hidden="true"/>{label}</button>)}
          </div>
          <p className={styles.srOnly} role="status">{matching.length} {matching.length===1?'tool':'tools'} found</p>
          {!matching.length&&<div className={styles.empty}><h3>No matching tools</h3><p>Try another name or clear the filters.</p><button type="button" onClick={()=>{setSearch('');chooseCategory('All')}}>Clear search and filters</button></div>}
          {groups.map(({label,title,icon:Icon})=>{
            const items=matching.filter(item=>item.category===label);
            if(!items.length)return null;
            const preview=filter==='All'&&!terms.length;
            const previewSize=label==='Image'?4:6;
            return <section key={label} className={styles.category} aria-label={title}>
              <div className={styles.categoryHeader}>
                <h3><Icon aria-hidden="true"/>{title}</h3>
                {preview&&items.length>previewSize&&<button type="button" aria-label={'View all '+title} onClick={()=>{chooseCategory(label);back.current?.focus({preventScroll:true})}}>View all <ArrowRight aria-hidden="true"/></button>}
              </div>
              <div className={styles.cards}>
                {(preview?items.slice(0,previewSize):items).map(({tool})=>{
                  const detail=featured[tool.slug];
                  const CardIcon=detail?.icon??(tool.slug==='image-to-text'?ScanText:Icon);
                  return <Link key={tool.path} href={tool.path} prefetch={false} className={styles.card} onClick={onDismiss}>
                    <span className={styles.icon} data-tone={detail?.tone??'rose'}><CardIcon aria-hidden="true"/></span>
                    <strong className={styles.cardText}>{tool.name}</strong>
                  </Link>;
                })}
              </div>
            </section>;
          })}
          {filter==='All'&&!terms.length&&<Link className={styles.directory} href="/tools" prefetch={false} onClick={onDismiss}>
            Browse full directory <ArrowRight aria-hidden="true"/>
          </Link>}
        </div>:<nav className={styles.main} aria-label="Mobile navigation">
          <h2 id="mobile-navigation-heading">Navigation</h2>
          <button ref={allTools} type="button" onClick={()=>{setSearch('');setFilter('All');setShowTools(true)}}><Grid2X2 aria-hidden="true"/>All Tools<ChevronRight aria-hidden="true"/></button>
          {menus.slice(1).map(menu=><details key={menu.label} name="mobile-navigation-category"><summary>{menu.label==='PDF tools'?<FileText aria-hidden="true"/>:<ArrowLeftRight aria-hidden="true"/>}{menu.label}<ChevronRight aria-hidden="true"/></summary>
            {menu.links.map(([label,href])=><Link key={href} href={href} prefetch={false} onClick={onDismiss}>{label}</Link>)}
          </details>)}
          {menus[0].links.filter(([,href])=>['/document-tools','/image-tools'].includes(href)).map(([label,href])=>
            <Link key={href} href={href} prefetch={false} onClick={onDismiss}>{href==='/document-tools'?<Files aria-hidden="true"/>:<ImageIcon aria-hidden="true"/>}{label}<ChevronRight aria-hidden="true"/></Link>)}
          <Link href="/features" prefetch={false} onClick={onDismiss}><Layers aria-hidden="true"/>Features<ChevronRight aria-hidden="true"/></Link>
          <Link href="/pricing" prefetch={false} onClick={onDismiss}><Tag aria-hidden="true"/>Pricing<ChevronRight aria-hidden="true"/></Link>
          <Link href="/extensions" prefetch={false} onClick={onDismiss}><Puzzle aria-hidden="true"/>Extensions<ChevronRight aria-hidden="true"/></Link>
          {guest&&<div className={styles.auth}><Link href="/login" prefetch={false} onClick={onDismiss}>Log in</Link><Link href="/register" prefetch={false} onClick={onDismiss}>Get started</Link></div>}
        </nav>}
      </div>
      <svg className={styles.bottomWave} viewBox="0 0 420 44" preserveAspectRatio="none" aria-hidden="true">
        <path fill="#ffe2e8" d="M0 29C80-33 166 25 224 29C290 34 347-21 420 14V44H0Z"/>
        <path fill="#ffc7d4" d="M0 37C86-15 149 40 220 41C301 42 354-2 420 27V44H0Z"/>
        <path fill="#ff9eb7" fillOpacity=".35" d="M0 44C110 8 165 40 253 43C332 46 382 17 420 31V44Z"/>
      </svg>
    </div>
  </dialog>;
}
