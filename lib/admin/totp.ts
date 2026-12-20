import {createHmac,timingSafeEqual} from 'node:crypto';

// Optional second step (RFC 6238: SHA-1, 6 digits, 30 seconds), on only when EDITGOO_ADMIN_TOTP_SECRET is set on the server.
// Removing the variable turns it off again, so the owner can always recover access from the hosting panel.
const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const totpRequired=()=>!!(process.env.EDITGOO_ADMIN_TOTP_SECRET||'').trim();

/** The secret's bytes, or null when the variable is not at least 128 bits of valid base32. */
export function totpSecret(){
  const text=(process.env.EDITGOO_ADMIN_TOTP_SECRET||'').toUpperCase().replace(/[\s=-]/g,'');
  if(text.length<26||/[^A-Z2-7]/.test(text))return null;
  const bits=[...text].map(c=>ALPHABET.indexOf(c).toString(2).padStart(5,'0')).join('');
  return Buffer.from(bits.match(/.{8}/g)!.map(byte=>parseInt(byte,2)));
}

export function totpCode(secret:Buffer,step:number){
  const counter=Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest=createHmac('sha1',secret).update(counter).digest(),offset=digest[19]&15;
  return String((digest.readUInt32BE(offset)&0x7fffffff)%1_000_000).padStart(6,'0');
}

const lastStep=new Map<string,number>();
/** Accepts the current code and one step either side for clock drift. Each code works once per server process. */
export function totpAccept(userId:string,code:string,now=Date.now()){
  const secret=totpSecret(),given=code.replace(/\s/g,'');
  if(!secret||!/^\d{6}$/.test(given))return false;
  const current=Math.floor(now/30_000);
  for(const step of [current-1,current,current+1]){
    if(!timingSafeEqual(Buffer.from(totpCode(secret,step)),Buffer.from(given)))continue;
    if(step<=(lastStep.get(userId)??-1))return false;
    lastStep.set(userId,step);
    return true;
  }
  return false;
}
