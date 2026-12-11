import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { LearningStreak } from '../types';
import { recordDailyPracticeUpdate } from './streak';

/**
 * Records today's practice session in Firestore `learningStreaks/{userId}` with minimal quota writes.
 */
export async function syncLearnerDailyPractice(
  userId: string,
  fallbackDates: string[] = []
): Promise<LearningStreak | null> {
  if (!userId) return null;
  const docPath = `learningStreaks/${userId}`;
  const docRef = doc(db, 'learningStreaks', userId);
  try {
    const snap = await getDoc(docRef);
    const existing = snap.exists() ? (snap.data() as LearningStreak) : null;
    const { changed, payload } = recordDailyPracticeUpdate(existing, userId, fallbackDates);
    if (!changed && existing) {
      return existing;
    }
    if (!snap.exists()) {
      await setDoc(docRef, {
        ...payload,
        updatedAt: serverTimestamp()
      });
    } else {
      await updateDoc(docRef, {
        currentStreak: payload.currentStreak,
        longestStreak: payload.longestStreak,
        lastPracticeDate: payload.lastPracticeDate,
        totalPracticeDays: payload.totalPracticeDays,
        recentActiveDates: payload.recentActiveDates,
        updatedAt: serverTimestamp()
      });
    }
    return payload;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}
