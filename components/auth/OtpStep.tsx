"use client";

import { trackSuccessfulAuth } from "@/lib/google-analytics";
import { beginSiteAttempt } from "@/lib/site-analytics";
import { useState, useRef, useEffect, useTransition } from "react";
import { toast } from "sonner";
import { createSession, serverVerifyOtp, serverVerifyAppleOtp, serverSendOtp, serverSendOtpApple } from "@/app/actions/auth";
import { authService } from "@/lib/api/auth.service";

interface OtpStepProps {
  email: string;
  onBack: () => void;
  onVerify: (otp: string, nextStep: string | null) => void | Promise<void>;
  lang: string;
  dict?: any;
}

export default function OtpStep({ email, onBack, onVerify, lang, dict }: OtpStepProps) {
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);
  const [isPending, startTransition] = useTransition();
  const verifying = useRef(false);
  const [countdown, setCountdown] = useState(120);
  const [error, setError] = useState("");

  useEffect(() => {
    let initialCountdown = 120;
    try {
      const lastSentStr = localStorage.getItem(`otp_sent_${email}`);
      if (lastSentStr) {
        const lastSent = parseInt(lastSentStr, 10);
        const passedSeconds = Math.floor((Date.now() - lastSent) / 1000);
        if (passedSeconds < 120) {
          initialCountdown = 120 - passedSeconds;
        } else {
          initialCountdown = 0;
        }
      }
    } catch (e) {
      // Safely ignore localStorage access errors (e.g. Safari private browsing)
    }
    setCountdown(initialCountdown);
  }, [email]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleResend = () => {
    setError("");
    setOtp(["", "", "", "", "", ""]);
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
    startTransition(async () => {
      try {
        let appleTxnId: string | null = null;
        try {
          appleTxnId = localStorage.getItem("apple_txn_id");
        } catch (e) {}

        const finish = beginSiteAttempt("otp_resend", { method: appleTxnId ? "apple" : "email" });
        const result = await (appleTxnId
          ? serverSendOtpApple(email, appleTxnId, lang)
          : serverSendOtp(email, lang)).catch(error => {
          finish("failure", "request_error");
          throw error;
        });
        finish(result.ok ? "success" : "failure", result.ok ? undefined : "rejected");

        if (!result.ok) {
          const errorMessage = result.error || "Failed to resend OTP. Please try again.";
          setError(errorMessage);
          toast.error(errorMessage);
          return;
        }

        try {
          localStorage.setItem(`otp_sent_${email}`, Date.now().toString());
        } catch (e) {}
        setCountdown(120);
        toast.success("OTP resent successfully!");
      } catch (err: any) {
        console.error("[OtpStep] handleResend error:", err);
        const errMsg = err?.message || "Something went wrong resending the OTP.";
        setError(errMsg);
        toast.error(errMsg);
      }
    });
  };

  const isExpired = error.toLowerCase().includes("expired");

  const handleVerify = (otpString: string) => {
    if (verifying.current) return;
    verifying.current = true;
    setError("");
    startTransition(async () => {
      try {
        let appleTxnId: string | null = null;
        try {
          appleTxnId = localStorage.getItem("apple_txn_id");
        } catch (e) {}

        const finish = beginSiteAttempt("otp_verify", { method: appleTxnId ? "apple" : "email" });
        const result = await (appleTxnId
          ? serverVerifyAppleOtp(email, otpString, appleTxnId, lang)
          : serverVerifyOtp(email, otpString, lang)).catch(error => {
          finish("failure", "request_error");
          throw error;
        });
        finish(result.ok ? "success" : "failure", result.ok ? undefined :
          result.status === 429 ? "rate_limited" : /expired/i.test(result.error ?? "") ? "expired" : "rejected");
        
        if (!result.ok) {
          const errMsg = result.error || "Invalid OTP. Please try again.";
          setError(errMsg);
          toast.error(errMsg);
          return;
        }

        const successData = result.data;
        const token = successData?.data?.access_token || successData?.data?.token || successData?.access_token || successData?.token;
        const nextStep = result.nextStep || successData?.data?.next_step || successData?.next_step || (token ? "LOGGED_IN" : null);

        // Fallback session creation in case it wasn't already handled on server
        if (token && nextStep !== "REQUIRE_REGISTRATION") {
          try {
            localStorage.removeItem("apple_txn_id");
            localStorage.removeItem("apple_email");
            localStorage.removeItem("apple_first_name");
            localStorage.removeItem("apple_last_name");
          } catch (e) {}

          try {
            await createSession(
              token, 
              result.backendRefreshToken || successData?.data?.refresh_token || successData?.data?.refreshToken || successData?.data?.web_refresh_token || successData?.refresh_token || null,
              successData?.data?.user || successData?.user || null
            );
          } catch (e) {
            // Already handled server-side in serverVerifyOtp
          }
        }

        if (token && nextStep !== "REQUIRE_REGISTRATION") {
          trackSuccessfulAuth("login", appleTxnId ? "apple" : "email");
        }

        toast.success("OTP verified successfully!");
        await onVerify(otpString, nextStep);
      } catch (err: any) {
        const errMsg = err?.message || "Something went wrong verifying the OTP.";
        setError(errMsg);
        toast.error(errMsg);
      } finally {
        verifying.current = false;
      }
    });
  };

  useEffect(() => {
    // Focus first input on mount
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, []);

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData("text");
    const pastedNumbers = pastedData.replace(/\D/g, "").slice(0, 6);
    
    if (pastedNumbers) {
      const newOtp = [...otp];
      for (let i = 0; i < pastedNumbers.length; i++) {
        newOtp[i] = pastedNumbers[i];
      }
      setOtp(newOtp);
      
      const nextIndex = Math.min(pastedNumbers.length, 5);
      inputRefs.current[nextIndex]?.focus();
      
      if (pastedNumbers.length === 6) {
        handleVerify(pastedNumbers);
      }
    }
  };

  const handleChange = (index: number, value: string) => {
    if (error) setError("");

    // If multiple digits pasted or autofilled into an input
    const digitsOnly = value.replace(/\D/g, "");
    if (digitsOnly.length > 1) {
      const newOtp = [...otp];
      const slice = digitsOnly.slice(0, 6);
      for (let i = 0; i < slice.length; i++) {
        if (index + i < 6) {
          newOtp[index + i] = slice[i];
        }
      }
      setOtp(newOtp);
      const nextIndex = Math.min(index + slice.length, 5);
      inputRefs.current[nextIndex]?.focus();
      if (newOtp.every((digit) => digit !== "")) {
        handleVerify(newOtp.join(""));
      }
      return;
    }

    // Only allow numbers
    if (!/^\d*$/.test(value)) return;

    const newOtp = [...otp];
    // Take only the last character if they typed
    newOtp[index] = value.substring(value.length - 1);
    setOtp(newOtp);

    // Move to next input if filled
    if (value && index < 5 && inputRefs.current[index + 1]) {
      inputRefs.current[index + 1]?.focus();
    }

    // Trigger verify if all filled
    if (value && index === 5 && newOtp.every((digit) => digit !== "")) {
      handleVerify(newOtp.join(""));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (error) setError("");
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      // Move to previous input on backspace if empty
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.every((digit) => digit !== "") && !isExpired) {
      handleVerify(otp.join(""));
    }
  };

  return (
    <div className="w-full max-w-md mx-auto mt-[5px] px-3.5 sm:px-6 py-5 sm:py-6 flex flex-col items-center bg-card border border-foreground/10 rounded-2xl shadow-sm">
      <p className="text-sm text-foreground/80 mb-2 text-center">
        We sent a verification code to
      </p>
      <p data-clarity-mask="true" className="text-sm font-medium text-foreground mb-8 text-center">
        {email}
      </p>

      <form onSubmit={handleSubmit} className="w-full" autoComplete="off">
        <div 
          className={`flex justify-between items-center gap-1.5 sm:gap-2.5 w-full max-w-[360px] mx-auto ${error ? "mb-2" : "mb-8"} ${(countdown === 0 || isExpired) ? "cursor-not-allowed" : ""}`}
          title={(countdown === 0 || isExpired) ? "Time expired. Please resend OTP to continue." : undefined}
        >
          {otp.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              name={`otp-code-${index}`}
              data-clarity-mask="true"
              data-lpignore="true"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={index === 0 ? 6 : 1}
              value={digit}
              disabled={isPending || countdown === 0 || isExpired}
              onFocus={(e) => e.target.select()}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className={`flex-1 min-w-0 max-w-[48px] h-12 sm:h-14 p-0 text-center text-lg sm:text-xl font-bold rounded-lg border bg-background text-foreground focus:outline-none focus:ring-2 transition-all disabled:opacity-50 ${
                error
                  ? "border-red-500 focus:ring-red-500/50 text-red-500"
                  : "border-foreground/20 focus:ring-foreground/50"
              } ${(countdown === 0 || isExpired) ? "pointer-events-none" : ""}`}
            />
          ))}
        </div>

        {error && (
          <p className="text-red-500 text-sm mb-6 text-center font-medium animate-in fade-in slide-in-from-top-1">
            {error}
          </p>
        )}
        
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex-1 py-3 px-4 bg-transparent border border-foreground/20 text-foreground rounded-lg font-medium hover:bg-foreground/5 transition-colors"
          >
            Back
          </button>

          <button
            type="submit"
            disabled={!otp.every((digit) => digit !== "") || isPending || isExpired}
            className="flex-1 flex items-center justify-center py-3 px-4 bg-foreground text-background rounded-lg font-medium transition-transform active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 disabled:cursor-not-allowed"
          >
            {isPending ? (
              <i className="fa-solid fa-spinner fa-spin mr-2"></i>
            ) : null}
            Verify
          </button>
        </div>
      </form>
      
      <p className="mt-8 text-sm text-foreground/80 text-center flex items-center justify-center flex-wrap gap-1.5">
        Didn&apos;t receive the code?{" "}
        {countdown > 0 && !isExpired ? (
          <span className="text-foreground/50 font-medium">
            Resend in {Math.floor(countdown / 60)}:{(countdown % 60).toString().padStart(2, '0')}
          </span>
        ) : (
          <button 
            onClick={handleResend}
            disabled={isPending}
            className={
              (countdown === 0 || isExpired)
                ? "text-brand-blue font-bold hover:underline transition-colors animate-pulse"
                : "text-foreground font-medium hover:underline disabled:opacity-50"
            }
            type="button"
          >
            {isPending ? "Sending..." : "Resend"}
          </button>
        )}
      </p>

      <p className="mt-2 text-xs text-foreground/50 text-center">
        If you didn&apos;t receive the email, please check your spam or junk folder.
      </p>
    </div>
  );
}
