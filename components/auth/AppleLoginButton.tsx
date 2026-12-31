"use client";

import { queuePushInviteAfterLogin } from "@/components/layout/pushInvite";
import { trackSuccessfulAuth } from "@/lib/google-analytics";
import { trackAuthStart } from "@/lib/site-analytics";
import Script from "next/script";
import { useTransition } from "react";
import { toast } from "sonner";
import { serverAppleLogin, createSession } from "@/app/actions/auth";
import { getStoredPlanSelection } from "@/lib/membership-storage";

interface AppleLoginButtonProps {
  lang: string;
  onSuccess?: (email: string, nextStep: string | null) => void;
}

const APPLE_SCRIPT_SRC = "https://appleid.cdn-apple.com/appleauth/static/jsapi/appleid/1/en_US/appleid.auth.js";
const APPLE_CLIENT_ID = process.env.NEXT_PUBLIC_APPLE_CLIENT_ID?.trim();
const APPLE_REDIRECT_URI = process.env.NEXT_PUBLIC_APPLE_REDIRECT_URI?.trim();

function isValidAppleReturnUrl(value: string, origin: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === origin &&
      !value.includes("#") && !url.username && !url.password;
  } catch {
    return false;
  }
}

export default function AppleLoginButton({ lang, onSuccess }: AppleLoginButtonProps) {
  const [isPending, startTransition] = useTransition();

  const handleAppleResponse = (response: any) => {
    if (!response) {
      toast.error("Failed to retrieve Apple credentials");
      return;
    }

    if (response.error) {
      if (response.error === "popup_closed_by_user") {
        toast.info("Apple Sign-In was closed");
      } else {
        toast.error(response.error);
      }
      return;
    }

    trackAuthStart("apple");
    startTransition(async () => {
      try {
        const result = await serverAppleLogin(response, lang);

        if (!result.ok) {
          toast.error(result.error || "Apple Login failed");
          return;
        }

        const successData = result.data;
        const nextStep = successData?.data?.next_step || successData?.next_step;
        const token = successData?.data?.access_token || successData?.data?.token || successData?.access_token || successData?.token;
        const refreshToken = result.backendRefreshToken || successData?.data?.refresh_token || successData?.data?.refreshToken || successData?.data?.web_refresh_token || successData?.refresh_token || null;
        const user = successData?.data?.user || successData?.user || null;
        
        let userEmail = user?.email || successData?.data?.email || successData?.email || response.user?.email || "";
        const appleTxnId = successData?.data?.transaction_id || successData?.transaction_id || "";

        if (nextStep === "REQUIRE_EMAIL" || nextStep === "REQUIRE_REGISTRATION") {
          if (appleTxnId) {
            localStorage.setItem("apple_txn_id", appleTxnId);
          }
          if (response.user) {
            if (response.user.email) {
              localStorage.setItem("apple_email", response.user.email);
              userEmail = response.user.email;
            }
            if (response.user.name) {
              if (response.user.name.firstName) {
                localStorage.setItem("apple_first_name", response.user.name.firstName);
              }
              if (response.user.name.lastName) {
                localStorage.setItem("apple_last_name", response.user.name.lastName);
              }
            }
          }
        }

        const resolvedNextStep = nextStep || (token ? "LOGGED_IN" : null);

        if (token && resolvedNextStep !== "REQUIRE_REGISTRATION" && resolvedNextStep !== "REQUIRE_EMAIL") {
          await createSession(token, refreshToken, user);
          trackSuccessfulAuth("login", "apple");
          if (typeof window !== "undefined") {
            try { sessionStorage.setItem("ag_just_logged_in", "1"); } catch (e) {}
            window.dispatchEvent(new Event("auth-state-change"));
            queuePushInviteAfterLogin();
          }
          toast.success(successData?.message || "Logged in successfully");
        } else if (resolvedNextStep === "REQUIRE_REGISTRATION") {
          toast.success("Please complete your registration");
        } else if (resolvedNextStep === "REQUIRE_EMAIL") {
          toast.info("Please provide your email to continue Apple verification");
        } else {
          toast.success(successData?.message || "Logged in successfully");
        }

        if (onSuccess) {
          onSuccess(userEmail, resolvedNextStep);
        } else {
          try {
            const stored = getStoredPlanSelection();
            if (stored?.planId) {
              window.location.href = `/${lang}/become-member`;
              return;
            }
          } catch {}
          window.location.href = `/${lang}/dashboard`;
        }
      } catch (error) {
        toast.error("Network error during Apple Login");
      }
    });
  };

  const handleAppleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (isPending) return;

    if (
      !APPLE_CLIENT_ID ||
      !APPLE_REDIRECT_URI ||
      !isValidAppleReturnUrl(APPLE_REDIRECT_URI, window.location.origin)
    ) {
      toast.error("Apple Sign-In is unavailable on this site. Please continue with email.");
      return;
    }

    const appleAuth = (window as any).AppleID?.auth;
    if (!appleAuth) {
      toast.info("Apple Sign-In is initializing. Please try again in a few seconds.");
      return;
    }

    try {
      appleAuth.init({
        clientId: APPLE_CLIENT_ID,
        scope: "email name",
        redirectURI: APPLE_REDIRECT_URI,
        state: "state",
        nonce: "nonce",
        usePopup: true,
      });

      // Open the popup in the original click gesture.
      const response = await appleAuth.signIn();
      handleAppleResponse(response);
    } catch (err: any) {
      console.error("Apple Sign-In error:", err);
      if (err?.error === "popup_closed_by_user") {
        toast.info("Apple Sign-In window was closed");
      } else if (err?.error === "popup_blocked_by_browser") {
        toast.error("Popup was blocked by your browser. Please allow popups for this site.");
      } else if (err?.error === "invalid_client") {
        toast.error("Apple Sign-In is unavailable on this site. Please continue with email.");
      } else {
        toast.error(err?.error || err?.message || "Apple Sign-In failed");
      }
    }
  };

  return (
    <div className="group relative w-full overflow-hidden rounded-lg">
      <Script src={APPLE_SCRIPT_SRC} />
      <button
        onClick={handleAppleClick}
        type="button"
        disabled={isPending}
        className="w-full flex items-center justify-center gap-3 py-3 px-4 border border-foreground/20 rounded-lg group-hover:bg-foreground/5 hover:bg-foreground/5 transition-colors cursor-pointer"
      >
        <i className="fa-brands fa-apple text-lg"></i>
        <span className="font-medium text-foreground">
          {isPending ? "Connecting..." : "Apple"}
        </span>
      </button>
    </div>
  );
}
