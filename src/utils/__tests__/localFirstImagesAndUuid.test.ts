import { beforeEach, describe, expect, it, vi } from 'vitest';

const filesMap = new Map<string, { data: string; size: number }>();

vi.mock('@capacitor/core', () => ({
  Capacitor: {
    isNativePlatform: () => true,
    convertFileSrc: (uri: string) => `capacitor://localhost/_capacitor_file_${uri}`
  }
}));

vi.mock('@capacitor/filesystem', () => ({
  Directory: { Data: 'DATA' },
  Filesystem: {
    mkdir: vi.fn(async () => undefined),
    writeFile: vi.fn(async (opts: { path: string; data: string }) => {
      const approxBytes = Math.max(1, Math.floor((opts.data.length * 3) / 4));
      filesMap.set(opts.path, { data: opts.data, size: approxBytes });
      return { uri: `file:///data/${opts.path}` };
    }),
    readFile: vi.fn(async (opts: { path: string }) => {
      const hit = filesMap.get(opts.path);
      if (!hit) throw new Error('File not found');
      return { data: hit.data };
    }),
    stat: vi.fn(async (opts: { path: string }) => {
      const hit = filesMap.get(opts.path);
      if (!hit) throw new Error('File not found');
      return { size: hit.size, type: 'file' };
    }),
    readdir: vi.fn(async (opts: { path: string }) => {
      const prefix = `${opts.path}/`;
      const files: Array<{ name: string; size: number; type: string }> = [];
      for (const [k, v] of filesMap.entries()) {
        if (k.startsWith(prefix)) {
          files.push({ name: k.slice(prefix.length), size: v.size, type: 'file' });
        }
      }
      if (files.length === 0) throw new Error('Directory empty or missing');
      return { files };
    }),
    getUri: vi.fn(async (opts: { path: string }) => ({ uri: `file:///data/${opts.path}` })),
    deleteFile: vi.fn(async (opts: { path: string }) => {
      filesMap.delete(opts.path);
    })
  }
}));

import {
  downloadAllImagesOffline,
  getAppImageFilesystemStats,
  loadLocalImageDataUrlFromDirectoryData,
  migrateExistingLocalImagesToDirectoryData,
  saveLocalDataUrlToDirectoryData,
  type OfflineImageDownloadProgress
} from '../capacitorProductImageFilesystem';
import { generateProductUuid } from '../sqliteDb';
import { isSyntheticOrDemoProduct } from '../defaultProductsCleanup';

const SAMPLE_JPEG_DATA_URL = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';

describe('Local-first Directory.Data images & UUID conflict safety', () => {
  beforeEach(() => {
    filesMap.clear();
    vi.restoreAllMocks();
  });

  it('generates unique valid UUIDs that are never flagged as demo products', () => {
    const id1 = generateProductUuid();
    const id2 = generateProductUuid();
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(id1).toMatch(uuidRegex);
    expect(id2).toMatch(uuidRegex);
    expect(id1).not.toBe(id2);
    expect(isSyntheticOrDemoProduct({ id: id1, name: 'زيت العود' } as any)).toBe(false);
  });

  it('saves and reads back inline Base64 images directly in Directory.Data offline', async () => {
    const prodId = generateProductUuid();
    const saved = await saveLocalDataUrlToDirectoryData('product', prodId, SAMPLE_JPEG_DATA_URL);
    expect(saved).not.toBeNull();
    expect(saved!.localPath).toBe(`images/${prodId}.jpg`);
    expect(filesMap.has(`images/${prodId}.jpg`)).toBe(true);

    const readBack = await loadLocalImageDataUrlFromDirectoryData(saved!.localPath);
    expect(readBack).toBe(SAMPLE_JPEG_DATA_URL);
  });

  it('migrates existing inline Base64 product and category images and reports real Directory.Data stats', async () => {
    const mig = await migrateExistingLocalImagesToDirectoryData(
      [
        { id: 'p-1', image: SAMPLE_JPEG_DATA_URL },
        { id: 'p-2', image: SAMPLE_JPEG_DATA_URL }
      ],
      [{ id: 'cat-1', image: SAMPLE_JPEG_DATA_URL }]
    );

    expect(mig.migratedProducts).toBe(2);
    expect(mig.migratedCategories).toBe(1);
    expect(mig.failed).toBe(0);
    expect(mig.updatedProductPaths['p-1']).toBe('images/p-1.jpg');
    expect(mig.updatedCategoryPaths['cat-1']).toBe('categories/cat-1.jpg');

    // Second pass skips all already-migrated files
    const secondMig = await migrateExistingLocalImagesToDirectoryData(
      [{ id: 'p-1', image: SAMPLE_JPEG_DATA_URL }],
      [{ id: 'cat-1', image: SAMPLE_JPEG_DATA_URL }]
    );
    expect(secondMig.migratedProducts).toBe(0);
    expect(secondMig.migratedCategories).toBe(0);
    expect(secondMig.skipped).toBe(2);

    const stats = await getAppImageFilesystemStats();
    expect(stats.source).toBe('directory_data_scan');
    expect(stats.productCount).toBe(2);
    expect(stats.categoryCount).toBe(1);
    expect(stats.count).toBe(3);
    expect(stats.totalSizeBytes).toBeGreaterThan(0);
  });

  it('downloadAllImagesOffline skips existing files, migrates local Base64, reports progress and errors', async () => {
    // Pre-populate p-existing on disk
    await saveLocalDataUrlToDirectoryData('product', 'p-existing', SAMPLE_JPEG_DATA_URL);

    // Mock fetch to fail for one missing remote URL
    globalThis.fetch = vi.fn(async () => new Response('Not Found', { status: 404 })) as any;

    const progressEvents: OfflineImageDownloadProgress[] = [];
    const res = await downloadAllImagesOffline(
      [
        { id: 'p-existing', name: 'موجود', image: SAMPLE_JPEG_DATA_URL },
        { id: 'p-local', name: 'محلي', image: SAMPLE_JPEG_DATA_URL },
        {
          id: 'p-missing',
          name: 'ناقص',
          imageUrl: 'https://res.cloudinary.com/demo/image/upload/missing.jpg'
        }
      ],
      [{ id: 'cat-oils', name: 'زيوت', image: SAMPLE_JPEG_DATA_URL }],
      {
        onProgress: (p) => progressEvents.push(p)
      }
    );

    expect(res.skippedCount).toBe(1);
    expect(res.migratedCount).toBe(2); // p-local + cat-oils
    expect(res.failedCount).toBe(1); // p-missing
    expect(res.errors.length).toBe(1);
    expect(progressEvents.length).toBe(4);
    expect(progressEvents[progressEvents.length - 1].processedCount).toBe(4);
  });
});
