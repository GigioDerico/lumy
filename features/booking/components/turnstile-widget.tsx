"use client";
import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: {
          sitekey: string;
          callback: (token: string) => void;
          "expired-callback": () => void;
          "error-callback": () => void;
        },
      ) => string;
    };
  }
}

export function TurnstileWidget({ onToken }: { onToken: (t: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const [status, setStatus] = useState(siteKey ? "loading" : "missing");

  const renderWidget = useCallback(() => {
    if (!siteKey || !window.turnstile || !ref.current || ref.current.dataset.rendered) return;
    ref.current.dataset.rendered = "1";
    window.turnstile.render(ref.current, {
      sitekey: siteKey,
      callback: (token) => {
        setStatus("verified");
        onToken(token);
      },
      "expired-callback": () => {
        setStatus("expired");
        onToken("");
      },
      "error-callback": () => {
        setStatus("error");
        onToken("");
      },
    });
  }, [onToken, siteKey]);

  useEffect(() => {
    if (!siteKey) return;
    const id = setInterval(() => {
      if (window.turnstile) {
        renderWidget();
        clearInterval(id);
      }
    }, 200);
    return () => clearInterval(id);
  }, [renderWidget, siteKey]);

  return (
    <div className="rounded-2xl border border-border bg-card p-4" aria-live="polite">
      <div className="mb-2 text-sm font-semibold">Verificação de segurança</div>
      {status === "missing" ? (
        <p className="text-sm text-destructive">
          A verificação humana não está configurada neste ambiente.
        </p>
      ) : (
        <p className="mb-3 text-xs text-muted-foreground">
          Conclua a verificação abaixo para confirmar o agendamento.
        </p>
      )}
      {siteKey && (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js"
          async
          defer
          onLoad={renderWidget}
          onError={() => {
            setStatus("error");
            onToken("");
          }}
        />
      )}
      <div ref={ref} />
      {status === "error" && <p className="mt-2 text-xs text-destructive">Não foi possível carregar a verificação. Atualize a página.</p>}
      {status === "expired" && <p className="mt-2 text-xs text-destructive">A verificação expirou. Conclua-a novamente.</p>}
    </div>
  );
}
