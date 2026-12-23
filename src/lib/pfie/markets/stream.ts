import {
  createMarketWebSocketSubscription,
  nextWebSocketReconnectDelay,
  parseOrderBook,
  POLYMARKET_MARKET_WS_URL,
} from "./polymarket";
import type { PolymarketOrderBookSnapshot } from "./types";

interface SocketLike {
  readyState: number;
  send(data: string): void;
  close(): void;
  addEventListener(
    type: "open" | "close" | "error" | "message",
    listener: (event: Event) => void,
  ): void;
}

export interface PolymarketStreamOptions {
  assetIds: readonly string[];
  onBook: (book: PolymarketOrderBookSnapshot) => void;
  onRefreshRequired?: (assetId: string) => void;
  onError?: (error: Error) => void;
  socketFactory?: (url: string) => SocketLike;
}

/**
 * Persistent-worker adapter only. Do not start this inside a Vercel request handler:
 * serverless invocations are not durable WebSocket workers. Cron ingestion uses CLOB REST
 * snapshots; a long-running worker can opt into this adapter when a durable host exists.
 */
export function startPolymarketMarketStream(options: PolymarketStreamOptions): () => void {
  const subscribeMessage = createMarketWebSocketSubscription(options.assetIds);
  const socketFactory = options.socketFactory ?? ((url) => new WebSocket(url));
  let socket: SocketLike | null = null;
  let stopped = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectAttempt = 0;
  let reconnectScheduled = false;

  const clearTimers = () => {
    if (reconnectTimer) clearTimeout(reconnectTimer);
    if (heartbeatTimer) clearInterval(heartbeatTimer);
    reconnectTimer = null;
    heartbeatTimer = null;
  };

  const scheduleReconnect = () => {
    if (stopped || reconnectScheduled) return;
    reconnectScheduled = true;
    clearTimers();
    socket?.close();
    const delay = nextWebSocketReconnectDelay(reconnectAttempt);
    reconnectAttempt += 1;
    reconnectTimer = setTimeout(() => {
      reconnectScheduled = false;
      connect();
    }, delay);
  };

  const connect = () => {
    if (stopped) return;
    try {
      socket = socketFactory(POLYMARKET_MARKET_WS_URL);
      socket.addEventListener("open", () => {
        if (!socket || stopped) return;
        socket.send(subscribeMessage);
        heartbeatTimer = setInterval(() => {
          if (socket?.readyState === 1) socket.send("PING");
        }, 10_000);
      });
      socket.addEventListener("message", (event) => {
        if (typeof (event as MessageEvent).data !== "string") return;
        let payload: unknown;
        try {
          payload = JSON.parse((event as MessageEvent<string>).data) as unknown;
        } catch {
          return;
        }
        const messages = Array.isArray(payload) ? payload : [payload];
        for (const message of messages) {
          if (!message || typeof message !== "object") continue;
          const item = message as Record<string, unknown>;
          if (item["event_type"] === "book") {
            const book = parseOrderBook(item);
            if (book) options.onBook(book);
          } else if (item["event_type"] === "price_change") {
            const changes = Array.isArray(item["price_changes"]) ? item["price_changes"] : [item];
            for (const change of changes) {
              if (!change || typeof change !== "object") continue;
              const assetId = (change as Record<string, unknown>)["asset_id"];
              if (typeof assetId === "string") options.onRefreshRequired?.(assetId);
            }
          }
        }
      });
      socket.addEventListener("error", () => {
        options.onError?.(new Error("Polymarket market WebSocket error"));
        scheduleReconnect();
      });
      socket.addEventListener("close", () => scheduleReconnect());
    } catch (error) {
      options.onError?.(error instanceof Error ? error : new Error("WebSocket connection failed"));
      scheduleReconnect();
    }
  };

  connect();
  return () => {
    stopped = true;
    clearTimers();
    if (reconnectTimer) clearTimeout(reconnectTimer);
    socket?.close();
    socket = null;
  };
}
