import { useEffect } from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';

let fontLoadPromise: Promise<void> | null = null;

async function registerFontFace(
  family: string,
  publicPath: string,
): Promise<void> {
  try {
    const face = new FontFace(family, `url("${staticFile(publicPath)}")`, {
      style: 'normal',
      weight: '400',
    });
    const loaded = await face.load();
    document.fonts.add(loaded);
  } catch {
    // 缺失本地字体文件时静默回退到系统字体，确保开源模板零硬依赖
  }
}

async function injectLocalStylesheet(publicPath: string): Promise<void> {
  try {
    const url = staticFile(publicPath);
    const head = await fetch(url, { method: 'HEAD' });
    if (!head.ok) return;
    if (document.querySelector(`link[data-rolling-font="${publicPath}"]`)) {
      return;
    }
    await new Promise<void>((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = url;
      link.dataset.rollingFont = publicPath;
      link.onload = () => resolve();
      link.onerror = () => resolve();
      document.head.appendChild(link);
    });
  } catch {
    // 静默回退
  }
}

export function loadHandwritingFonts(): Promise<void> {
  if (typeof window === 'undefined' || typeof FontFace === 'undefined') {
    return Promise.resolve();
  }
  if (!fontLoadPromise) {
    fontLoadPromise = Promise.all([
      registerFontFace('RollingJpHand', 'fonts/Yomogi-Regular.ttf'),
      registerFontFace('RollingZhBrush', 'fonts/LongCang-Regular.ttf'),
      injectLocalStylesheet('fonts/yozai/Yozai-Regular/result.css'),
      injectLocalStylesheet('fonts/zcool-kuaile/400.css'),
      injectLocalStylesheet('fonts/lxgw-wenkai/lxgwwenkai-regular.css'),
    ])
      .then(() => document.fonts.ready.then(() => undefined))
      .catch(() => undefined);
  }
  return fontLoadPromise;
}

export function useHandwritingFonts(sampleText?: string): void {
  useEffect(() => {
    const handle = delayRender('Loading local handwriting fonts');
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        continueRender(handle);
      }
    };

    loadHandwritingFonts()
      .then(async () => {
        if (
          sampleText &&
          typeof document !== 'undefined' &&
          document.fonts &&
          typeof document.fonts.load === 'function'
        ) {
          await Promise.allSettled([
            document.fonts.load('400 48px "Yozai"', sampleText),
            document.fonts.load('400 48px "ZCOOL KuaiLe"', sampleText),
            document.fonts.load('400 48px "LXGW WenKai"', sampleText),
          ]);
        }
      })
      .finally(finish);

    return finish;
  }, [sampleText]);
}
