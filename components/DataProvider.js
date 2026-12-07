"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { MotionConfig } from "motion/react";
import { sampleYear } from "@/lib/sample";

// Memory only: no localStorage, no cookies, no server. A reload wipes everything.
const DataContext = createContext(null);

export function DataProvider({ children }) {
  const [statements, setStatements] = useState([]); // [{ id, label, txns, holder }]
  const [sample, setSample] = useState(false);
  const [self, setSelf] = useState([]); // names the user marked "This is me"

  const loadSample = useCallback(() => {
    setStatements([]);
    setSelf([]);
    setSample(true);
  }, []);

  const addStatement = useCallback((result, label) => {
    setSample(false);
    setStatements((prev) => [...prev, { id: `${Date.now()}-${prev.length}`, label, txns: result.txns, holder: result.holder }]);
  }, []);

  const removeStatement = useCallback((id) => setStatements((prev) => prev.filter((s) => s.id !== id)), []);

  const toggleSelf = useCallback((name) => setSelf((prev) => (prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name])), []);

  const clear = useCallback(() => {
    setStatements([]);
    setSelf([]);
    setSample(false);
  }, []);

  const data = useMemo(() => {
    if (sample) return { txns: sampleYear(), source: "sample", holders: [], files: 0 };
    if (!statements.length) return null;
    // merge accounts; drop exact duplicates (overlapping statements of the same account)
    const seen = new Set();
    const txns = [];
    for (const st of statements) {
      for (const t of st.txns) {
        const key = `${t.date}|${t.type}|${t.amount}|${t.memo}`;
        if (seen.has(key)) continue;
        seen.add(key);
        txns.push(t);
      }
    }
    txns.sort((a, b) => a.date.localeCompare(b.date));
    return { txns, source: "statement", holders: statements.map((s) => s.holder).filter(Boolean), files: statements.length };
  }, [sample, statements]);

  const value = useMemo(
    () => ({ data, statements, self, loadSample, addStatement, removeStatement, toggleSelf, clear }),
    [data, statements, self, loadSample, addStatement, removeStatement, toggleSelf, clear],
  );
  return (
    <MotionConfig reducedMotion="user">
      <DataContext.Provider value={value}>{children}</DataContext.Provider>
    </MotionConfig>
  );
}

export const useData = () => useContext(DataContext);
