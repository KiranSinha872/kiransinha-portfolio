import { test } from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { fileError, maxVideoBytes, maxImageBytes, mediaFiles, supportedFrame } from '../src/lib/projectMedia';
import { monitorImage, monitorVideo } from '../src/lib/projectMedia.server';
import { projectModelToRow } from '../src/lib/supabase/mappers';

test('editing text leaves media alone, and an explicit removal leaves the thumbnail alone', () => {
  assert.deepEqual(projectModelToRow({ title: 'Test' }), { title: 'Test' });
  assert.deepEqual(projectModelToRow({ monitorPath: null }), { monitor_path: null });
  assert.deepEqual(mediaFiles('clip.mp4'), ['clip.mp4', 'clip.webp']);
  assert.deepEqual(mediaFiles('screen.webp'), ['screen.webp']);
});

test('allows both monitor exports including full-size gameplay', () => {
  assert.ok(supportedFrame(1280, 800));
  assert.ok(supportedFrame(1920, 1200));
  assert.equal(supportedFrame(1920, 1080), false);
  assert.equal(supportedFrame(), false);
});

test('accepts supported media and enforces separate limits', () => {
  for (const type of ['image/png', 'image/jpeg', 'image/webp']) {
    assert.equal(fileError({ type, size: maxImageBytes }), undefined);
    assert.ok(fileError({ type, size: maxImageBytes + 1 }));
  }
  assert.equal(fileError({ type: 'video/mp4', size: maxVideoBytes }), undefined);
  assert.ok(fileError({ type: 'video/mp4', size: maxVideoBytes + 1 }));
  assert.ok(fileError({ type: 'image/svg+xml', size: 100 }));
  assert.ok(fileError({ type: 'image/jpeg', size: 0 }));
});

test('rejects invalid file contents regardless of MIME type', async () => {
  await assert.rejects(monitorImage(new Blob(['invalid'], { type: 'image/jpeg' })));
  await assert.rejects(monitorVideo(new Blob(['invalid'], { type: 'video/mp4' })));
});

test('fits non-widescreen images inside 1280×800 WebP without stretching', async () => {
  for (const format of ['jpeg', 'png', 'webp'] as const) {
    const input = await sharp({ create: { width: 100, height: 100, channels: 3, background: 'white' } })
      .toFormat(format).toBuffer();
    const image = await monitorImage(new Blob([new Uint8Array(input)]));
    const { width, height, format: output } = await sharp(image).metadata();
    assert.deepEqual([width, height, output], [1280, 800, 'webp']);
    const pixels = await sharp(image).greyscale().raw().toBuffer();
    assert.ok(pixels[200] < 10 && pixels[250] > 245);
  }
});
