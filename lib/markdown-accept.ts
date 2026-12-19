export function prefersMarkdown(accept:string|null){
  if(!accept||accept.length>8192)return false;
  const ranges=accept.split(',').map(entry=>{
    const [type,...parameters]=entry.trim().toLowerCase().split(';');
    const quality=parameters.map(parameter=>parameter.trim()).find(parameter=>/^q\s*=/.test(parameter));
    const value=quality?.split('=')[1]?.trim();
    return {type:type.trim(),q:value===undefined?1:/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(value)?Number(value):0};
  });
  const markdown=ranges.find(range=>range.type==='text/markdown')?.q??0;
  const html=['text/html','text/*','*/*'].map(type=>ranges.find(range=>range.type===type)?.q).find(q=>q!==undefined)??0;
  return markdown>0&&markdown>=html;
}
