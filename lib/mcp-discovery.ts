import {editgooUrl} from './seo';
import {siteUrl} from './site';

export const mcpIdentity={name:'com.editgoo/public-tools',title:'Editgoo',version:'1.0.0'};
export const mcpDescription='Read-only discovery for Editgoo tools, input formats, public pricing and support.';
const endpoint=siteUrl+'/api/mcp';
export const serverCard={
  $schema:'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
  ...mcpIdentity,description:mcpDescription,websiteUrl:editgooUrl,
  remotes:[{type:'streamable-http',url:endpoint,supportedProtocolVersions:['2025-11-25','2025-06-18','2025-03-26']}],
};
export const aiCatalog={
  specVersion:'1.0',
  entries:[{identifier:'urn:air:editgoo.com:mcp:public-tools',type:'application/mcp-server-card+json',url:endpoint+'/server-card'}],
};
