import type {ToolContent} from './types';

const content:ToolContent={
  title:'DNS Checker - Look Up A, AAAA, CNAME, MX, TXT and NS Records',
  metaDescription:'Look up the A, AAAA, CNAME, MX, TXT and NS records of any domain via Google and Cloudflare DNS-over-HTTPS, and see whether both public resolvers agree.',
  h1:'DNS Checker',
  applicationCategory:'UtilitiesApplication',
  features:['A, AAAA, CNAME, MX, TXT and NS record lookup','Queries Google Public DNS and Cloudflare 1.1.1.1 side by side','Shows when the two resolvers disagree','TTL in readable units and MX priorities sorted','Clear messages for missing domains and DNS errors'],
  intro:[
    'Check where a domain points, which servers handle its email and which name servers control it. Enter a domain and the checker asks two of the largest public DNS resolvers, Google Public DNS and Cloudflare 1.1.1.1, for each record type.',
    'If the two resolvers return different answers, a recent DNS change may still be spreading. The lookups are sent straight from your browser over encrypted DNS-over-HTTPS.'
  ],
  howToHeading:'How to check DNS records',
  steps:[
    'Enter a domain name such as example.com. You can also paste a full link or an email address.',
    'Choose the record types to look up; all six are selected by default.',
    'Select Look up and read the records for each type, with their TTL.',
    'If a badge says the resolvers differ, wait for the TTL to pass and check again.'
  ],
  sections:[
    {heading:'DNS record types',list:[
      'A: the IPv4 address of the website.',
      'AAAA: the IPv6 address of the website.',
      'CNAME: an alias that points the name to another domain.',
      'MX: the mail servers that receive email for the domain, lowest priority number first.',
      'TXT: text records for SPF, DKIM, DMARC and domain verification.',
      'NS: the name servers that hold the domain’s DNS records.'
    ]},
    {heading:'DNS propagation and TTL',paragraphs:[
      'Resolvers keep answers in their cache for the record’s TTL (time to live). After you change a record, some resolvers may keep the old answer until the TTL runs out, which is why changes can take minutes to hours to appear everywhere.'
    ]}
  ],
  faqs:[
    ['Why do Google and Cloudflare show different results?','Each resolver caches answers separately. After a DNS change, one may still hold the old record until its TTL expires. Some domains also return different answers by location.'],
    ['What does NXDOMAIN mean?','The domain does not exist in DNS. Check the spelling, or the domain may have expired or not be registered.'],
    ['Why are there no records for a type?','The domain simply has none of that type. For example, many domains have no AAAA (IPv6) record, and a name with a CNAME usually has no other records.'],
    ['Is the lookup private?','Your browser sends the domain name directly to Google and Cloudflare over HTTPS. Editgoo does not see or store it.'],
    ['Can I look up subdomains?','Yes. Enter the full name, such as mail.example.com or www.example.com.']
  ],
  related:['website-outage-checker','what-is-my-ip','sitemap-generator'],
  aside:[
    'Six record types in one lookup.',
    'Google and Cloudflare compared.',
    'Site not loading? Try the [Website Outage Checker](/website-outage-checker).'
  ]
};
export default content;
