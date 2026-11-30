'use client';
import dynamic from 'next/dynamic';
import styles from '@/components/everyday-tools/tools.module.css';

// React Flow and its stylesheet load only on this page, after the page itself has rendered.
const FlowchartEditor=dynamic(()=>import('./FlowchartEditor'),{
  ssr:false,
  loading:()=><div className={styles.panel}><p className={styles.muted} role="status">Loading the flowchart editor…</p></div>
});

export default function FlowchartMaker(){
  return <FlowchartEditor/>;
}
