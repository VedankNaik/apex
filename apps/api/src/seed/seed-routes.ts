import type { tagTaxonomy } from '@apex/db';
import type { LonLat } from '@api/routing/providers';

type TagRefOf<C> = C extends {
  slug: infer Category extends string;
  values: readonly { slug: infer Value extends string }[];
}
  ? `${Category}/${Value}`
  : never;

/** A `category/value` reference the taxonomy actually defines — a typo fails typecheck. */
type TagRef = TagRefOf<(typeof tagTaxonomy)[number]>;

export interface SeedRoute {
  /** Stable handle: names the GPX file in `gpx/` and derives the route's id. */
  slug: string;
  name: string;
  description: string;
  tags: TagRef[];
  /**
   * Points along the road riders take, start to finish. `scripts/build-seed-gpx.ts`
   * routes through them to build the GPX; vias pin the router to that road.
   */
  waypoints: LonLat[];
}

/**
 * The cold-start routes (GLOSSARY.md → Seed route). Each GPX in `gpx/` is built
 * from the route's waypoints by `scripts/build-seed-gpx.ts`.
 */
export const seedRoutes: SeedRoute[] = [
  {
    slug: 'tamhini-ghat',
    name: 'Tamhini Ghat — Pune to Mangaon',
    description:
      'Out of Pune past Mulshi lake, then down the Tamhini Ghat to the Konkan. Lush and loud with waterfalls after the monsoon; quiet on weekdays.',
    tags: [
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/waterfalls',
      'traffic/low',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.7856, 18.5089], // Chandni Chowk, Pune
      [73.6797, 18.5122], // Pirangut
      [73.5156, 18.5147], // Mulshi
      [73.429, 18.46], // Tamhini
      [73.273, 18.234], // Mangaon
    ],
  },
  {
    slug: 'malshej-ghat',
    name: 'Malshej Ghat — Murbad to Otur',
    description:
      'The Kalyan–Ahmednagar highway climbing the Sahyadri escarpment. Wide sweepers, cliff-side waterfalls and fog in season; trucks use it too.',
    tags: [
      'road-type/nh',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/waterfalls',
      'traffic/moderate',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.3917, 19.2533], // Murbad
      [73.713, 19.338], // Malshej Ghat
      [73.993, 19.267], // Otur
    ],
  },
  {
    slug: 'amboli-ghat',
    name: 'Amboli Ghat — Sawantwadi to Ajara',
    description:
      'From the Konkan plain up through dense forest to the Amboli plateau and on towards Kolhapur district. One of the wettest places in Maharashtra.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/low',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.8217, 15.9056], // Sawantwadi
      [73.9983, 15.9619], // Amboli
      [74.21, 16.1167], // Ajara
    ],
  },
  {
    slug: 'agumbe-ghat',
    name: 'Agumbe Ghat — Hebri to Thirthahalli',
    description:
      'Tight hairpins up through rainforest to Agumbe, then rolling Malnad country to Thirthahalli. Expect wet, mossy patches and slow buses on the bends.',
    tags: [
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/forest',
      'scenery/ghats-hills',
      'traffic/low',
      'twistiness/very-twisty',
      'fuel-stops/sparse',
      'best-season/avoid-monsoon',
      'difficulty/challenging',
    ],
    waypoints: [
      [74.9853, 13.463], // Hebri
      [75.095, 13.503], // Agumbe
      [75.2353, 13.6889], // Thirthahalli
    ],
  },
  {
    slug: 'valparai-40-hairpins',
    name: 'Valparai 40 Hairpins — Aliyar to Valparai',
    description:
      'Forty numbered hairpins from Aliyar dam up the Anamalai hills to the tea estates of Valparai. Lion-tailed macaques and elephants share the road.',
    tags: [
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/forest',
      'traffic/low',
      'twistiness/very-twisty',
      'fuel-stops/sparse',
      'best-season/post-monsoon',
      'difficulty/challenging',
    ],
    waypoints: [
      [76.97, 10.48], // Aliyar
      [76.955, 10.327], // Valparai
    ],
  },
  {
    slug: 'nandi-hills',
    name: 'Nandi Hills — Devanahalli to the summit',
    description:
      "Bengaluru's sunrise ride: flat farmland out of Devanahalli, then a short climb of tight hairpins to the hilltop. Gates open at dawn; weekends get crowded.",
    tags: [
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'traffic/high',
      'twistiness/very-twisty',
      'fuel-stops/plentiful',
      'best-season/year-round',
      'difficulty/beginner',
    ],
    waypoints: [
      [77.71, 13.247], // Devanahalli
      [77.683, 13.37], // Nandi Hills summit
    ],
  },
  {
    slug: 'chennai-pondicherry-ecr',
    name: 'East Coast Road — Chennai to Puducherry',
    description:
      'The classic weekend run down the ECR, past Mahabalipuram and the backwaters to Puducherry. Smooth and flat; leave early to beat the heat.',
    tags: [
      'road-type/state-highway',
      'surface/excellent-tarmac',
      'scenery/coastal',
      'traffic/moderate',
      'twistiness/straight',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [80.26, 12.983], // Thiruvanmiyur, Chennai
      [80.195, 12.62], // Mahabalipuram
      [79.83, 11.934], // Puducherry
    ],
  },
  {
    slug: 'alibag-murud-coastal',
    name: 'Alibag to Murud — Konkan coast',
    description:
      'Narrow coastal road through coconut groves and fishing villages, past Revdanda and Kashid beach to Murud and the Janjira fort.',
    tags: [
      'road-type/district-road',
      'surface/patchy',
      'scenery/coastal',
      'traffic/low',
      'twistiness/some-curves',
      'fuel-stops/moderate',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [72.871, 18.6414], // Alibag
      [72.93, 18.55], // Revdanda
      [72.964, 18.327], // Murud
    ],
  },
  {
    slug: 'goa-gokarna-nh66',
    name: 'Margao to Gokarna on NH66',
    description:
      'South Goa into coastal Karnataka: Canacona, the Kali river bridge at Karwar, then the backroad to Gokarna. Sea views open up between the hills.',
    tags: [
      'road-type/nh',
      'surface/good-tarmac',
      'scenery/coastal',
      'scenery/forest',
      'traffic/moderate',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.958, 15.283], // Margao
      [74.05, 15.01], // Canacona
      [74.124, 14.813], // Karwar
      [74.318, 14.547], // Gokarna
    ],
  },
  {
    slug: 'bhuj-white-rann',
    name: 'Bhuj to the White Rann at Dhordo',
    description:
      'North out of Bhuj across the flat Banni grasslands to the salt desert of the Great Rann of Kutch. Arrive for sunset; full-moon nights are unreal.',
    tags: [
      'road-type/state-highway',
      'surface/excellent-tarmac',
      'scenery/desert',
      'scenery/plains',
      'traffic/very-low',
      'twistiness/straight',
      'fuel-stops/sparse',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [69.6669, 23.242], // Bhuj
      [69.66, 23.83], // Dhordo
    ],
  },
  {
    slug: 'jaisalmer-sam-dunes',
    name: 'Jaisalmer to the Sam sand dunes',
    description:
      'West from the golden fort across the Thar on a straight, empty road to the dunes at Sam. Carry water; there is little shade and less fuel.',
    tags: [
      'road-type/state-highway',
      'surface/good-tarmac',
      'scenery/desert',
      'traffic/low',
      'twistiness/straight',
      'fuel-stops/sparse',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [70.9083, 26.9157], // Jaisalmer
      [70.51, 26.829], // Sam sand dunes
    ],
  },
  {
    slug: 'hampi-anegundi',
    name: 'Hosapete to Hampi and Anegundi',
    description:
      'Short ride across the Deccan plain into the boulder country of Hampi, then over the Tungabhadra to Anegundi. Ruins and paddy fields the whole way.',
    tags: [
      'road-type/district-road',
      'surface/patchy',
      'scenery/plains',
      'traffic/low',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [76.387, 15.269], // Hosapete
      [76.46, 15.335], // Hampi
      [76.49, 15.35], // Anegundi
    ],
  },
];
