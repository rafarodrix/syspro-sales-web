"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { loadPresentationPreference, savePresentationPreference } from "@/app/actions/presentation-preferences";
import { DASHBOARD_PRESENTATION_KEY, normalizePresentationValue } from "@/lib/presentation-preferences";
import { lerPreferenciasDashboard } from "@/lib/dashboard-preferences";
import { PreferenceQueue } from "@/lib/preference-queue";
import { useLocalReportPreference } from "@/lib/use-local-report-preference";

const fila = new PreferenceQueue();
type Active = { identity: string; current: string | null; ready: boolean; changed: boolean; failed: boolean };
type Display = { identity: string; value: string | null };

/** The old device preference remains a fallback, never overwrites server state on read. */
export function usePresentationPreference(userId: string | undefined, key: string | null, legacyKey: string | null, legacyFallbackKey: string | null = null) {
  const [local, saveLocal] = useLocalReportPreference(legacyKey);
  const [fallback] = useLocalReportPreference(legacyFallbackKey);
  const identity = JSON.stringify([userId, key, legacyKey, legacyFallbackKey]);
  const queueKey = JSON.stringify([userId, key]);
  const active = useRef<Active | null>(null);
  const [display, setDisplay] = useState<Display | null>(null);
  const [hydratedIdentity, setHydratedIdentity] = useState<string | null>(null);
  const legacy = key === DASHBOARD_PRESENTATION_KEY && (local !== null || fallback !== null)
    ? JSON.stringify(lerPreferenciasDashboard(local, fallback)) : local;
  const displayed = display?.identity === identity ? display.value : legacy;

  useEffect(() => {
    if (!userId || !key) return;
    const context: Active = { identity, current: null, ready: false, changed: false, failed: false };
    active.current = context;
    void fila.executar(queueKey, async () => {
      // Read the legacy source inside the browser after mount, not during SSR.
      let original: string | null = null;
      try {
        original = legacyKey ? localStorage.getItem(legacyKey) : null;
        const fallback = legacyFallbackKey ? localStorage.getItem(legacyFallbackKey) : null;
        if (key === DASHBOARD_PRESENTATION_KEY && (original !== null || fallback !== null)) {
          original = JSON.stringify(lerPreferenciasDashboard(original, fallback));
        }
      } catch { original = null; }
      const result = await loadPresentationPreference(userId, key, normalizePresentationValue(key, original));
      if (!result.ok) throw Error("Leitura não confirmada");
      context.current = result.valor;
      context.ready = true;
      if (active.current === context) {
        if (!context.changed) setDisplay({ identity, value: result.valor ?? original });
        setHydratedIdentity(identity);
      }
    }).catch(() => {
      context.failed = true;
      if (active.current === context) {
        setHydratedIdentity(identity);
        toast.error("Preferência de apresentação indisponível. Reabra a tela para sincronizar.");
      }
    });
    return () => { if (active.current === context) active.current = null; };
    // Legacy state is read once per identity; explicit edits do not restart migration.
  }, [identity, queueKey, userId, key, legacyKey, legacyFallbackKey]);

  function save(value: string) {
    if (!userId || !key) { saveLocal(value); return; }
    const context = active.current;
    if (context?.identity === identity) context.changed = true;
    const normalized = normalizePresentationValue(key, value);
    if (normalized === null) {
      // Keep a valid local interaction even when its selection exceeds the server contract
      // or contains a historical identity that cannot be authorized for migration.
      setDisplay({ identity, value });
      saveLocal(value);
      toast.error("Preferência disponível nesta sessão, mas fora do limite ou escopo de sincronização.");
      return;
    }
    setDisplay({ identity, value: normalized });
    saveLocal(normalized);
    if (!context || context.identity !== identity || context.failed) {
      toast.error("Preferência alterada nesta sessão, mas não sincronizada. Reabra a tela para recuperar a versão salva.");
      return;
    }
    context.changed = true;
    void fila.executar(queueKey, async () => {
      try {
        if (!context.ready || context.failed) return;
        if (context.current === normalized) return;
        const result = await savePresentationPreference(userId, key, normalized, context.current);
        if (!result.ok) {
          context.failed = true;
          if (active.current === context) toast.error(result.conflito ? "Preferência alterada em outro dispositivo. Reabra a tela para recuperar a versão salva." : "Preferência não sincronizada. Reabra a tela para tentar novamente.");
          return;
        }
        context.current = result.valor;
      } catch {
        context.failed = true;
        if (active.current === context) toast.error("Preferência não sincronizada. Reabra a tela para tentar novamente.");
      }
    });
  }

  return [displayed, save, !userId || !key || hydratedIdentity === identity] as const;
}
