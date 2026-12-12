import { doc, getDoc, onSnapshot, setDoc, Unsubscribe } from 'firebase/firestore';
import { createDefaultWorkspace } from '../data/assets';
import { db } from '../lib/firebase';
import { UserWorkspaceData } from '../types/trading';

const USERS_COLLECTION = 'users';

/**
 * Recursively removes `undefined` object properties so Firestore setDoc()
 * never fails with "Unsupported field value: undefined".
 */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        clean[k] = stripUndefined(v);
      }
    }
    return clean as T;
  }
  return value;
}

function normalizeWorkspace(
  raw: Partial<UserWorkspaceData>,
  uid: string,
  email: string,
  displayName: string
): UserWorkspaceData {
  const defaults = createDefaultWorkspace(uid, email, displayName);
  return {
    ...defaults,
    ...raw,
    uid,
    email: raw.email || email,
    displayName: raw.displayName || displayName,
    portfolio: {
      ...defaults.portfolio,
      ...(raw.portfolio ?? {}),
      holdings: raw.portfolio?.holdings ?? defaults.portfolio.holdings,
      tradeHistory: raw.portfolio?.tradeHistory ?? defaults.portfolio.tradeHistory,
    },
    preferences: {
      ...defaults.preferences,
      ...(raw.preferences ?? {}),
      analyticsMetrics: {
        ...defaults.preferences.analyticsMetrics,
        ...(raw.preferences?.analyticsMetrics ?? {}),
      },
    },
    watchlist: raw.watchlist ?? defaults.watchlist,
    indicators: raw.indicators ?? defaults.indicators,
    strategies: raw.strategies ?? defaults.strategies,
    updatedAt: raw.updatedAt ?? Date.now(),
  };
}

/**
 * Loads the authenticated user's persisted workspace from Cloud Firestore,
 * creating a fresh default document on first sign-in.
 */
export async function loadOrCreateWorkspace(
  uid: string,
  email: string,
  displayName: string
): Promise<UserWorkspaceData> {
  if (!db) {
    throw new Error('Firebase Firestore is not initialized.');
  }

  const ref = doc(db, USERS_COLLECTION, uid);
  const snap = await getDoc(ref);

  if (snap.exists()) {
    return normalizeWorkspace(
      snap.data() as Partial<UserWorkspaceData>,
      uid,
      email,
      displayName
    );
  }

  const initial = createDefaultWorkspace(uid, email, displayName);
  await setDoc(ref, stripUndefined(initial));
  return initial;
}

/**
 * Persists updated workspace state (watchlist, portfolio, indicators,
 * strategies, preferences) to Firestore for cross-session & cross-device sync.
 */
export async function persistUserWorkspace(
  uid: string,
  workspace: UserWorkspaceData
): Promise<void> {
  if (!db) return;
  const ref = doc(db, USERS_COLLECTION, uid);
  await setDoc(
    ref,
    stripUndefined({ ...workspace, updatedAt: Date.now() }),
    { merge: true }
  );
}

/**
 * Subscribes to live Firestore changes so edits on another device/tab sync immediately.
 */
export function subscribeToWorkspace(
  uid: string,
  email: string,
  displayName: string,
  onUpdate: (data: UserWorkspaceData) => void,
  onError: (err: Error) => void
): Unsubscribe {
  if (!db) {
    return () => {};
  }
  const ref = doc(db, USERS_COLLECTION, uid);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onUpdate(
          normalizeWorkspace(
            snap.data() as Partial<UserWorkspaceData>,
            uid,
            email,
            displayName
          )
        );
      }
    },
    (error) => onError(error)
  );
}
