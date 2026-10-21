/**
 * The v1 tag taxonomy (GLOSSARY.md → Tag Taxonomy). Static: there is no admin
 * UI, so changing a tag means editing this file and re-running the seed.
 *
 * Array order is display order. Slugs are written out rather than derived from
 * labels, because a route's tags are stored by value id and looked up by slug —
 * rewording a label must never change either.
 */
export const tagTaxonomy = [
  {
    name: 'Road type',
    slug: 'road-type',
    values: [
      { label: 'NH', slug: 'nh' },
      { label: 'State Highway', slug: 'state-highway' },
      { label: 'District road', slug: 'district-road' },
      { label: 'Ghat road', slug: 'ghat-road' },
      { label: 'Forest road', slug: 'forest-road' },
    ],
  },
  {
    name: 'Surface',
    slug: 'surface',
    values: [
      { label: 'Excellent tarmac', slug: 'excellent-tarmac' },
      { label: 'Good tarmac', slug: 'good-tarmac' },
      { label: 'Patchy', slug: 'patchy' },
      { label: 'Gravel/dirt', slug: 'gravel-dirt' },
    ],
  },
  {
    name: 'Scenery',
    slug: 'scenery',
    values: [
      { label: 'Ghats/hills', slug: 'ghats-hills' },
      { label: 'Coastal', slug: 'coastal' },
      { label: 'Forest', slug: 'forest' },
      { label: 'Desert', slug: 'desert' },
      { label: 'Plains', slug: 'plains' },
      { label: 'Waterfalls', slug: 'waterfalls' },
    ],
  },
  {
    name: 'Traffic',
    slug: 'traffic',
    values: [
      { label: 'Very low', slug: 'very-low' },
      { label: 'Low', slug: 'low' },
      { label: 'Moderate', slug: 'moderate' },
      { label: 'High', slug: 'high' },
    ],
  },
  {
    name: 'Twistiness',
    slug: 'twistiness',
    values: [
      { label: 'Straight', slug: 'straight' },
      { label: 'Some curves', slug: 'some-curves' },
      { label: 'Twisty', slug: 'twisty' },
      { label: 'Very twisty', slug: 'very-twisty' },
    ],
  },
  {
    name: 'Fuel stops',
    slug: 'fuel-stops',
    values: [
      { label: 'Plentiful (<20km)', slug: 'plentiful' },
      { label: 'Moderate (~50km)', slug: 'moderate' },
      { label: 'Sparse (plan ahead)', slug: 'sparse' },
    ],
  },
  {
    name: 'Best season',
    slug: 'best-season',
    values: [
      { label: 'Year-round', slug: 'year-round' },
      { label: 'Winter', slug: 'winter' },
      { label: 'Post-monsoon', slug: 'post-monsoon' },
      { label: 'Avoid monsoon', slug: 'avoid-monsoon' },
    ],
  },
  {
    name: 'Difficulty',
    slug: 'difficulty',
    values: [
      { label: 'Beginner', slug: 'beginner' },
      { label: 'Moderate', slug: 'moderate' },
      { label: 'Challenging', slug: 'challenging' },
      { label: 'Expert', slug: 'expert' },
    ],
  },
] as const satisfies readonly TagCategoryDefinition[];

export interface TagCategoryDefinition {
  name: string;
  slug: string;
  values: readonly { label: string; slug: string }[];
}
