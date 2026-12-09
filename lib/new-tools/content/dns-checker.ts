import type {ToolContent} from './types';

const content:ToolContent={
  title:"DNS Checker - Online DNS Lookup & Record Check",
  metaDescription:"Look up A, AAAA, CNAME, MX, TXT and NS records for a domain. Compare results from Google Public DNS and Cloudflare to troubleshoot DNS differences.",
  h1:"Online DNS Checker & Lookup Tool",
  applicationCategory:'UtilitiesApplication',
  features:['A, AAAA, CNAME, MX, TXT and NS record lookup','Queries Google Public DNS and Cloudflare 1.1.1.1 side by side','Shows when the two resolvers disagree','TTL in readable units and MX priorities sorted','Clear messages for missing domains and DNS errors'],
  intro:[
    'Use the online DNS checker to look up where a domain points, which servers receive its email and which name servers it uses. Enter a domain and the checker asks two of the largest public DNS resolvers, Google Public DNS and Cloudflare 1.1.1.1, for each record type.',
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
    {heading:"Example: check an email domain after a change",paragraphs:["Look up MX for the domain where you receive mail. Compare the mail-server names and priorities from both resolvers with the values from your provider. An MX record confirms DNS published an address for routing mail; it does not confirm that a mailbox accepts messages."]},
    {heading:"Troubleshoot a site that still does not load",paragraphs:["Use the [Website Down Checker](/website-outage-checker) to test HTTP reachability separately. If several sites fail on your connection, try the [Internet Speed Test](/internet-speed-test)."]},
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
    ["Can this confirm DNS propagation worldwide?","No. It compares two public resolvers. Agreement is useful, but it does not establish what every network or resolver currently sees."],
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
