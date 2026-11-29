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

  if (window.sessionStorage) {
    try {
      Object.defineProperty(globalThis, 'sessionStorage', {
        value: window.sessionStorage,
        writable: true,
        configurable: true
      });
    } catch {
      globalThis.sessionStorage = window.sessionStorage;
    }
  }

  window.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}
