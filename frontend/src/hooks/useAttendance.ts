'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api from '@/lib/api';
import { AttendanceData, AttendanceStatus } from '@/types';
import { SaveStatus } from '@/components/SaveIndicator';

export function useAttendance(subjectId: string) {
  const [data, setData] = useState<AttendanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const pendingRecords = useRef<Map<string, { student_id: string; status: AttendanceStatus; note?: string | null }>>(new Map());
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/subjects/${subjectId}/attendance`);
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [subjectId]);

  useEffect(() => {
    load();
  }, [load]);

  const scheduleHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setStatus('idle'), 2500);
  }, []);

  const flushForSession = useCallback(
    async (sessionId: string) => {
      if (pendingRecords.current.size === 0) return;

      const records = Array.from(pendingRecords.current.values());
      pendingRecords.current.clear();

      setStatus('saving');
      try {
        const res = await api.post(`/attendance/sessions/${sessionId}/records/batch`, { records });
        setSavedAt(res.data.saved_at);
        setStatus('saved');
        scheduleHide();
      } catch {
        setStatus('error');
      }
    },
    [scheduleHide]
  );

  const setRecord = useCallback(
    (sessionId: string, studentId: string, newStatus: AttendanceStatus) => {
      // Actualización optimista de la UI
      setData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          sessions: prev.sessions.map((s) => {
            if (s.id !== sessionId) return s;
            return {
              ...s,
              records: {
                ...s.records,
                [studentId]: { status: newStatus },
              },
            };
          }),
        };
      });

      pendingRecords.current.set(studentId, { student_id: studentId, status: newStatus });

      setStatus('pending');
      if (debounce.current) clearTimeout(debounce.current);
      debounce.current = setTimeout(() => flushForSession(sessionId), 800);
    },
    [flushForSession]
  );

  const createSession = async (date: string, topic?: string) => {
    const res = await api.post(`/subjects/${subjectId}/attendance/sessions`, { date, topic });
    const newSession = res.data.session;
    setData((prev) => {
      if (!prev) return prev;
      const exists = prev.sessions.some((s) => s.id === newSession.id);
      if (exists) {
        return {
          ...prev,
          sessions: prev.sessions.map((s) => (s.id === newSession.id ? newSession : s)),
        };
      }
      return {
        ...prev,
        sessions: [newSession, ...prev.sessions],
      };
    });
    return newSession;
  };

  const deleteSession = async (sessionId: string) => {
    await api.delete(`/attendance/sessions/${sessionId}`);
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        sessions: prev.sessions.filter((s) => s.id !== sessionId),
      };
    });
  };

  return { data, loading, status, savedAt, setRecord, createSession, deleteSession, reload: load };
}
