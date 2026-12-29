import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import {
  clearCloudinaryConfigCache,
  enforceCloudinaryJpg800Transform,
  sanitizeCloudinaryPublicId,
  uploadAnyProductImageSafe,
  uploadProductImageToCloudinary
} from '../cloudinaryUpload';
import {
  getCanonicalCloudinaryUrl,
  optimizeCloudinaryThumbnailUrl,
  resolveCloudinaryImageUrl
} from '../productImages';
import * as imageUtils from '../imageUtils';
import { sanitizeCloudinaryPublicId as serverSanitizeCloudinaryPublicId } from '../../../server/cloudinaryRouter';

// Minimal valid 1x1 JPEG data URL
const TINY_JPEG_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==';

describe('Cloudinary root-cause upload & URL fixes', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearCloudinaryConfigCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('maps client and server public_ids to kadi_pos/{id}/img_N or thumb with zero slot_ prefixes', () => {
    const cases: Array<[string, string]> = [
      ['slot_1', 'img_1'],
      ['box', 'img_1'],
      ['img_1', 'img_1'],
      ['slot_2', 'img_2'],
      ['secondary', 'img_2'],
      ['imageProduct', 'img_2'],
      ['slot_3', 'img_3'],
      ['tertiary', 'img_3'],
      ['imageUsage', 'img_3'],
      ['extra_4', 'img_4'],
      ['extra_5', 'img_5'],
      ['img_6', 'img_6'],
      ['category_thumb', 'thumb']
    ];

    for (const [slot, expectedLeaf] of cases) {
      const clientId = sanitizeCloudinaryPublicId('6111234', 'prod-abc_1', slot);
      const serverId = serverSanitizeCloudinaryPublicId('6111234', 'prod-abc_1', slot);
      expect(clientId).toBe(`kadi_pos/prod-abc_1/${expectedLeaf}`);
      expect(serverId).toBe(`kadi_pos/prod-abc_1/${expectedLeaf}`);
      expect(clientId).not.toMatch(/slot_|publish_slot/i);
      expect(serverId).not.toMatch(/slot_|publish_slot/i);
    }
  });

  it('strips stacked transforms, upgrades http:// to https://, removes double slashes, and preserves query/hash', () => {
    const messy =
      'http://res.cloudinary.com/jrrehjj6/image/upload//c_limit,w_320,h_320,q_auto,f_auto/c_fill,w_500/v1798383515/kadi_pos/prod_1/img_1.jpg?v=42#top';

    expect(resolveCloudinaryImageUrl(messy)).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload//c_limit,w_320,h_320,q_auto,f_auto/c_fill,w_500/v1798383515/kadi_pos/prod_1/img_1.jpg?v=42#top'
    );
    expect(getCanonicalCloudinaryUrl(messy)).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1798383515/kadi_pos/prod_1/img_1.jpg?v=42#top'
    );
    expect(optimizeCloudinaryThumbnailUrl(messy, 400)).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/c_limit,w_400,h_400,q_auto,f_auto/v1798383515/kadi_pos/prod_1/img_1.jpg?v=42#top'
    );
    expect(enforceCloudinaryJpg800Transform(messy)).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/c_limit,w_800,h_800,q_auto,f_auto/v1798383515/kadi_pos/prod_1/img_1.jpg?v=42#top'
    );
  });

  it('never sends overwrite, invalidate, or folder alongside kadi_pos/ public_id on unsigned upload and retries uniquely on conflict', async () => {
    vi.spyOn(imageUtils, 'prepareImageForCloudinary800x800').mockResolvedValueOnce({
      dataUrl: TINY_JPEG_DATA_URL,
      blob: new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' }),
      byteLength: 4,
      mimeType: 'image/jpeg',
      width: 1,
      height: 1,
      detectedType: 'JPG',
      convertedFromHeic: false
    });

    const calls: Array<{ url: string; form: FormData }> = [];
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/cloudinary/config')) {
        return new Response(
          JSON.stringify({
            configured: false,
            cloudName: 'jrrehjj6',
            uploadPreset: 'kadi-pos-upload',
            folder: 'kadi-pos'
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      const form = init?.body as FormData;
      calls.push({ url, form });

      if (calls.length === 1) {
        return new Response(
          JSON.stringify({ error: { message: 'Resource already exists' } }),
          { status: 400, headers: { 'content-type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({
          secure_url:
            'http://res.cloudinary.com/jrrehjj6/image/upload/v1799000000/kadi_pos/prod42/img_1_retry.jpg',
          public_id: 'kadi_pos/prod42/img_1_retry'
        }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }) as typeof fetch;

    const result = await uploadProductImageToCloudinary({
      fileOrDataUrl: TINY_JPEG_DATA_URL,
      productId: 'prod42',
      slotSuffix: 'img_1',
      overwrite: true,
      invalidate: true,
      cloudNameOverride: 'jrrehjj6',
      uploadPresetOverride: 'kadi-pos-upload',
      folderOverride: 'kadi-pos'
    });

    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.url).toBe('https://api.cloudinary.com/v1_1/jrrehjj6/image/upload');
      expect(call.form.get('overwrite')).toBeNull();
      expect(call.form.get('invalidate')).toBeNull();
      expect(call.form.get('folder')).toBeNull();
      const uploadedFile = call.form.get('file') as File;
      expect(uploadedFile.name).not.toContain('/');
    }
    expect(calls[0].form.get('public_id')).toBe('kadi_pos/prod42/img_1');
    expect(String(calls[1].form.get('public_id'))).toMatch(/^kadi_pos\/prod42\/img_1_\d+_\d+$/);
    expect(result.image_url).toBe(
      'https://res.cloudinary.com/jrrehjj6/image/upload/v1799000000/kadi_pos/prod42/img_1_retry.jpg'
    );
  });

  it('uploadAnyProductImageSafe omits folder for kadi_pos/, strips slashes in filename, and surfaces uploadError on failure', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let capturedForm: FormData | null = null;

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('/api/cloudinary/config')) {
        return new Response(
          JSON.stringify({
            configured: false,
            cloudName: 'jrrehjj6',
            uploadPreset: 'kadi-pos-upload',
            folder: 'kadi-pos'
          }),
          { status: 200, headers: { 'content-type': 'application/json' } }
        );
      }
      capturedForm = init?.body as FormData;
      return new Response(
        JSON.stringify({ error: { message: 'Upload preset not found' } }),
        { status: 400, headers: { 'content-type': 'application/json' } }
      );
    }) as typeof fetch;

    const result = await uploadAnyProductImageSafe({
      fileOrDataUrl: TINY_JPEG_DATA_URL,
      productId: 'prod99',
      slotSuffix: 'extra_4',
      cloudNameOverride: 'jrrehjj6',
      uploadPresetOverride: 'kadi-pos-upload',
      folderOverride: 'kadi-pos'
    });

    expect(capturedForm).not.toBeNull();
    expect(capturedForm!.get('public_id')).toBe('kadi_pos/prod99/img_4');
    expect(capturedForm!.get('folder')).toBeNull();
    expect(capturedForm!.get('overwrite')).toBeNull();
    expect(capturedForm!.get('invalidate')).toBeNull();
    const fileEntry = capturedForm!.get('file') as File;
    expect(fileEntry.name).toBe('img_4.jpg');
    expect(result.uploadedToCloud).toBe(false);
    expect(result.uploadError).toContain('Upload preset not found');
    expect(warnSpy).toHaveBeenCalled();
  });
});
