import type { SeedRoute } from './seed-routes';

/**
 * Draft Launch region seed routes (GLOSSARY.md → Launch region): Maharashtra
 * and Goa roads riders know, for v3. The tags are proposals the maintainer
 * checks (#47); `pnpm seed` does not load these until they move into
 * `seedRoutes` (#48). `docs/seed/launch-region-draft.md` tables them.
 *
 * Roads already in `seedRoutes` (Tamhini, Malshej, Amboli, Alibag–Murud) are
 * left out. Desert scenery is the one tag value the region has no road for.
 */
export const launchRegionRoutes: SeedRoute[] = [
  {
    slug: 'varandha-ghat',
    name: 'Varandha Ghat — Bhor to Mahad',
    description:
      'From Bhor past Nira-Devghar dam and over the Varandha pass to Mahad in the Konkan. Narrow, steep and broken in places, with waterfalls on every bend after the rains.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/patchy',
      'scenery/ghats-hills',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/low',
      'twistiness/very-twisty',
      'fuel-stops/sparse',
      'best-season/avoid-monsoon',
      'difficulty/challenging',
    ],
    waypoints: [
      [73.847, 18.153], // Bhor
      [73.6123, 18.1107], // Varandha Ghat
      [73.4244, 18.0808], // Mahad
    ],
  },
  {
    slug: 'rajmachi-trail',
    name: 'Rajmachi trail — Lonavala to Udhewadi',
    description:
      'The dirt track from Lonavala across the plateau to Rajmachi village under the twin forts. Ruts, loose rock and slush after rain; a ride for dual-sports and riders who can pick a line.',
    tags: [
      'road-type/forest-road',
      'surface/gravel-dirt',
      'scenery/ghats-hills',
      'scenery/forest',
      'traffic/very-low',
      'twistiness/twisty',
      'fuel-stops/sparse',
      'best-season/avoid-monsoon',
      'difficulty/expert',
    ],
    waypoints: [
      [73.4069, 18.7504], // Lonavala
      [73.3944, 18.8255], // Rajmachi (Udhewadi)
    ],
  },
  {
    slug: 'sinhagad-ghat',
    name: 'Sinhagad — Khadakwasla to the fort',
    description:
      "Pune's dawn ride: past Khadakwasla dam and up the tight ghat to the Sinhagad parking. Short, steep hairpins and packed on weekend mornings.",
    tags: [
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'traffic/high',
      'twistiness/very-twisty',
      'fuel-stops/plentiful',
      'best-season/year-round',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.768, 18.4418], // Khadakwasla dam
      [73.7575, 18.3647], // Sinhagad fort
    ],
  },
  {
    slug: 'lavasa-temghar',
    name: 'Lavasa via Temghar — Pune to Lavasa',
    description:
      'West out of Pune through Mutha valley, past Temghar dam and down a smooth, winding descent into Lavasa on the Varasgaon lake.',
    tags: [
      'road-type/district-road',
      'road-type/ghat-road',
      'surface/excellent-tarmac',
      'scenery/ghats-hills',
      'scenery/waterfalls',
      'traffic/moderate',
      'twistiness/very-twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.7856, 18.5089], // Chandni Chowk, Pune
      [73.5406, 18.453], // Temghar dam
      [73.5042, 18.4046], // Lavasa
    ],
  },
  {
    slug: 'pasarni-ghat',
    name: 'Pasarni Ghat — Wai to Mahabaleshwar',
    description:
      'From the temple town of Wai up the Pasarni Ghat to Panchgani, then along the tableland to Mahabaleshwar. Well surfaced and busy with tourist cars at weekends.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'traffic/high',
      'twistiness/twisty',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.89, 17.953], // Wai
      [73.7993, 17.924], // Panchgani
      [73.6576, 17.9243], // Mahabaleshwar
    ],
  },
  {
    slug: 'ambenali-ghat',
    name: 'Ambenali Ghat — Mahabaleshwar to Poladpur',
    description:
      'Off the Mahabaleshwar plateau and down the Ambenali Ghat to Poladpur on the Mumbai–Goa highway. Steep, narrow and prone to landslides in the rains.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/patchy',
      'scenery/ghats-hills',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/low',
      'twistiness/very-twisty',
      'fuel-stops/sparse',
      'best-season/avoid-monsoon',
      'difficulty/challenging',
    ],
    waypoints: [
      [73.6576, 17.9243], // Mahabaleshwar
      [73.4672, 17.985], // Poladpur
    ],
  },
  {
    slug: 'mahabaleshwar-tapola',
    name: 'Mahabaleshwar to Tapola',
    description:
      'A quiet forest road south from Mahabaleshwar down to Tapola on the Shivsagar backwaters of the Koyna dam. Few cars, fewer shops.',
    tags: [
      'road-type/district-road',
      'surface/patchy',
      'scenery/ghats-hills',
      'scenery/forest',
      'traffic/very-low',
      'twistiness/twisty',
      'fuel-stops/sparse',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.6576, 17.9243], // Mahabaleshwar
      [73.7421, 17.7643], // Tapola
    ],
  },
  {
    slug: 'kaas-plateau',
    name: 'Kaas Plateau — Satara to Bamnoli',
    description:
      'Up the Yawateshwar ghat from Satara to the Kaas plateau, carpeted with wildflowers in September, then past Kaas lake down to Bamnoli on the Koyna backwaters.',
    tags: [
      'road-type/district-road',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'traffic/low',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/beginner',
    ],
    waypoints: [
      [74.001, 17.686], // Satara
      [73.8083, 17.7226], // Kaas lake
      [73.7593, 17.7331], // Bamnoli
    ],
  },
  {
    slug: 'kumbharli-ghat',
    name: 'Kumbharli Ghat — Karad to Chiplun',
    description:
      'West from Karad along the Koyna valley to Koynanagar, then down the Kumbharli Ghat to Chiplun. Forest, the dam and roadside falls in season; ST buses on the bends.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/moderate',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [74.1822, 17.2852], // Karad
      [73.7422, 17.392], // Koynanagar
      [73.5156, 17.5253], // Chiplun
    ],
  },
  {
    slug: 'amba-ghat',
    name: 'Amba Ghat — Kolhapur to Ratnagiri',
    description:
      'NH166 from Kolhapur across the Warna valley, over the Amba Ghat through thick forest and down to Ratnagiri on the coast. Fog and falls in season; trucks year-round.',
    tags: [
      'road-type/nh',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/moderate',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [74.2405, 16.7028], // Kolhapur
      [73.9332, 16.9181], // Malkapur
      [73.798, 16.9713], // Amba
      [73.312, 16.994], // Ratnagiri
    ],
  },
  {
    slug: 'radhanagari-phonda-ghat',
    name: 'Radhanagari and Phonda Ghat — Kolhapur to Kankavli',
    description:
      'South-west from Kolhapur to Radhanagari dam, through the bison country of Dajipur sanctuary, then down the Phonda Ghat to Kankavli.',
    tags: [
      'road-type/forest-road',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/forest',
      'scenery/ghats-hills',
      'scenery/waterfalls',
      'traffic/low',
      'twistiness/twisty',
      'fuel-stops/sparse',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [74.2405, 16.7028], // Kolhapur
      [73.99, 16.41], // Radhanagari
      [73.7925, 16.374], // Phondaghat
      [73.711, 16.269], // Kankavli
    ],
  },
  {
    slug: 'anuskura-ghat',
    name: 'Anuskura Ghat — Malkapur to Rajapur',
    description:
      'A lonely ghat from the Shahuwadi hills down to Pachal and Rajapur. Narrow, rough in patches and steep at the bottom; you may not meet another rider all day.',
    tags: [
      'road-type/district-road',
      'road-type/ghat-road',
      'surface/patchy',
      'scenery/ghats-hills',
      'scenery/forest',
      'traffic/very-low',
      'twistiness/very-twisty',
      'fuel-stops/sparse',
      'best-season/avoid-monsoon',
      'difficulty/challenging',
    ],
    waypoints: [
      [73.9332, 16.9181], // Malkapur
      [73.8101, 16.7819], // Anuskura
      [73.7311, 16.7069], // Pachal
      [73.5149, 16.6533], // Rajapur
    ],
  },
  {
    slug: 'karul-ghat',
    name: 'Gaganbawada and Karul Ghat — Kolhapur to Vaibhavwadi',
    description:
      'West from Kolhapur to the hill town of Gaganbawada, then down the Karul Ghat to Vaibhavwadi in Sindhudurg. Mist and waterfalls after the monsoon.',
    tags: [
      'road-type/state-highway',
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
      [74.2405, 16.7028], // Kolhapur
      [73.8284, 16.5441], // Gaganbawada
      [73.7441, 16.4986], // Vaibhavwadi
    ],
  },
  {
    slug: 'tilari-ghat',
    name: 'Tilari Ghat — Chandgad to Dodamarg',
    description:
      'From Chandgad past the Tilari dam and down one of the steepest ghats in Maharashtra, all first-gear hairpins, to Dodamarg on the Goa border. Heavy vehicles are banned for a reason.',
    tags: [
      'road-type/district-road',
      'road-type/ghat-road',
      'surface/patchy',
      'scenery/ghats-hills',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/very-low',
      'twistiness/very-twisty',
      'fuel-stops/sparse',
      'best-season/avoid-monsoon',
      'difficulty/expert',
    ],
    waypoints: [
      [74.181, 15.933], // Chandgad
      [73.9686, 15.6806], // Dodamarg
    ],
  },
  {
    slug: 'chorla-ghat',
    name: 'Chorla Ghat — Sankhali to Chorla',
    description:
      'From Sankhali in North Goa through Keri and up the Chorla Ghat into the Mhadei forest at the Goa–Karnataka–Maharashtra border. Green tunnels and falls after the rains.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/low',
      'twistiness/very-twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [74.0115, 15.5626], // Sankhali
      [74.065, 15.6094], // Keri
      [74.1533, 15.6664], // Chorla Ghat
    ],
  },
  {
    slug: 'north-goa-coast',
    name: 'North Goa coast — Panaji to Terekhol',
    description:
      'Out of Panaji across the Mandovi, up past Morjim and Arambol to the old fort at Terekhol on the northern tip of Goa. Beaches, shacks and tourist scooters all the way.',
    tags: [
      'road-type/district-road',
      'surface/good-tarmac',
      'scenery/coastal',
      'traffic/high',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.8282, 15.499], // Panaji
      [73.7358, 15.6295], // Morjim
      [73.7056, 15.6879], // Arambol
      [73.6865, 15.7214], // Terekhol fort
    ],
  },
  {
    slug: 'cabo-de-rama',
    name: 'South Goa coast — Margao to Palolem via Cabo de Rama',
    description:
      'South from Margao through quiet villages to the cliff-top fort of Cabo de Rama, then over the hill to Palolem beach in Canacona.',
    tags: [
      'road-type/district-road',
      'surface/good-tarmac',
      'scenery/coastal',
      'scenery/forest',
      'traffic/low',
      'twistiness/some-curves',
      'fuel-stops/moderate',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.9583, 15.2729], // Margao
      [73.9216, 15.0886], // Cabo de Rama
      [74.0219, 15.0128], // Palolem
    ],
  },
  {
    slug: 'mollem-anmod-ghat',
    name: 'Mollem and Anmod Ghat — Ponda to Anmod',
    description:
      'East from Ponda through the Bhagwan Mahavir sanctuary at Mollem and up the Anmod Ghat to the Karnataka border. Dense forest; trucks on the climb.',
    tags: [
      'road-type/nh',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/forest',
      'scenery/ghats-hills',
      'traffic/moderate',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [74.005, 15.403], // Ponda
      [74.2269, 15.375], // Mollem
      [74.3102, 15.436], // Anmod
    ],
  },
  {
    slug: 'netravali',
    name: 'Netravali — Sanguem to Neturlim',
    description:
      'Into the far south-east of Goa from Sanguem to the Netravali sanctuary, home of the bubbling lake and Mainapi falls. Village roads and almost no traffic.',
    tags: [
      'road-type/district-road',
      'surface/patchy',
      'scenery/forest',
      'scenery/waterfalls',
      'traffic/very-low',
      'twistiness/some-curves',
      'fuel-stops/sparse',
      'best-season/post-monsoon',
      'difficulty/beginner',
    ],
    waypoints: [
      [74.1513, 15.2283], // Sanguem
      [74.2171, 15.0912], // Netravali (Neturlim)
    ],
  },
  {
    slug: 'ratnagiri-ganpatipule',
    name: 'Ratnagiri to Ganpatipule coastal road',
    description:
      'North from Ratnagiri along the cliffs above Aare-Ware beach to the shore temple at Ganpatipule. Short climbs, sea views and red laterite cuttings.',
    tags: [
      'road-type/district-road',
      'surface/good-tarmac',
      'scenery/coastal',
      'traffic/low',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.312, 16.994], // Ratnagiri
      [73.288, 17.0575], // Aare-Ware
      [73.2698, 17.1467], // Ganpatipule
    ],
  },
  {
    slug: 'diveagar-harihareshwar',
    name: 'Diveagar to Harihareshwar',
    description:
      'A slow Konkan coastal road from Diveagar beach through the betel-nut groves of Shrivardhan to the temple and headland at Harihareshwar.',
    tags: [
      'road-type/district-road',
      'surface/patchy',
      'scenery/coastal',
      'traffic/very-low',
      'twistiness/some-curves',
      'fuel-stops/sparse',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [72.9902, 18.169], // Diveagar
      [73.0335, 18.0557], // Shrivardhan
      [73.0245, 17.9951], // Harihareshwar
    ],
  },
  {
    slug: 'vengurla-terekhol',
    name: 'Vengurla to Terekhol — Konkan coast into Goa',
    description:
      'The southern tip of the Konkan coast from Vengurla past Shiroda and Redi beaches to Terekhol fort, the first of Goa. Empty beaches and narrow village lanes.',
    tags: [
      'road-type/district-road',
      'surface/patchy',
      'scenery/coastal',
      'traffic/very-low',
      'twistiness/some-curves',
      'fuel-stops/sparse',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.6322, 15.862], // Vengurla
      [73.6829, 15.7699], // Shiroda
      [73.6614, 15.7467], // Redi
      [73.6865, 15.7214], // Terekhol fort
    ],
  },
  {
    slug: 'bhimashankar',
    name: 'Bhimashankar — Rajgurunagar to the temple',
    description:
      'North-west from Rajgurunagar along the Bhima valley and up into the Bhimashankar sanctuary, home of the giant squirrel, to the jyotirlinga temple.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/forest',
      'scenery/ghats-hills',
      'scenery/waterfalls',
      'traffic/moderate',
      'twistiness/twisty',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.8864, 18.8555], // Rajgurunagar
      [73.536, 19.072], // Bhimashankar temple
    ],
  },
  {
    slug: 'bhandardara',
    name: 'Bhandardara — Igatpuri to Ratanwadi',
    description:
      'From Igatpuri round the foot of Kalsubai to Bhandardara lake and Arthur dam, then on to the old temple at Ratanwadi. Randha and Umbrella falls roar after the rains.',
    tags: [
      'road-type/district-road',
      'surface/patchy',
      'scenery/ghats-hills',
      'scenery/waterfalls',
      'traffic/low',
      'twistiness/some-curves',
      'fuel-stops/sparse',
      'best-season/post-monsoon',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.5639, 19.6944], // Igatpuri
      [73.7558, 19.5551], // Bhandardara
      [73.7233, 19.5159], // Ratanwadi
    ],
  },
  {
    slug: 'kasara-ghat',
    name: 'Kasara Ghat — Shahapur to Igatpuri',
    description:
      'The Mumbai–Nashik highway climbing the Thal Ghat from Shahapur through Kasara to Igatpuri. Wide, well surfaced and full of trucks; the views open up near the top.',
    tags: [
      'road-type/nh',
      'road-type/ghat-road',
      'surface/excellent-tarmac',
      'scenery/ghats-hills',
      'traffic/high',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/year-round',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.3266, 19.4518], // Shahapur
      [73.4736, 19.6482], // Kasara
      [73.5639, 19.6944], // Igatpuri
    ],
  },
  {
    slug: 'trimbak-jawhar',
    name: 'Trimbakeshwar to Jawhar',
    description:
      'West from Nashik to the temple town of Trimbakeshwar, then down through tribal hill country to the old princely town of Jawhar. Little traffic and long forest stretches.',
    tags: [
      'road-type/state-highway',
      'surface/patchy',
      'scenery/ghats-hills',
      'scenery/forest',
      'traffic/low',
      'twistiness/twisty',
      'fuel-stops/sparse',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.7902, 20.0112], // Nashik
      [73.5308, 19.9321], // Trimbakeshwar
      [73.2252, 19.9125], // Jawhar
    ],
  },
  {
    slug: 'khandala-ghat',
    name: 'Old Mumbai–Pune highway — Panvel to Lonavala',
    description:
      'The old NH48 from Panvel to Khopoli and up the Bor Ghat past Khandala to Lonavala, the way riders go since bikes are banned on the expressway. Busy, but the ghat is a classic.',
    tags: [
      'road-type/nh',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/waterfalls',
      'traffic/high',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/year-round',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.1212, 18.9892], // Panvel
      [73.3438, 18.7877], // Khopoli
      [73.3767, 18.7548], // Khandala
      [73.4069, 18.7504], // Lonavala
    ],
  },
  {
    slug: 'dive-ghat',
    name: 'Dive Ghat — Hadapsar to Jejuri',
    description:
      'South-east out of Pune up the short Dive Ghat to Saswad, then across open Deccan country to the hilltop Khandoba temple at Jejuri.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/plains',
      'traffic/high',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/year-round',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.9278, 18.527], // Hadapsar
      [74.0295, 18.3444], // Saswad
      [74.1602, 18.2769], // Jejuri
    ],
  },
  {
    slug: 'pune-bhigwan',
    name: 'Pune to Bhigwan on NH65',
    description:
      'Four lanes east across the Deccan plain to Bhigwan on the Ujani backwaters, where flamingos gather in winter. Fast, flat and easy.',
    tags: [
      'road-type/nh',
      'surface/excellent-tarmac',
      'scenery/plains',
      'traffic/high',
      'twistiness/straight',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.9278, 18.527], // Hadapsar
      [74.2731, 18.4767], // Yavat
      [74.755, 18.2977], // Bhigwan
    ],
  },
  {
    slug: 'ellora-daulatabad',
    name: 'Chhatrapati Sambhajinagar to Ellora via Daulatabad',
    description:
      'North-west from the city past the Daulatabad fort and up the short Khuldabad ghat to the Ellora caves. Flat Deccan farmland with history at every stop.',
    tags: [
      'road-type/state-highway',
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/plains',
      'scenery/ghats-hills',
      'traffic/moderate',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [75.339, 19.8773], // Chhatrapati Sambhajinagar
      [75.2129, 19.9426], // Daulatabad fort
      [75.1775, 20.0268], // Ellora caves
    ],
  },
  {
    slug: 'melghat-chikhaldara',
    name: 'Melghat — Paratwada to Chikhaldara and Semadoh',
    description:
      "Up from the plains at Paratwada to Vidarbha's only hill station at Chikhaldara, then deep into the Melghat tiger reserve to Semadoh. Remote; fill up before the climb.",
    tags: [
      'road-type/forest-road',
      'road-type/ghat-road',
      'surface/patchy',
      'scenery/forest',
      'scenery/ghats-hills',
      'traffic/very-low',
      'twistiness/twisty',
      'fuel-stops/sparse',
      'best-season/winter',
      'difficulty/moderate',
    ],
    waypoints: [
      [77.5167, 21.299], // Paratwada
      [77.323, 21.403], // Chikhaldara
      [77.322, 21.5015], // Semadoh
    ],
  },
  {
    slug: 'lonar-crater',
    name: 'Jalna to the Lonar crater',
    description:
      'East across the flat black-soil plains of Marathwada to the meteor crater lake at Lonar. Long straights, village traffic and a dramatic rim at the end.',
    tags: [
      'road-type/state-highway',
      'surface/patchy',
      'scenery/plains',
      'traffic/low',
      'twistiness/straight',
      'fuel-stops/moderate',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [75.8909, 19.8318], // Jalna
      [76.4976, 19.9744], // Lonar crater
    ],
  },
  {
    slug: 'tadoba-moharli',
    name: 'Chandrapur to Tadoba at Moharli',
    description:
      'North from Chandrapur through teak forest to the Moharli gate of the Tadoba-Andhari tiger reserve. Straight and quiet; watch for wildlife crossing at dusk.',
    tags: [
      'road-type/district-road',
      'road-type/forest-road',
      'surface/good-tarmac',
      'scenery/forest',
      'scenery/plains',
      'traffic/low',
      'twistiness/straight',
      'fuel-stops/moderate',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [79.3001, 19.9603], // Chandrapur
      [79.3338, 20.1886], // Moharli
    ],
  },
  {
    slug: 'panshet-backwaters',
    name: 'Panshet backwaters — Khadakwasla to Panshet',
    description:
      'Along the Khadakwasla reservoir and up the valley to Panshet dam, with the backwaters on one side and the Sahyadri on the other. An easy half-day out of Pune.',
    tags: [
      'road-type/district-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'traffic/low',
      'twistiness/some-curves',
      'fuel-stops/moderate',
      'best-season/post-monsoon',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.768, 18.4418], // Khadakwasla dam
      [73.6139, 18.3774], // Panshet dam
    ],
  },
  {
    slug: 'matheran-ghat',
    name: 'Matheran Ghat — Neral to Dasturi',
    description:
      "Short, steep and very twisty climb from Neral to Dasturi car park, where Matheran's vehicle ban begins. Forest all the way, with the toy train crossing below.",
    tags: [
      'road-type/ghat-road',
      'surface/good-tarmac',
      'scenery/ghats-hills',
      'scenery/forest',
      'traffic/moderate',
      'twistiness/very-twisty',
      'fuel-stops/plentiful',
      'best-season/post-monsoon',
      'difficulty/moderate',
    ],
    waypoints: [
      [73.3181, 19.0266], // Neral
      [73.2841, 19.0045], // Dasturi
    ],
  },
  {
    slug: 'nh66-kudal-mapusa',
    name: 'NH66 — Kudal to Mapusa',
    description:
      'The new four-lane Mumbai–Goa highway from Kudal past Sawantwadi and over the border into North Goa at Mapusa. Fast and smooth through laterite hills and forest.',
    tags: [
      'road-type/nh',
      'surface/excellent-tarmac',
      'scenery/forest',
      'traffic/moderate',
      'twistiness/some-curves',
      'fuel-stops/plentiful',
      'best-season/winter',
      'difficulty/beginner',
    ],
    waypoints: [
      [73.6781, 16.0172], // Kudal
      [73.8205, 15.908], // Sawantwadi
      [73.8102, 15.5909], // Mapusa
    ],
  },
];
