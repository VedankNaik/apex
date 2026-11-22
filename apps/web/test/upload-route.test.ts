import { describe, expect, it } from 'vitest';
import { uploadErrorMessage, uploadRouteFormData } from '@/lib/upload-route';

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
    expect(body.has('clientId')).toBe(false);
  });

  it('sends the client id when the upload has one, so a retry is not a second route', () => {
    const body = uploadRouteFormData({
      gpx: new File(['<gpx/>'], 'a.gpx'),
      name: 'Amboli Ghat',
      description: '',
      tags: [],
      clientId: '6f1c2f0e-3b54-4d8e-9a57-0d2f6a1c9b11',
    });

    expect(body.get('clientId')).toBe('6f1c2f0e-3b54-4d8e-9a57-0d2f6a1c9b11');
  });

  it("sends a Recording's ride date, and none for other sources", () => {
    const upload = {
      gpx: new File(['<gpx/>'], 'a.gpx'),
      name: 'Amboli',
      description: '',
      tags: [],
    };

    expect(uploadRouteFormData({ ...upload, rideDate: '2026-11-01' }).get('rideDate')).toBe(
      '2026-11-01',
    );
    expect(uploadRouteFormData(upload).has('rideDate')).toBe(false);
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
