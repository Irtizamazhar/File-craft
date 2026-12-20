// Creates the owner's private admin values on their own computer. Nothing is sent anywhere or saved to a file:
// keep the output in a password manager and never commit it or paste it into a public place.
//   node scripts/admin-setup.mjs path       a new EDITGOO_ADMIN_PATH
//   node scripts/admin-setup.mjs totp       a new EDITGOO_ADMIN_TOTP_SECRET and its authenticator link
//   node scripts/admin-setup.mjs password   SQL that sets a password for an administrator who has none (Google sign-in)
import {randomBytes,randomInt,scryptSync} from 'node:crypto';
import {createInterface} from 'node:readline/promises';

const pick=(alphabet,length)=>Array.from({length},()=>alphabet[randomInt(alphabet.length)]).join('');
const command=process.argv[2];

if(command==='path')console.log('EDITGOO_ADMIN_PATH='+pick('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',32));
else if(command==='totp'){
  const secret=pick('ABCDEFGHIJKLMNOPQRSTUVWXYZ234567',32);
  console.log('EDITGOO_ADMIN_TOTP_SECRET='+secret+'\n\nAdd this key to an authenticator app first (or open the link on the phone):');
  console.log(secret+'\notpauth://totp/Editgoo%20admin?secret='+secret+'&issuer=Editgoo&algorithm=SHA1&digits=6&period=30');
}else if(command==='password'){
  const ask=createInterface({input:process.stdin,output:process.stdout});
  const email=(await ask.question('Administrator email: ')).trim().toLowerCase(),password=await ask.question('New password (12 to 128 characters, shown while you type): ');
  ask.close();
  if(!/^[^\s'"\\;@]+@[^\s'"\\;@]+$/.test(email)||password.length<12||password.length>128){console.error('Use a valid email and a password of 12 to 128 characters.');process.exit(1)}
  const salt=randomBytes(16).toString('hex');
  console.log(`\nRun this in phpMyAdmin. It changes only this administrator's password:\n\nUPDATE users SET password_hash='${scryptSync(password,salt,64).toString('hex')}', password_salt='${salt}' WHERE email='${email}' AND role='admin';`);
}else{console.error('Usage: node scripts/admin-setup.mjs path|totp|password');process.exit(1)}
