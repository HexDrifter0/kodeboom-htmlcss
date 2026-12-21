import { describe, expect, it } from 'vitest';
import h from '../public/_headers?raw';

const blocks = h.split(/\n(?=\/)/);
const main = blocks.find((b) => b.startsWith('/*'))!;
const frame = blocks.find((b) => b.startsWith('/preview.html'))!;

describe('_headers', () => {
  it('main CSP is strict, no unsafe', () => {
    const csp = main.match(/Content-Security-Policy: (.+)/)![1];
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toContain('unsafe');
  });
  it('main page may frame only itself', () => {
    expect(main).toContain("frame-src 'self'");
    expect(main).not.toContain('worker-src');
  });
  it('preview frame: no unsafe scripts, inline styles allowed, framed only by us', () => {
    expect(frame).toContain('! Content-Security-Policy');
    const csp = frame.match(/^  Content-Security-Policy: (.+)/m)![1];
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'unsafe-inline'");
    expect(csp).toContain("frame-ancestors 'self'");
    expect(csp).not.toMatch(/unsafe-eval|connect-src/);
  });
  it('core security headers', () => {
    for (const k of ['Strict-Transport-Security', 'X-Content-Type-Options', 'Referrer-Policy', 'Permissions-Policy', 'X-Frame-Options']) expect(main).toContain(k);
  });
});
