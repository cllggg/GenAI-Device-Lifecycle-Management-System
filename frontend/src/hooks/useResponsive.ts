import { useState, useEffect } from 'react';

export type DeviceClass = 'mobile' | 'tablet' | 'desktop';

export interface ResponsiveState {
  width: number;
  height: number;
  deviceClass: DeviceClass;
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  /** 是否支持触控 */
  isTouch: boolean;
}

/**
 * 响应式断点 (与 Tailwind 默认对齐)
 *  - < 768px  mobile
 *  - 768-1024 tablet
 *  - >= 1024 desktop
 */
export function useResponsive(): ResponsiveState {
  const getState = (): Omit<ResponsiveState, 'isTouch'> => {
    const w = typeof window === 'undefined' ? 1280 : window.innerWidth;
    const h = typeof window === 'undefined' ? 800 : window.innerHeight;
    let deviceClass: DeviceClass = 'desktop';
    if (w < 768) deviceClass = 'mobile';
    else if (w < 1024) deviceClass = 'tablet';
    return {
      width: w,
      height: h,
      deviceClass,
      isMobile: deviceClass === 'mobile',
      isTablet: deviceClass === 'tablet',
      isDesktop: deviceClass === 'desktop',
    };
  };

  const [state, setState] = useState(getState);

  useEffect(() => {
    const onResize = () => setState(getState());
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
     
  }, []);

  const isTouch = typeof window !== 'undefined' &&
    ('ontouchstart' in window || (navigator as Navigator).maxTouchPoints > 0);

  return { ...state, isTouch };
}
