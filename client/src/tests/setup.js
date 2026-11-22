import '@testing-library/jest-dom';
import React from 'react';

// Ensure React is available globally for JSX runtime in Vitest jsdom
globalThis.React = React;

if (typeof window !== 'undefined') {
  if (window.localStorage) {
    try {
      Object.defineProperty(globalThis, 'localStorage', {
        value: window.localStorage,
        writable: true,
        configurable: true
      });
    } catch {
      globalThis.localStorage = window.localStorage;
    }
  }

  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
