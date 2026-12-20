const {createServer,ServerResponse}=require('node:http');
const next=require('next');

// Next owns its App Router Vary header until the response is sent.
class EditgooResponse extends ServerResponse {
  writeHead(...args){
    if(!this.headersSent&&this.getHeader('X-Editgoo-Negotiated')==='1'){
      this.removeHeader('X-Editgoo-Negotiated');
      const vary=String(this.getHeader('Vary')??'').split(',').map(value=>value.trim()).filter(Boolean);
      if(!vary.some(value=>value==='*'||value.toLowerCase()==='accept'))vary.push('Accept');
      this.setHeader('Vary',vary.join(', '));
      // Hostinger CDN bypasses no-store, including when it ignores Vary for HTML.
      this.setHeader('Cache-Control','private, no-store');
    }
    return super.writeHead(...args);
  }
}

const port=Number(process.env.PORT||3000);
const hostname=process.env.EDITGOO_BIND_HOST||'0.0.0.0';
const app=next({dev:false,hostname,port});
const handle=app.getRequestHandler();
app.prepare().then(()=>{
  createServer({ServerResponse:EditgooResponse},(request,response)=>{
    // Next may strip Flight headers and its transport query before middleware runs.
    const flightRequest=request.headers.rsc||request.headers['next-router-state-tree']||
      request.headers['next-router-prefetch']||request.headers['next-router-segment-prefetch']||
      /[?&]_rsc(?:[=&]|$)/.test(request.url??'');
    if(flightRequest)request.headers['x-editgoo-flight']='1';
    else delete request.headers['x-editgoo-flight'];
    handle(request,response).catch(error=>{
      console.error(error);
      if(response.headersSent)response.destroy();
      else{
        response.statusCode=500;
        response.end('Internal Server Error');
      }
    });
  }).listen(port,hostname,()=>console.log('Editgoo ready on '+hostname+':'+port));
}).catch(error=>{
  console.error(error);
  process.exitCode=1;
});
