// Flat Guide content. To add a reference picture, put a free-to-use image in
// public/flat-guide/ and fill in `image` with its path and the credit line
// (author, licence and source link) exactly as the licence requires.

export type GuideImage = {src: string; alt: string; credit: string; creditHref?: string} | null;

export type GuideEntry = {
  key: string; // must match the dataset value (flat type or flat model)
  title: string;
  era?: string;
  typicalSize?: string;
  description: string;
  topic?: string; // glossary topic for the "?" button
  image: GuideImage;
};

export const FLAT_TYPES: GuideEntry[] = [
  {key: '1 ROOM', title: '1-Room', typicalSize: 'about 30 sqm', description: 'A studio-style unit with one combined living and sleeping space. Very few change hands each year.', image: null},
  {key: '2 ROOM', title: '2-Room', typicalSize: '35 to 47 sqm', description: 'One bedroom plus a living room. Includes newer 2-room Flexi flats popular with singles and seniors.', image: null},
  {key: '3 ROOM', title: '3-Room', typicalSize: '60 to 75 sqm', description: 'Two bedrooms plus a living room. A common choice for small families and the most affordable full-sized option.', image: null},
  {key: '4 ROOM', title: '4-Room', typicalSize: '85 to 105 sqm', description: 'Three bedrooms plus a living room, the most popular HDB flat type and the most traded on the resale market.', image: null},
  {key: '5 ROOM', title: '5-Room', typicalSize: '110 to 125 sqm', description: 'Three bedrooms with a larger living and dining area, sometimes with a study.', image: null},
  {key: 'EXECUTIVE', title: 'Executive', typicalSize: '130 to 160 sqm', description: 'Larger flats with an extra room or balcony. Includes Executive Maisonettes and Apartments. No longer built.', image: null},
  {key: 'MULTI-GENERATION', title: 'Multi-Generation', typicalSize: 'about 115 to 120 sqm', description: 'Designed for families living with parents, with a second bedroom suite. Rare on the resale market.', image: null},
];

export const FLAT_MODELS: GuideEntry[] = [
  {key: 'Standard', title: 'Standard', era: '1960s to 1970s', description: 'Early HDB designs: compact, functional flats in long slab blocks.', image: null},
  {key: 'Improved', title: 'Improved', era: '1970s onward', description: 'An upgrade on Standard designs with better layouts. Still common in older estates.', image: null},
  {key: 'New Generation', title: 'New Generation', era: '1970s to 1980s', description: 'Roomier flats with more practical layouts, found in mature towns like Ang Mo Kio and Bedok.', image: null},
  {key: 'Model A', title: 'Model A', era: '1980s onward', description: 'Larger 3, 4 and 5-room designs with bigger living areas. One of the most common models.', image: null},
  {key: 'Model A2', title: 'Model A2', era: '1990s', description: 'A slightly smaller variant of Model A, mostly 4-room flats.', image: null},
  {key: 'Simplified', title: 'Simplified', era: '1980s', description: 'A pared-down design that was cheaper to build. Often good value per square metre.', image: null},
  {key: 'Premium Apartment', title: 'Premium Apartment', era: '1990s onward', description: 'Flats sold with optional upgraded finishes such as flooring and fittings.', image: null},
  {key: 'Apartment', title: 'Apartment', era: '1980s to 1990s', description: 'Mostly Executive Apartments: spacious single-level flats with an extra room.', image: null},
  {key: 'Maisonette', title: 'Maisonette', era: '1980s to 1990s', topic: 'maisonette', description: 'Two-storey flats with an internal staircase. None built since the 1990s, so they are sought after.', image: null},
  {key: 'Model A-Maisonette', title: 'Model A Maisonette', era: '1980s to 1990s', topic: 'maisonette', description: 'A maisonette built to the Model A design.', image: null},
  {key: 'Improved-Maisonette', title: 'Improved Maisonette', era: '1980s', topic: 'maisonette', description: 'A maisonette built to the Improved design.', image: null},
  {key: 'Premium Maisonette', title: 'Premium Maisonette', era: '1990s', topic: 'maisonette', description: 'A maisonette with premium finishes.', image: null},
  {key: 'DBSS', title: 'DBSS', era: '2005 to 2011', topic: 'dbss', description: 'Design, Build and Sell Scheme flats designed and sold by private developers, with condo-like finishes.', image: null},
  {key: 'Type S1', title: 'Type S1 / S2', era: '2010s', description: 'Flats in The Pinnacle@Duxton, the 50-storey development in Tanjong Pagar.', image: null},
  {key: 'Terrace', title: 'Terrace', era: '1960s to 1970s', description: 'Rare landed HDB terrace houses in a few older estates.', image: null},
  {key: 'Adjoined Flat', title: 'Adjoined flat', description: 'Two neighbouring flats joined into one larger home.', image: null},
  {key: '3Gen', title: '3Gen', era: '2010s onward', description: 'Multi-generation flats with four bedrooms, including two with attached bathrooms.', image: null},
  {key: 'Premium Apartment Loft', title: 'Premium Apartment Loft', era: '2010s', description: 'Premium apartments with a double-height loft space.', image: null},
  {key: '2-Room', title: '2-Room (model)', description: 'The model label used for some 2-room flats.', image: null},
];
