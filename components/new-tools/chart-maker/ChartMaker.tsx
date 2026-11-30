'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Chart as ChartInstance,ChartConfiguration,Plugin} from 'chart.js';
import {Download,FileDown,Plus,Trash2,Upload} from 'lucide-react';
import {CHART_KINDS,MAX_ROWS,MAX_SERIES,PALETTE,cellProblems,chartFileName,parseDelimited,parseNumber,perSliceColours,sampleTable,scatterLabelProblems,seriesNumbers,tableFromRows,tableToCsv,type ChartKind,type ChartTable} from '@/lib/new-tools/chart-maker';
import {beginToolAnalytics} from '@/lib/analytics';
import {canvasToBlob,downloadBlob} from '@/components/everyday-tools/client-utils';
import styles from '@/components/everyday-tools/tools.module.css';
import local from './chart.module.css';

type ChartModule=typeof import('chart.js/auto');
type Legend='top'|'bottom'|'left'|'right'|'none';
type Look={kind:ChartKind;title:string;categoryTitle:string;valueTitle:string;legend:Legend;showValues:boolean;beginAtZero:boolean;background:'white'|'transparent'};

let chartLibrary:Promise<ChartModule['default']>|null=null;
function loadChart(){
  chartLibrary??=import('chart.js/auto').then(m=>m.default).catch(error=>{chartLibrary=null;throw error});
  return chartLibrary;
}

const number=new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const alpha=(hex:string,a:string)=>/^#[0-9a-f]{6}$/i.test(hex)?hex+a:hex;

function backgroundPlugin(look:Look,force=false):Plugin{
  return {id:'editgooBackground',beforeDraw(chart){
    if(look.background==='transparent'&&!force)return;
    const {ctx,width,height}=chart;
    ctx.save();ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height);ctx.restore();
  }};
}
function valuesPlugin(look:Look):Plugin{
  return {id:'editgooValues',afterDatasetsDraw(chart){
    if(!look.showValues)return;
    const {ctx}=chart;
    ctx.save();
    ctx.font='600 12px system-ui, sans-serif';ctx.fillStyle='#151d30';ctx.textAlign='center';ctx.textBaseline='bottom';
    chart.data.datasets.forEach((dataset,di)=>{
      const meta=chart.getDatasetMeta(di);
      if(meta.hidden)return;
      meta.data.forEach((element,i)=>{
        const raw=dataset.data[i] as number|{y:number}|null;
        const value=typeof raw==='number'?raw:raw&&typeof raw==='object'?raw.y:null;
        if(value===null||value===undefined||!Number.isFinite(value))return;
        let {x,y}=element.tooltipPosition(false);
        if(look.kind==='horizontalBar'){ctx.textAlign='left';ctx.textBaseline='middle';x=(x??0)+4}
        else if(!perSliceColours(look.kind)){ctx.textAlign='center';ctx.textBaseline='bottom';y=(y??0)-4}
        else{ctx.textAlign='center';ctx.textBaseline='middle'}
        ctx.fillText(number.format(value),x??0,y??0);
      });
    });
    ctx.restore();
  }};
}

function buildConfig(look:Look,table:ChartTable,{animate,force,ratio}:{animate:boolean;force?:boolean;ratio?:number}):ChartConfiguration{
  const values=seriesNumbers(table);
  const {kind}=look;
  const slices=perSliceColours(kind);
  const chartType=kind==='horizontalBar'||kind==='stackedBar'?'bar':kind==='area'?'line':kind;
  const datasets=slices
    ?[{label:table.series[0]?.name??'Series 1',data:values[0]??[],backgroundColor:table.labels.map((_,i)=>PALETTE[i%PALETTE.length]),borderColor:'#ffffff',borderWidth:2}]
    :table.series.map((s,i)=>kind==='scatter'
      ?{label:s.name,data:table.labels.map((label,row)=>({x:parseNumber(label),y:values[i][row]})).filter(p=>p.x!==null&&p.y!==null),backgroundColor:s.color,borderColor:s.color,pointRadius:5}
      :{label:s.name,data:values[i],backgroundColor:kind==='line'?s.color:kind==='area'||kind==='radar'?alpha(s.color,'40'):s.color,borderColor:s.color,
        borderWidth:kind==='line'||kind==='area'||kind==='radar'?2.5:0,fill:kind==='area'?'origin':kind==='radar',tension:0.25,spanGaps:true,pointRadius:kind==='line'||kind==='area'||kind==='radar'?3:undefined,borderRadius:chartType==='bar'?4:undefined});
  const titleFont={size:13,weight:600 as const};
  const categoryAxis={title:{display:!!look.categoryTitle.trim(),text:look.categoryTitle.trim(),font:titleFont},stacked:kind==='stackedBar',grid:{display:kind==='scatter'}};
  const valueAxis={beginAtZero:look.beginAtZero,title:{display:!!look.valueTitle.trim(),text:look.valueTitle.trim(),font:titleFont},stacked:kind==='stackedBar'};
  const scales=slices?undefined:kind==='radar'?{r:{beginAtZero:look.beginAtZero}}
    :kind==='horizontalBar'?{y:categoryAxis,x:valueAxis}
    :kind==='scatter'?{x:{...categoryAxis,type:'linear' as const,beginAtZero:look.beginAtZero},y:valueAxis}
    :{x:categoryAxis,y:valueAxis};
  return {
    type:chartType,
    data:{labels:kind==='scatter'?undefined:table.labels,datasets},
    options:{
      responsive:!ratio,maintainAspectRatio:false,animation:animate?{duration:500}:false,devicePixelRatio:ratio,
      indexAxis:kind==='horizontalBar'?'y':'x',
      layout:{padding:{top:look.showValues?18:8,right:look.showValues&&kind==='horizontalBar'?36:8,left:8,bottom:8}},
      plugins:{
        title:{display:!!look.title.trim(),text:look.title.trim(),font:{size:18,weight:700},color:'#151d30',padding:{bottom:12}},
        legend:{display:look.legend!=='none',position:look.legend==='none'?'top':look.legend},
        tooltip:{enabled:true}
      },
      scales
    },
    plugins:[backgroundPlugin(look,force),valuesPlugin(look)]
  } as unknown as ChartConfiguration;
}

export default function ChartMaker(){
  const [look,setLook]=useState<Look>({kind:'bar',title:'Sales by month',categoryTitle:'',valueTitle:'',legend:'top',showValues:false,beginAtZero:true,background:'white'});
  const [table,setTable]=useState<ChartTable>(sampleTable);
  const [paste,setPaste]=useState('');
  const [pasteMessage,setPasteMessage]=useState<{kind:'error'|'success';text:string}|null>(null);
  const [loadError,setLoadError]=useState('');
  const [exporting,setExporting]=useState(false);
  const [status,setStatus]=useState('');
  const canvas=useRef<HTMLCanvasElement>(null);
  const chart=useRef<ChartInstance|null>(null);
  const first=useRef(true);
  const problems=useMemo(()=>cellProblems(table),[table]);
  const scatterProblems=useMemo(()=>look.kind==='scatter'?scatterLabelProblems(table):[],[table,look.kind]);
  const hasData=useMemo(()=>seriesNumbers(table).some((v,i)=>(perSliceColours(look.kind)?i===0:true)&&v.some(n=>n!==null)),[table,look.kind]);
  const setL=<K extends keyof Look>(key:K,value:Look[K])=>{setLook(l=>({...l,[key]:value}));setStatus('')};

  useEffect(()=>{
    if(!hasData)return;
    let live=true;
    const frame=requestAnimationFrame(()=>{
      loadChart().then(Chart=>{
        if(!live||!canvas.current)return;
        chart.current?.destroy();
        chart.current=new Chart(canvas.current,buildConfig(look,table,{animate:first.current}));
        first.current=false;
        setLoadError('');
      }).catch(()=>{if(live)setLoadError('The chart engine could not be loaded. Check your connection and reload the page.')});
    });
    return ()=>{live=false;cancelAnimationFrame(frame)};
  },[look,table,hasData]);
  useEffect(()=>()=>{chart.current?.destroy();chart.current=null},[]);
  useEffect(()=>{if(!hasData){chart.current?.destroy();chart.current=null}},[hasData]);

  function updateCell(row:number,series:number,value:string){
    setTable(t=>({...t,series:t.series.map((s,i)=>i===series?{...s,values:s.values.map((v,r)=>r===row?value:v)}:s)}));setStatus('');
  }
  function updateLabel(row:number,value:string){setTable(t=>({...t,labels:t.labels.map((l,r)=>r===row?value:l)}));setStatus('')}
  function addRow(){setTable(t=>t.labels.length>=MAX_ROWS?t:{labels:[...t.labels,`Item ${t.labels.length+1}`],series:t.series.map(s=>({...s,values:[...s.values,'']}))})}
  function removeRow(row:number){setTable(t=>t.labels.length<=1?t:{labels:t.labels.filter((_,r)=>r!==row),series:t.series.map(s=>({...s,values:s.values.filter((_,r)=>r!==row)}))})}
  function addSeries(){setTable(t=>t.series.length>=MAX_SERIES?t:{...t,series:[...t.series,{name:`Series ${t.series.length+1}`,color:PALETTE[t.series.length%PALETTE.length],values:t.labels.map(()=>'')}]})}
  function removeSeries(index:number){setTable(t=>t.series.length<=1?t:{...t,series:t.series.filter((_,i)=>i!==index)})}
  function updateSeries(index:number,patch:Partial<{name:string;color:string}>){setTable(t=>({...t,series:t.series.map((s,i)=>i===index?{...s,...patch}:s)}))}

  function importPaste(){
    try{
      const {table:next,notes}=tableFromRows(parseDelimited(paste));
      setTable(next);
      const bad=cellProblems(next).length;
      setPasteMessage({kind:'success',text:`Imported ${next.labels.length} rows and ${next.series.length} series.`+(notes.length?' '+notes.join(' '):'')+(bad?` ${bad} cell${bad===1?' is':'s are'} not a number and will be left out of the chart.`:'')});
    }catch(error){setPasteMessage({kind:'error',text:(error as Error).message})}
  }

  async function exportImage(type:'image/png'|'image/jpeg'){
    if(!hasData||exporting)return;
    const measure=beginToolAnalytics('chart-maker');
    setExporting(true);setStatus('');
    const holder=document.createElement('div');
    try{
      const Chart=await loadChart();
      const box=canvas.current?.parentElement?.getBoundingClientRect();
      const width=1200,height=Math.round(Math.max(500,Math.min(1200,width*((box?.height||440)/(box?.width||760)))));
      Object.assign(holder.style,{position:'fixed',left:'-10000px',top:'0',width:width+'px',height:height+'px'});
      const target=document.createElement('canvas');
      target.style.width=width+'px';target.style.height=height+'px';target.width=width;target.height=height;
      holder.append(target);document.body.append(holder);
      const exported=new Chart(target,buildConfig(look,table,{animate:false,force:type==='image/jpeg',ratio:2}));
      exported.resize(width,height);exported.update('none');
      const blob=await canvasToBlob(target,type,0.92);
      exported.destroy();
      downloadBlob(blob,chartFileName(look.title)+(type==='image/png'?'.png':'.jpg'));
      setStatus(`${type==='image/png'?'PNG':'JPG'} downloaded (${width*2} × ${height*2} pixels).`);
      measure('completed');
    }catch(error){measure('failed');setStatus('');setLoadError('The image could not be created: '+((error as Error).message||'unknown error'))}
    finally{holder.remove();setExporting(false)}
  }

  const slices=perSliceColours(look.kind);
  return <div className={styles.stack}>
    <div className={styles.splitWide}>
      <div className={styles.panel+' '+styles.stack}>
        <div className={styles.row} style={{justifyContent:'space-between'}}>
          <h2 className={styles.heading}>Chart preview</h2>
          <span className={styles.small}>{CHART_KINDS.find(k=>k.id===look.kind)?.label}</span>
        </div>
        <div className={local.canvasBox}>
          {hasData?<canvas ref={canvas} role="img" aria-label={`${CHART_KINDS.find(k=>k.id===look.kind)?.label} chart${look.title?': '+look.title:''}`} data-testid="chart-canvas"/>
            :<p className={styles.muted} style={{padding:16}}>Enter at least one number in the table to draw the chart.</p>}
        </div>
        {loadError&&<p className={styles.error} role="alert">{loadError}</p>}
        {slices&&table.series.length>1&&<p className={styles.notice}>{CHART_KINDS.find(k=>k.id===look.kind)?.label} charts show one series. Only “{table.series[0].name}” is drawn; each row gets its own colour.</p>}
        {scatterProblems.length>0&&<p className={styles.error}>Scatter charts need numbers in the label column for the x axis. Rows with a text label are left out: {scatterProblems.slice(0,5).map(p=>`row ${p.row+1} (“${p.label}”)`).join(', ')}{scatterProblems.length>5?'…':''}.</p>}
        {problems.length>0&&<p className={styles.error} role="alert">{problems.length} cell{problems.length===1?' is':'s are'} not a number and {problems.length===1?'is':'are'} left out: {problems.slice(0,4).map(p=>`row ${p.row+1}, ${table.series[p.series]?.name} (“${p.value}”)`).join('; ')}{problems.length>4?'…':''}</p>}
        <div className={styles.row}>
          <button type="button" className={'btn btn-primary '+styles.button} disabled={!hasData||exporting} onClick={()=>void exportImage('image/png')}><Download size={17} aria-hidden="true"/>{exporting?'Creating image…':'Download PNG'}</button>
          <button type="button" className={'btn btn-outline '+styles.button} disabled={!hasData||exporting} onClick={()=>void exportImage('image/jpeg')}><Download size={17} aria-hidden="true"/>Download JPG</button>
          <button type="button" className={'btn btn-outline '+styles.button} onClick={()=>downloadBlob(new Blob([tableToCsv(table)],{type:'text/csv'}),chartFileName(look.title)+'-data.csv')}><FileDown size={17} aria-hidden="true"/>Data as CSV</button>
        </div>
        {status&&<p className={styles.success} role="status">{status}</p>}
      </div>

      <div className={styles.panel+' '+styles.stack}>
        <h2 className={styles.heading}>Chart type and labels</h2>
        <div className={local.types} role="group" aria-label="Chart type">
          {CHART_KINDS.map(k=><button type="button" key={k.id} className={styles.choice} aria-pressed={look.kind===k.id} onClick={()=>setL('kind',k.id)}>{k.label}</button>)}
        </div>
        <label className={styles.field}><span>Chart title</span><input className={styles.input} value={look.title} maxLength={120} onChange={e=>setL('title',e.target.value)}/></label>
        {!slices&&look.kind!=='radar'&&<div className={styles.fields}>
          <label className={styles.field}><span>{look.kind==='horizontalBar'?'Category axis (Y) title':'Category axis (X) title'}</span><input className={styles.input} value={look.categoryTitle} maxLength={80} placeholder="Optional" onChange={e=>setL('categoryTitle',e.target.value)}/></label>
          <label className={styles.field}><span>{look.kind==='horizontalBar'?'Value axis (X) title':'Value axis (Y) title'}</span><input className={styles.input} value={look.valueTitle} maxLength={80} placeholder="Optional" onChange={e=>setL('valueTitle',e.target.value)}/></label>
        </div>}
        <div className={styles.fields}>
          <label className={styles.field}><span>Legend</span><select className={styles.select} value={look.legend} onChange={e=>setL('legend',e.target.value as Legend)}><option value="top">Top</option><option value="bottom">Bottom</option><option value="left">Left</option><option value="right">Right</option><option value="none">Hidden</option></select></label>
          <label className={styles.field}><span>Image background</span><select className={styles.select} value={look.background} onChange={e=>setL('background',e.target.value as Look['background'])}><option value="white">White</option><option value="transparent">Transparent (PNG)</option></select></label>
        </div>
        <label className={styles.check}><input type="checkbox" checked={look.showValues} onChange={e=>setL('showValues',e.target.checked)}/>Show values on the chart</label>
        {!slices&&<label className={styles.check}><input type="checkbox" checked={look.beginAtZero} onChange={e=>setL('beginAtZero',e.target.checked)}/>Start the value axis at zero</label>}
        {look.background==='transparent'&&<p className={styles.small}>JPG images cannot be transparent, so JPG downloads always get a white background.</p>}
      </div>
    </div>

    <div className={styles.panel+' '+styles.stack}>
      <div className={styles.row} style={{justifyContent:'space-between'}}>
        <h2 className={styles.heading}>Data</h2>
        <span className={styles.small}>{table.labels.length} rows · {table.series.length} series (up to {MAX_ROWS} and {MAX_SERIES})</span>
      </div>
      <div className={local.tableWrap}>
        <table className={local.table}>
          <thead><tr>
            <th scope="col">{look.kind==='scatter'?'X value':'Label'}</th>
            {table.series.map((s,i)=><th scope="col" key={i}><div className={local.seriesHead}>
              <input type="color" value={s.color} aria-label={`Colour of ${s.name}`} disabled={slices} onChange={e=>updateSeries(i,{color:e.target.value})}/>
              <input className={local.cell} value={s.name} maxLength={60} aria-label={`Name of series ${i+1}`} onChange={e=>updateSeries(i,{name:e.target.value})}/>
              <button type="button" className={local.iconButton} disabled={table.series.length<=1} onClick={()=>removeSeries(i)} aria-label={`Remove series ${s.name}`}><Trash2 size={15} aria-hidden="true"/></button>
            </div></th>)}
            <th scope="col"><button type="button" className={local.iconButton} disabled={table.series.length>=MAX_SERIES} onClick={addSeries} aria-label="Add a series"><Plus size={16} aria-hidden="true"/></button></th>
          </tr></thead>
          <tbody>{table.labels.map((label,row)=><tr key={row}>
            <td><input className={local.cell} value={label} maxLength={60} aria-label={`Label of row ${row+1}`} aria-invalid={look.kind==='scatter'&&parseNumber(label)===null} inputMode={look.kind==='scatter'?'decimal':undefined} onChange={e=>updateLabel(row,e.target.value)}/></td>
            {table.series.map((s,i)=><td key={i}><input className={local.cell} value={s.values[row]??''} inputMode="decimal" aria-label={`${s.name}, row ${row+1}`} aria-invalid={(s.values[row]??'').trim()!==''&&parseNumber(s.values[row])===null} onChange={e=>updateCell(row,i,e.target.value)}/></td>)}
            <td><button type="button" className={local.iconButton} disabled={table.labels.length<=1} onClick={()=>removeRow(row)} aria-label={`Remove row ${row+1}`}><Trash2 size={15} aria-hidden="true"/></button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className={styles.row}>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={table.labels.length>=MAX_ROWS} onClick={addRow}><Plus size={15} aria-hidden="true"/>Add row</button>
        <button type="button" className={'btn btn-outline '+styles.buttonSmall} disabled={table.series.length>=MAX_SERIES} onClick={addSeries}><Plus size={15} aria-hidden="true"/>Add series</button>
        <button type="button" className={styles.linkButton} onClick={()=>{setTable(sampleTable());setPasteMessage(null)}}>Reset to sample data</button>
      </div>
      <details>
        <summary className={styles.label} style={{cursor:'pointer'}}>Paste data from a spreadsheet or CSV</summary>
        <div className={styles.stack} style={{marginTop:10}}>
          <p className={styles.small}>Copy cells from Excel or Google Sheets (or paste CSV). The first row holds the series names and the first column the labels. This replaces the table above.</p>
          <label className={styles.field}><span>Data to import</span><textarea className={styles.textarea} value={paste} rows={6} spellCheck={false} placeholder={'Month,Online,In store\nJan,120,90\nFeb,135,88'} onChange={e=>{setPaste(e.target.value);setPasteMessage(null)}}/></label>
          <div><button type="button" className={'btn btn-outline '+styles.button} disabled={!paste.trim()} onClick={importPaste}><Upload size={17} aria-hidden="true"/>Import data</button></div>
          {pasteMessage&&<p className={pasteMessage.kind==='error'?styles.error:styles.success} role={pasteMessage.kind==='error'?'alert':'status'}>{pasteMessage.text}</p>}
        </div>
      </details>
    </div>
  </div>;
}
