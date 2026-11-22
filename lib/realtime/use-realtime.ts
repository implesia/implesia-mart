"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import {
  getRealtimeClient,
  type RealtimeConnectionState,
  type RealtimeEnvelope,
  type RealtimeScope,
} from "@/lib/realtime/ws-client";

export function useRealtimeConnection(
  scope: RealtimeScope,
  enabled: boolean,
): {
  state: RealtimeConnectionState;
  send: (frame: Record<string, unknown>) => void;
  subscribeConversation: (conversationId: string) => void;
  unsubscribeConversation: (conversationId: string) => void;
  reconnect: () => void;
} {
  const [state, setState] = useState<RealtimeConnectionState>("fallback_polling");

  useEffect(() => {
    if (!enabled) return;
    const client = getRealtimeClient(scope);
    const unsubState = client.onStateChange(setState);
    const release = client.acquire();
    return () => {
      unsubState();
      release();
    };
  }, [scope, enabled]);

  const send = useCallback(
    (frame: Record<string, unknown>) => {
      if (!enabled) return;
      getRealtimeClient(scope).send(frame);
    },
    [scope, enabled],
  );

  const subscribeConversation = useCallback(
    (conversationId: string) => {
      if (!enabled) return;
      getRealtimeClient(scope).subscribeConversation(conversationId);
    },
    [scope, enabled],
  );

  const unsubscribeConversation = useCallback(
    (conversationId: string) => {
      if (!enabled) return;
      getRealtimeClient(scope).unsubscribeConversation(conversationId);
    },
    [scope, enabled],
  );

  const reconnect = useCallback(() => {
    if (!enabled) return;
    getRealtimeClient(scope).reconnect();
  }, [scope, enabled]);

  return {
    state: enabled ? state : "fallback_polling",
    send,
    subscribeConversation,
    unsubscribeConversation,
    reconnect,
  };
}

export function useRealtimeEvent(
  scope: RealtimeScope,
  eventType: string,
  handler: (envelope: RealtimeEnvelope) => void,
  enabled = true,
): void {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  }, [handler]);

  useEffect(() => {
    if (!enabled) return;
    const client = getRealtimeClient(scope);
    const unsub = client.on(eventType, (envelope) => {
      handlerRef.current(envelope);
    });
    const release = client.acquire();
    return () => {
      unsub();
      release();
    };
  }, [scope, eventType, enabled]);
}
