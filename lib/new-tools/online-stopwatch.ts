/** Pure helpers for the Online Stopwatch: formatting, lap maths and CSV export. */

/** "00:01:02.345" (hours always shown, milliseconds always three digits). */
export function formatElapsed(ms:number){
  const total=Math.max(0,Math.floor(ms));
  const h=Math.floor(total/3600000),m=Math.floor(total/60000)%60,s=Math.floor(total/1000)%60,milli=total%1000;
  const pad=(n:number,width=2)=>String(n).padStart(width,'0');
  return `${pad(h)}:${pad(m)}:${pad(s)}.${pad(milli,3)}`;
}

export type Lap={number:number;lap:number;total:number};

/** Turns split times (total elapsed at each lap press, ascending) into laps. */
export function lapsFromSplits(splits:readonly number[]):Lap[]{
  return splits.map((total,i)=>({number:i+1,lap:total-(i?splits[i-1]:0),total}));
}

/** Indices of the fastest and slowest laps, or null when there are fewer than two laps or all laps are equal. */
export function lapExtremes(laps:readonly Lap[]){
  if(laps.length<2)return null;
  let fastest=0,slowest=0;
  laps.forEach((lap,i)=>{
    if(lap.lap<laps[fastest].lap)fastest=i;
    if(lap.lap>laps[slowest].lap)slowest=i;
  });
  if(laps[fastest].lap===laps[slowest].lap)return null;
  return {fastest,slowest};
}

export function lapsToCsv(laps:readonly Lap[]){
  const rows=[['Lap','Lap time','Total time','Lap time (ms)','Total time (ms)']];
  for(const lap of laps)rows.push([String(lap.number),formatElapsed(lap.lap),formatElapsed(lap.total),String(Math.round(lap.lap)),String(Math.round(lap.total))]);
  return rows.map(row=>row.join(',')).join('\r\n')+'\r\n';
}

export function lapsToText(laps:readonly Lap[]){
  return ['Lap\tLap time\tTotal time',...laps.map(l=>`${l.number}\t${formatElapsed(l.lap)}\t${formatElapsed(l.total)}`)].join('\n');
}
