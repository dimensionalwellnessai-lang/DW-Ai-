/**
 * Utility for tracking recently visited pages in localStorage
 */

const STORAGE_KEY = 'dw_recent_pages';
const MAX_RECENT_PAGES = 5;
const keyForOwner = (ownerId?: string) => ownerId ? `${STORAGE_KEY}:account:${ownerId}` : `${STORAGE_KEY}:guest`;

export interface RecentPage {
  id: string;
  name: string;
  path: string;
  icon?: string;
  timestamp: number;
}

/**
 * Get recent pages from localStorage
 */
export function getRecentPages(ownerId?: string): RecentPage[] {
  try {
    const stored = localStorage.getItem(keyForOwner(ownerId));
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error('Error reading recent pages:', error);
    return [];
  }
}

/**
 * Add a page to recent pages
 */
export function addRecentPage(page: Omit<RecentPage, 'timestamp'>, ownerId?: string): void {
  try {
    const recent = getRecentPages(ownerId);
    
    // Remove if already exists (to update position)
    const filtered = recent.filter(p => p.path !== page.path);
    
    // Add to front
    const updated: RecentPage[] = [
      { ...page, timestamp: Date.now() },
      ...filtered
    ].slice(0, MAX_RECENT_PAGES);
    
    localStorage.setItem(keyForOwner(ownerId), JSON.stringify(updated));
  } catch (error) {
    console.error('Error saving recent page:', error);
  }
}

/**
 * Clear recent pages
 */
export function clearRecentPages(ownerId?: string): void {
  try {
    localStorage.removeItem(keyForOwner(ownerId));
  } catch (error) {
    console.error('Error clearing recent pages:', error);
  }
}

/**
 * Hook to track page visits automatically
 * Use this in page components to automatically track visits
 */
export function usePageTracking(pageInfo: Omit<RecentPage, 'timestamp'>, ownerId?: string) {
  const shouldTrack = ![
    '/',
    '/login',
    '/signup',
  ].includes(pageInfo.path);

  // Track after a delay to avoid recording bounces
  React.useEffect(() => {
    if (typeof window === 'undefined' || !shouldTrack) return;
    
    const timer = setTimeout(() => {
      addRecentPage(pageInfo, ownerId);
    }, 2000);
    
    return () => clearTimeout(timer);
  }, [pageInfo.path, shouldTrack, ownerId]);
}

// Import React for useEffect
import * as React from 'react';
