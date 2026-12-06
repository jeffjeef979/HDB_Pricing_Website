// Pre-written explanations shown by the "?" buttons. No AI involved:
// edit this file to change what the helper says.
// Policies change, so policy topics point readers to hdb.gov.sg.

export type Topic = {
  id: string;
  title: string;
  group: 'Prices' | 'Lease' | 'The flat' | 'Buying' | 'This site';
  short: string; // one line, used in lists
  body: string[]; // paragraphs
  learnMore?: {label: string; href: string};
};

export const MASCOT_NAME = 'Blocky';

export const TOPICS: Topic[] = [
  {
    id: 'resale-price',
    title: 'Resale price',
    group: 'Prices',
    short: 'What a buyer paid the seller for a flat.',
    body: [
      'The resale price is the price agreed between buyer and seller when an HDB flat changes hands on the open market. It is not set by HDB.',
      'This site uses the prices HDB publishes on data.gov.sg for every resale registered since January 2017.',
    ],
  },
  {
    id: 'psm',
    title: 'Price per square metre ($ per m²)',
    group: 'Prices',
    short: 'Price divided by floor area, so different sizes compare fairly.',
    body: [
      'A 5-room flat almost always costs more than a 3-room flat, simply because it is bigger. Dividing the price by the floor area gives the price per square metre, which lets you compare flats of different sizes and towns on equal terms.',
      'To turn $ per m² into $ per square foot, divide by 10.764.',
    ],
  },
  {
    id: 'median',
    title: 'Median',
    group: 'Prices',
    short: 'The middle value: half the sales were above it, half below.',
    body: [
      'We show medians rather than averages. A handful of million-dollar sales can drag an average up, but the median stays put, so it better reflects a typical flat.',
    ],
  },
  {
    id: 'registration-month',
    title: 'Registration month',
    group: 'Prices',
    short: 'The month the resale was registered with HDB.',
    body: [
      'Each sale in the dataset is dated by the month the resale application was registered with HDB, not the day keys were handed over. Prices are usually agreed a few weeks before that.',
    ],
  },
  {
    id: 'lease',
    title: '99-year lease',
    group: 'Lease',
    short: 'HDB flats are leasehold: the lease runs for 99 years from the start date.',
    body: [
      'When you buy an HDB flat you buy the remaining years of a 99-year lease. The clock starts at the lease commencement date, usually around when the block was completed, and does not reset when the flat is sold.',
      'At the end of the lease the flat returns to HDB.',
    ],
    learnMore: {label: 'HDB: lease and ownership', href: 'https://www.hdb.gov.sg/'},
  },
  {
    id: 'remaining-lease',
    title: 'Remaining lease',
    group: 'Lease',
    short: 'How many years are left on the 99-year lease.',
    body: [
      'Remaining lease is 99 years minus the years that have passed since the lease started. A flat built in 1985 has about 60 years left in 2026.',
      'The Lease & Value page shows how price per m² changes as the remaining lease gets shorter.',
    ],
  },
  {
    id: 'lease-decay',
    title: 'Lease decay',
    group: 'Lease',
    short: 'Flats with fewer years left tend to sell for less per square metre.',
    body: [
      'Because the flat goes back to HDB when the lease ends, a flat with 50 years left is worth less to most buyers than an identical one with 90 years left. That gradual drop in value is called lease decay.',
      'Older flats also tend to be bigger and closer to town, which can offset the effect, so always compare like with like.',
    ],
  },
  {
    id: 'cpf-lease',
    title: 'CPF and the remaining lease',
    group: 'Lease',
    short: 'How much CPF you can use depends on whether the lease lasts until you are 95.',
    body: [
      'If the remaining lease covers the youngest buyer until age 95, you can usually use CPF savings up to the full price or valuation. If it does not, the amount you can use is pro-rated.',
      'The exact rules change from time to time, so check with HDB and CPF before you buy.',
    ],
    learnMore: {label: 'CPF Board: using CPF for housing', href: 'https://www.cpf.gov.sg/'},
  },
  {
    id: 'storey-range',
    title: 'Storey range',
    group: 'The flat',
    short: 'Sales are grouped in 3-storey bands, like "07 to 09".',
    body: [
      'To protect privacy, HDB publishes the floor as a band of three storeys rather than the exact floor.',
      'Higher floors usually command a premium for views, breeze and less noise. The Block search tab under Prices shows that premium for each block.',
    ],
  },
  {
    id: 'flat-type',
    title: 'Flat type',
    group: 'The flat',
    short: 'Size class: 1-room to 5-room, Executive and Multi-Generation.',
    body: [
      'Flat type describes the size and number of rooms. A 4-room flat has three bedrooms plus a living room. Executive flats are larger, often with an extra study or a balcony. Multi-Generation flats are built for families living with their parents.',
    ],
  },
  {
    id: 'flat-model',
    title: 'Flat model',
    group: 'The flat',
    short: 'The design generation of the flat, like New Generation, Model A or DBSS.',
    body: [
      'HDB has built flats to many designs over the decades. The flat model tells you which design a flat follows, which affects layout, size and finishes. The Flat Guide page has a card for each one.',
    ],
  },
  {
    id: 'dbss',
    title: 'DBSS',
    group: 'The flat',
    short: 'Design, Build and Sell Scheme: HDB flats built and sold by private developers.',
    body: [
      'Under the Design, Build and Sell Scheme (2005 to 2011), private developers designed, built and sold public flats, often with condo-like finishes. They are still HDB flats with a 99-year lease, and tend to fetch higher prices.',
    ],
  },
  {
    id: 'maisonette',
    title: 'Maisonette',
    group: 'The flat',
    short: 'A two-storey flat with an internal staircase.',
    body: [
      'Maisonettes spread across two floors joined by an internal staircase. They were built mostly in the 1980s and 1990s as Executive flats, and none have been built since, which makes them sought after.',
    ],
  },
  {
    id: 'mop',
    title: 'Minimum Occupation Period (MOP)',
    group: 'Buying',
    short: 'How long owners must live in a flat before they can sell it.',
    body: [
      'Owners must usually live in their flat for a minimum period, commonly five years, before they can sell it on the resale market. Newer schemes can have longer periods.',
    ],
    learnMore: {label: 'HDB: Minimum Occupation Period', href: 'https://www.hdb.gov.sg/'},
  },
  {
    id: 'valuation',
    title: 'Valuation and COV',
    group: 'Buying',
    short: 'HDB valuation sets how much loan and CPF you can use; anything above it is cash.',
    body: [
      'Before a resale completes, HDB values the flat. Loans and CPF are based on the lower of the price and the valuation. If you pay more than the valuation, the difference, called cash over valuation or COV, must be paid in cash.',
    ],
  },
  {
    id: 'eip',
    title: 'Ethnic Integration Policy (EIP)',
    group: 'Buying',
    short: 'Quotas that keep a mix of ethnic groups in each block and neighbourhood.',
    body: [
      'Each block and neighbourhood has quotas for each ethnic group, and for Singapore Permanent Residents. When a quota is reached, a seller may only be able to sell to certain buyers, which can affect price and time to sell.',
    ],
    learnMore: {label: 'HDB: check EIP and SPR quotas', href: 'https://www.hdb.gov.sg/'},
  },
  {
    id: 'grants',
    title: 'Housing grants',
    group: 'Buying',
    short: 'CPF housing grants can lower what eligible buyers pay.',
    body: [
      'Eligible buyers of resale flats may get CPF housing grants, for example for first-timers, families or living near parents. Amounts and conditions change, so check the latest on the HDB website.',
    ],
    learnMore: {label: 'HDB: housing grants', href: 'https://www.hdb.gov.sg/'},
  },
  {
    id: 'estimator',
    title: 'How the fair price estimate works',
    group: 'This site',
    short: 'A simple statistical model, not a valuation.',
    body: [
      'The estimator looks at sales of the same flat type in the same town over the last two years. It learns how price per m² changes with storey and remaining lease, then applies that to the flat you describe.',
      'It cannot see renovation, facing, view, or how close the block is to the MRT, so treat it as a starting point only. It is a predictive model, not a valuation.',
    ],
  },
  {
    id: 'forecast',
    title: 'How the forecast works',
    group: 'This site',
    short: 'A straight-line trend from the last three years, projected forward.',
    body: [
      'The forecast fits a trend line through the median price per m² of the last 36 months and extends it 12 months ahead. The shaded band shows how far prices have typically strayed from that line.',
      'It does not know about new cooling measures, interest rates or supply. It is an estimate, not a prediction you should rely on.',
    ],
  },
  {
    id: 'nearby',
    title: 'Nearby blocks',
    group: 'This site',
    short: 'Blocks on the same street or with close block numbers in the same town.',
    body: [
      'The HDB dataset has addresses but no map coordinates, so "nearby" means blocks on the same street first, then blocks in the same town with close block numbers.',
    ],
  },
  {
    id: 'data-source',
    title: 'Where the data comes from',
    group: 'This site',
    short: 'HDB Resale Flat Prices on data.gov.sg, refreshed when the source updates.',
    body: [
      'All prices come from the HDB Resale Flat Prices dataset (registrations from January 2017 onwards) on data.gov.sg, published by the Housing & Development Board.',
      'The site checks data.gov.sg several times a day and reloads the data whenever a new version is published, currently daily.',
    ],
    learnMore: {label: 'Dataset on data.gov.sg', href: 'https://data.gov.sg/datasets/d_8b84c4ee58e3cfc0ece0d773c8ca6abc/view'},
  },
];

export const topicById = (id: string | null | undefined) => TOPICS.find(t => t.id === id) ?? null;

/** Lines the mascot says when it greets you, by page. */
export const GREETINGS: Record<string, string> = {
  home: 'Hi! I read every HDB resale record so you don’t have to. Tap a word you’re unsure about.',
  explore: 'Looking at a block? Ask me about storey ranges and why higher floors cost more.',
  lease: 'Lease can be confusing. Start with “Lease decay” below.',
  guide: 'So many flat models! I can explain DBSS, Maisonettes and more.',
  insights: 'Numbers look scary? I can explain the median and how the forecast works.',
};

export const SUGGESTED: Record<string, string[]> = {
  home: ['psm', 'median', 'estimator', 'data-source'],
  explore: ['storey-range', 'nearby', 'registration-month', 'remaining-lease'],
  lease: ['lease-decay', 'remaining-lease', 'lease', 'cpf-lease'],
  guide: ['flat-type', 'flat-model', 'dbss', 'maisonette'],
  insights: ['median', 'forecast', 'psm', 'registration-month'],
};
