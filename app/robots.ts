import type {MetadataRoute} from 'next';
import {sitePublic,siteUrl} from '@/lib/site';

// Draft for owner approval: Content-Signal: search=yes, ai-input=yes, ai-train=no
// Keep this out of the emitted robots.txt until the owner approves it.
export default function robots():MetadataRoute.Robots {
  if(!sitePublic)return {rules:{userAgent:'*',disallow:'/'} };
  return {rules:{userAgent:'*',allow:'/',disallow:['/dashboard/','/admin/','/api/','/login','/register']},sitemap:`${siteUrl}/sitemap.xml`};
}
