import { describe, expect, it } from 'vitest';
import type { TagCategory } from '@apex/contracts';
import { untaggedCategories, uploadErrorMessage, uploadRouteFormData } from '@/lib/upload-route';

const TAXONOMY: TagCategory[] = [
  {
    id: '00000000-0000-4000-8000-0000000000c1',
    name: 'Road type',
    slug: 'road-type',
    values: [{ id: '00000000-0000-4000-8000-0000000000a1', label: 'Ghat road', slug: 'ghat-road' }],
  },
  {
    id: '00000000-0000-4000-8000-0000000000c2',
    name: 'Traffic',
    slug: 'traffic',
    values: [{ id: '00000000-0000-4000-8000-0000000000a2', label: 'Moderate', slug: 'moderate' }],
  },
  {
    id: '00000000-0000-4000-8000-0000000000c3',
    name: 'Difficulty',
    slug: 'difficulty',
    values: [{ id: '00000000-0000-4000-8000-0000000000a3', label: 'Moderate', slug: 'moderate' }],
  },
];

describe('untaggedCategories', () => {
  it('names the categories the contributor has picked nothing in, in taxonomy order', () => {
    const untagged = untaggedCategories(TAXONOMY, ['traffic/moderate']);

    expect(untagged.map((category) => category.name)).toEqual(['Road type', 'Difficulty']);
  });

  it('is empty once every category carries a tag', () => {
    expect(
      untaggedCategories(TAXONOMY, [
        'road-type/ghat-road',
        'traffic/moderate',
        'difficulty/moderate',
      ]),
    ).toEqual([]);
  });
});

describe('uploadRouteFormData', () => {
  it('sends the GPX file and each field as plain multipart parts, one part per tag', async () => {
    const gpx = new File(['<gpx/>'], 'amboli-ghat.gpx', { type: 'application/gpx+xml' });

    const body = uploadRouteFormData({
      gpx,
      name: 'Amboli Ghat',
      description: 'Waterfalls all the way down in July.',
      tags: ['road-type/ghat-road', 'traffic/moderate'],
    });

    const sent = body.get('gpx') as File;
    expect(sent.name).toBe('amboli-ghat.gpx');
    expect(await sent.text()).toBe('<gpx/>');
    expect(body.get('name')).toBe('Amboli Ghat');
    expect(body.get('description')).toBe('Waterfalls all the way down in July.');
    expect(body.getAll('tags')).toEqual(['road-type/ghat-road', 'traffic/moderate']);
  });
});

describe('uploadErrorMessage', () => {
  it("passes on why the API couldn't read the GPX file", () => {
    const body = {
      error: { code: 'UNPROCESSABLE_ENTITY', message: 'GPX file is not well-formed XML' },
    };

    expect(uploadErrorMessage(422, body)).toBe(
      "The route couldn't be read from this file: GPX file is not well-formed XML.",
    );
  });

  it("asks for a retry when the API fails, without repeating the API's internals", () => {
    const body = {
      error: { code: 'INTERNAL_SERVER_ERROR', message: 'connect ECONNREFUSED 10.0.0.4:5432' },
    };

    expect(uploadErrorMessage(500, body)).toBe(
      "Something went wrong on our side and your route wasn't uploaded. Try again in a moment.",
    );
  });

  it('blames the file, not the API, when a 422 says nothing more', () => {
    expect(uploadErrorMessage(422, undefined)).toBe("The route couldn't be read from this file.");
  });

  it('names the upload ceiling when the file is too big', () => {
    expect(uploadErrorMessage(413, undefined)).toBe(
      'This GPX file is over the 10 MB upload limit.',
    );
  });
});
