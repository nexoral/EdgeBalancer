import fs from 'fs';
import path from 'path';
import { render } from '@testing-library/react';
import { ServiceWorkerRegister } from '@/components/shared/ServiceWorkerRegister';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

describe('PWA configuration', () => {
  it('has a valid manifest.json with 192x192 and 512x512 PNG icons', () => {
    const manifestPath = path.join(PUBLIC_DIR, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));

    expect(manifest.name).toBe('EdgeBalancer');
    expect(manifest.display).toBe('standalone');
    expect(manifest.start_url).toBe('/overview');
    expect(manifest.scope).toBe('/');
    expect(Array.isArray(manifest.shortcuts)).toBe(true);
    expect(manifest.shortcuts.length).toBeGreaterThanOrEqual(3);

    const pngIcons = manifest.icons.filter((i: { type: string }) => i.type === 'image/png');
    const sizes = pngIcons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toContain('192x192');
    expect(sizes).toContain('512x512');

    for (const icon of pngIcons) {
      const filePath = path.join(PUBLIC_DIR, icon.src.replace(/^\//, ''));
      expect(fs.existsSync(filePath)).toBe(true);
    }

    expect(fs.existsSync(path.join(PUBLIC_DIR, 'icons/apple-touch-icon.png'))).toBe(true);
  });

  it('includes sw.js that bypasses /api/ and falls back to /offline', () => {
    const swPath = path.join(PUBLIC_DIR, 'sw.js');
    const swSource = fs.readFileSync(swPath, 'utf-8');

    expect(swSource).toContain("url.pathname.startsWith('/api/')");
    expect(swSource).toContain("const OFFLINE_URL = '/offline'");
  });

  it('registers /sw.js via ServiceWorkerRegister when supported', () => {
    const registerMock = jest.fn().mockResolvedValue({
      addEventListener: jest.fn(),
    });
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: { register: registerMock },
    });

    render(<ServiceWorkerRegister />);

    expect(registerMock).toHaveBeenCalledWith('/sw.js', { scope: '/', updateViaCache: 'none' });
  });
});
