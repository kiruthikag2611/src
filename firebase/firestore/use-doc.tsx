
'use client';

import {
  doc,
  onSnapshot,
  DocumentReference,
  DocumentData,
  FirestoreError,
  DocumentSnapshot,
} from 'firebase/firestore';
import { useEffect, useState, useMemo } from 'react';
import { useFirestore } from '../provider';
import { errorEmitter } from '../error-emitter';
import { FirestorePermissionError } from '../errors';

interface UseDocOptions<T> {
  initialData?: T;
}

export function useDoc<T>(
  pathOrRef: string | DocumentReference | null,
  options?: UseDocOptions<T>
) {
  const firestore = useFirestore();
  const [data, setData] = useState<T | null>(options?.initialData || null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<FirestoreError | null>(null);

  const memoizedRef = useMemo(() => {
    if (!pathOrRef || !firestore) return null;
    if (typeof pathOrRef === 'string') {
      return doc(firestore, pathOrRef);
    }
    return pathOrRef;
  }, [pathOrRef, firestore]);

  useEffect(() => {
    if (!memoizedRef) {
      setData(null);
      setLoading(false);
      return;
    }

    setLoading(true);

    const unsubscribe = onSnapshot(
      memoizedRef,
      (snapshot: DocumentSnapshot<DocumentData>) => {
        if (snapshot.exists()) {
          const docData = snapshot.data();
          const docId = snapshot.id;
          const newData = { ...docData, id: docId } as T;

          // Deep compare to prevent infinite loops
          setData(currentData => {
            if (JSON.stringify(currentData) === JSON.stringify(newData)) {
              return currentData;
            }
            return newData;
          });

        } else {
          setData(currentData => currentData === null ? null : null);
        }
        setLoading(false);
        setError(null);
      },
      async (err: FirestoreError) => {
        const permissionError = new FirestorePermissionError({
          path: memoizedRef.path,
          operation: 'get',
        });
        errorEmitter.emit('permission-error', permissionError);

        setError(err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [memoizedRef]);

  return { data, loading, error };
}
