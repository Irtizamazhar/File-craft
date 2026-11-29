const raw = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
export const siteUrl = /^https?:\/\/[^/]+/.test(raw) ? raw.replace(/\/+$/, '') : 'http://localhost:3000';
export const businessName = (process.env.NEXT_PUBLIC_BUSINESS_NAME || '').trim();
export const publicContact = (process.env.NEXT_PUBLIC_CONTACT_EMAIL || '').trim();
const hasPublicContact = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(publicContact);
export const officialContactEmail = hasPublicContact ? publicContact : '';

// These values are optional and must come from the owner's verified public business details.
function readPublicJson(value:string|undefined):unknown {
  if(!value)return undefined;
  try{return JSON.parse(value)}catch{return undefined}
}

const telephone=(process.env.EDITGOO_BUSINESS_TELEPHONE || '').trim();
export const officialBusinessTelephone=/^\+[1-9]\d{6,14}$/.test(telephone) ? telephone : '';

const addressKeys=['streetAddress','addressLocality','addressRegion','postalCode','addressCountry'] as const;
const configuredAddress=readPublicJson(process.env.EDITGOO_BUSINESS_ADDRESS);
const addressFields=addressKeys.flatMap(key=>{
  const value=configuredAddress && typeof configuredAddress==='object' && Object.hasOwn(configuredAddress,key)
    ? (configuredAddress as Record<string,unknown>)[key] : undefined;
  return typeof value==='string' && value.trim() ? [[key,value.trim()]] : [];
});
export const officialBusinessAddress=addressFields.length ? Object.fromEntries(addressFields) : undefined;

const configuredProfiles=readPublicJson(process.env.EDITGOO_OFFICIAL_PROFILE_URLS);
export const officialProfileUrls=Array.isArray(configuredProfiles) ? [...new Set(configuredProfiles.flatMap(value=>{
  if(typeof value!=='string')return [];
  if(!URL.canParse(value.trim()))return [];
  const url=new URL(value.trim());
  if(url.protocol!=='https:' || url.username || url.password)return [];
  if(!/^(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z]{2,}$/i.test(url.hostname))return [];
  if(/(?:^|\.)(?:example\.(?:com|net|org)|localhost|local|test|invalid)$/i.test(url.hostname))return [];
  return [url.href];
}))] : [];

export const operatorConfigured = businessName.length >= 3 && hasPublicContact;
export const sitePublic = operatorConfigured && /^https:\/\//.test(siteUrl) && !/example\.(com|org)|localhost|127\.0\.0\.1/.test(siteUrl) && process.env.NEXT_PUBLIC_INDEXABLE === 'true';
export const adsensePublisher = /^ca-pub-\d{16}$/.test(process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '') ? process.env.NEXT_PUBLIC_ADSENSE_CLIENT! : '';
// Publisher ID alone is not authorization to serve advertising.
export const adsEnabled = sitePublic && !!adsensePublisher && process.env.NEXT_PUBLIC_ADSENSE_APPROVED==='true' && process.env.NEXT_PUBLIC_CMP_READY==='true';
export const googleVerification = /^[a-zA-Z0-9_-]{15,120}$/.test(process.env.GOOGLE_SITE_VERIFICATION || '') ? process.env.GOOGLE_SITE_VERIFICATION : '';
