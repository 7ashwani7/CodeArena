import '@testing-library/jest-dom';
import React from 'react';

// Ensure React is available globally for JSX runtime in Vitest jsdom
globalThis.React = React;

if (typeof window !== 'undefined') {
  const hasWorkingStorage = (storage) =>
    storage &&
    typeof storage.getItem === 'function' &&
    typeof storage.setItem === 'function' &&
    typeof storage.removeItem === 'function' &&
    typeof storage.clear === 'function';

  if (!hasWorkingStorage(window.localStorage)) {
    const createMemoryStorage = () => {
      const store = new Map();
      return {
        get length() {
          return store.size;
        },
        key(index) {
          return Array.from(store.keys())[index] ?? null;
        },
        getItem(key) {
          const k = String(key);
          return store.has(k) ? store.get(k) : null;
        },
        setItem(key, value) {
          store.set(String(key), String(value));
        },
        removeItem(key) {
          store.delete(String(key));
        },
        clear() {
          store.clear();
        }
      };
    };

    const memoryStorage = createMemoryStorage();
    Object.defineProperty(window, 'localStorage', {
      value: memoryStorage,
      writable: true,
      configurable: true
    });
  }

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
