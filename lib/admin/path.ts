// Used by the middleware too, so this file must stay free of Node-only imports.
const ACTIONS=['login','dashboard','logout','stats','activity'] as const;
export type AdminAction=typeof ACTIONS[number];

/**
 * The private admin path from the server environment: exactly 32 letters and digits, or null.
 * Without a valid value there is no admin portal at all. Never log it or send it to a public page.
 */
export function adminPath(){
  const value=(process.env.EDITGOO_ADMIN_PATH||'').trim();
  return /^[A-Za-z0-9]{32}$/.test(value)?value:null;
}

/** The internal route for a private admin URL, or null for every other address (which then gets the normal 404 page). */
export function adminRewrite(pathname:string){
  const key=adminPath();
  if(!key||!pathname.startsWith('/'+key+'/'))return null;
  const action=pathname.slice(key.length+2);
  if(!ACTIONS.includes(action as AdminAction))return null;
  return action==='stats'||action==='activity'?'/api/admin/'+action:`/api/admin/portal/${key}/${action}`;
}
