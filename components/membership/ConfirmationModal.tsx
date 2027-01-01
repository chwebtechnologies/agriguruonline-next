'use client';

import { beginSiteAttempt, membershipAnalyticsFields, trackSiteOutcome } from '@/lib/site-analytics';
import { trackFeatureEvent } from '@/lib/google-analytics';
import { upgradeClaritySession } from '@/lib/microsoft-clarity';
import React, { useEffect, useState, useTransition, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { PayPalScriptProvider, PayPalButtons, usePayPalScriptReducer } from '@paypal/react-paypal-js';
import { useScrollLock } from '@/lib/scroll-lock';
import { clearStoredPlanSelection } from '@/lib/membership-storage';
import {
  startTrialAction,
  createSubscriptionAction,
  captureSubscriptionAction,
  refreshUserProfileAction,
  getCurrentUserProfileAction,
} from '@/app/actions/membership';
import type { InitiateUpgradeResponse } from '@/lib/api/user.service';

export interface OnboardingFormValues {
  user_type?: string;
  country_id?: string;
  category?: string[];
}

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  orderDetails: InitiateUpgradeResponse | null;
  formValues?: OnboardingFormValues;
  selectedCountryIso?: string;
  userProfile?: any;
  lang?: string;
}

/**
 * Loads Razorpay checkout.js script asynchronously if not already loaded.
 */
function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as any).Razorpay) return resolve(true);

    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]') as HTMLScriptElement | null;
    if (existing) {
      if ((window as any).Razorpay) return resolve(true);
      let settled = false;
      const done = (status: boolean) => {
        if (!settled) {
          settled = true;
          resolve(status && Boolean((window as any).Razorpay));
        }
      };
      existing.addEventListener('load', () => done(true));
      existing.addEventListener('error', () => done(false));

      // Quick poll in case load event already completed before listener attached
      const interval = setInterval(() => {
        if ((window as any).Razorpay) {
          clearInterval(interval);
          done(true);
        }
      }, 100);

      setTimeout(() => {
        clearInterval(interval);
        done(Boolean((window as any).Razorpay));
      }, 3000);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    let settled = false;
    const done = (status: boolean) => {
      if (!settled) {
        settled = true;
        resolve(status && Boolean((window as any).Razorpay));
      }
    };
    script.onload = () => done(true);
    script.onerror = () => {
      console.error('[Razorpay] Failed to load checkout.js script');
      done(false);
    };

    setTimeout(() => {
      done(Boolean((window as any).Razorpay));
    }, 4000);

    document.body.appendChild(script);
  });
}

interface PaymentCallResult {
  success: boolean;
  data?: any;
  error?: string;
  message?: string;
}

/**
 * Resilient subscription creation using Server Action
 */
async function callCreateSubscription(payload: any, lang: string): Promise<PaymentCallResult> {
  try {
    const res = await createSubscriptionAction(payload, lang);
    if (res && res.success) {
      return { success: true, data: (res as any).data, message: res.message };
    }
    return {
      success: false,
      error: res?.error || res?.message || 'Payment initialization failed',
    };
  } catch (err: any) {
    console.error('[ConfirmationModal] Server action createSubscription threw error:', err);
    return { success: false, error: err?.message || 'Payment initialization failed' };
  }
}

/**
 * Resilient payment verification using Server Action
 */
async function callCaptureSubscription(payload: any, lang: string): Promise<PaymentCallResult & { captureConfirmed?: boolean }> {
  try {
    const res = await captureSubscriptionAction(payload, lang);
    if (res && res.success) {
      return { success: true, message: res.message, data: res.data, captureConfirmed: res.captureConfirmed };
    }
    return {
      success: false,
      error: res?.error || res?.message || 'Payment capture failed',
    };
  } catch (err: any) {
    console.error('[ConfirmationModal] Server action captureSubscription threw error:', err);
    return { success: false, error: err?.message || 'Payment capture failed' };
  }
}

/**
 * Inner PayPal Buttons component — lives inside PayPalScriptProvider.
 * Uses a pre-fetched subscriptionId so createSubscription returns synchronously,
 * preventing PayPal from closing the popup due to async delay.
 */
function PayPalSubscriptionButtons({
  preCreatedSubscriptionId,
  onApproveCallback,
  onErrorCallback,
  onCancelCallback,
  onInitiateCallback,
}: {
  preCreatedSubscriptionId: string;
  onApproveCallback: (subscriptionID: string, orderID: string) => Promise<void>;
  onErrorCallback: (err: any) => void;
  onCancelCallback: () => void;
  onInitiateCallback: (isCardPayment: boolean) => void;
}) {
  const [{ isResolved, isRejected }] = usePayPalScriptReducer();

  if (isRejected) {
    return (
      <p role="alert" className="text-xs text-destructive">
        PayPal checkout couldn’t load. Refresh the page to try again.
      </p>
    );
  }

  if (!isResolved || !preCreatedSubscriptionId) {
    return (
      <div className="space-y-2 py-1">
        <div className="h-10 sm:h-11 rounded-xl bg-muted/60 animate-pulse flex items-center justify-center gap-2 text-xs text-muted-foreground font-medium border border-border/40">
          <i className="fa-brands fa-paypal text-[#0070ba] text-base animate-pulse"></i>
          <span>Loading PayPal buttons...</span>
        </div>
        <div className="h-10 sm:h-11 rounded-xl bg-muted/40 animate-pulse border border-border/30"></div>
      </div>
    );
  }

  return (
    <PayPalButtons
      style={{
        layout: 'vertical',
        shape: 'rect',
        color: 'gold',
        label: 'subscribe',
      }}
      onClick={(data, actions) => {
        onInitiateCallback(data.fundingSource === 'card');
        return actions.resolve();
      }}
      createSubscription={(_data, _actions) => {
        // Synchronous return — subscriptionId was pre-fetched before buttons were rendered
        return Promise.resolve(preCreatedSubscriptionId);
      }}
      onApprove={async (data, _actions) => {
        const subId = data.subscriptionID || preCreatedSubscriptionId || '';
        const ordId = data.orderID || subId || '';
        await onApproveCallback(subId, ordId);
      }}
      onError={(err: any) => {
        onErrorCallback(err);
      }}
      onCancel={() => {
        onCancelCallback();
      }}
    />
  );
}

export default function ConfirmationModal({
  isOpen,
  onClose,
  orderDetails,
  formValues,
  selectedCountryIso,
  userProfile,
  lang = 'en',
}: ConfirmationModalProps) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [initiatingGateway, setInitiatingGateway] = useState<'paypal' | 'paypal-card' | 'razorpay' | null>(null);
  const [agreedToTerms, setAgreedToTerms] = useState(true);
  const [resolvedProfile, setResolvedProfile] = useState<any>(userProfile || null);
  // PayPal pre-fetched subscription ID — loaded automatically on modal open
  const [paypalSubscriptionId, setPaypalSubscriptionId] = useState<string | null>(null);
  const [paypalError, setPaypalError] = useState<string | null>(null);
  const paypalRequestRef = useRef(0);
  const paypalAttempt = useRef<ReturnType<typeof beginSiteAttempt> | null>(null);
  const trialInFlight = useRef(false);

  const paypalEnvironment = process.env.NEXT_PUBLIC_PAYPAL_ENV === 'sandbox' ? 'sandbox' : 'production';
  const paypalClientId = process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID?.trim();

  const paypalScriptOptions = React.useMemo(
    () => ({
      clientId: paypalClientId || '',
      environment: paypalEnvironment,
      intent: 'subscription',
      vault: true,
    } as const),
    [paypalClientId, paypalEnvironment]
  );

  useScrollLock(isOpen && initiatingGateway !== 'paypal');

  useEffect(() => {
    setMounted(true);
  }, []);

  // Sync userProfile prop if changed
  useEffect(() => {
    if (userProfile) {
      setResolvedProfile(userProfile);
    }
  }, [userProfile]);

  // Derived plan details (safe before early return)
  const isFreeTrial = Boolean(orderDetails?.is_free_trial_applicable);
  const planName = orderDetails?.new_membership_plan?.plan_name || 'Membership Plan';
  const isYearly = String(orderDetails?.membership_duration || '').toUpperCase() === 'YEARLY';
  const planAnalytics = membershipAnalyticsFields(planName, isYearly);
  const duration = isYearly ? 'Annual' : 'Monthly';
  const trialDays = orderDetails?.free_trial_days || 90;
  const inrAmount = Number(orderDetails?.inr_amount ?? 0);
  const usdAmount = Number(orderDetails?.usd_amount ?? 0);
  const formattedInr = inrAmount > 0 ? inrAmount.toLocaleString() : '0';
  const formattedUsd = usdAmount > 0 ? (Number.isInteger(usdAmount) ? String(usdAmount) : usdAmount.toFixed(2)) : '0';
  const planId =
    orderDetails?.new_membership_plan?.id ||
    (orderDetails as any)?.membership_id ||
    (orderDetails as any)?.id ||
    '';
  const orderType = orderDetails?.type || 'BECOME_A_MEMBER';

  // Extract and format prefill user information
  const effectiveProfile = resolvedProfile || userProfile;
  const profileCountry = effectiveProfile?.country;
  const countryIso = String(
    selectedCountryIso ||
      (typeof profileCountry === 'string' ? profileCountry : profileCountry?.iso2) ||
      ''
  ).trim().toUpperCase();
  const dialingCode = String(effectiveProfile?.country_code || '').trim().replace(/^\+/, '');
  const isIndiaCheckout = countryIso ? countryIso === 'IN' : dialingCode === '91';
  const rawPhone =
    effectiveProfile?.mobile_no ||
    effectiveProfile?.phone ||
    effectiveProfile?.contact ||
    effectiveProfile?.mobile ||
    '';
  let formattedContact = rawPhone ? String(rawPhone).trim() : '';
  if (formattedContact) {
    if (!formattedContact.startsWith('+')) {
      if (dialingCode && !formattedContact.startsWith(dialingCode)) {
        formattedContact = `+${dialingCode}${formattedContact}`;
      }
    }
  }
  const userEmail = effectiveProfile?.email || '';
  const fullName = effectiveProfile
    ? `${effectiveProfile.first_name || ''} ${effectiveProfile.last_name || ''}`.trim() ||
      effectiveProfile.name ||
      ''
    : '';

  // Function to initialize PayPal subscription ID automatically
  const initPayPal = async () => {
    if (!paypalClientId || !planId || isFreeTrial || isIndiaCheckout) return;

    const requestId = ++paypalRequestRef.current;
    setPaypalSubscriptionId(null);
    setPaypalError(null);

    try {
      const payload: Parameters<typeof createSubscriptionAction>[0] = {
        membership_id: planId,
        membership_duration: isYearly ? 'YEARLY' : 'MONTHLY',
        payment_gateway: 'PayPal',
        type: orderType,
        amount: usdAmount,
        usd_amount: usdAmount,
        currency: 'USD',
        first_name: effectiveProfile?.first_name || '',
        last_name: effectiveProfile?.last_name || '',
        email: userEmail,
        mobile_no: formattedContact || rawPhone,
        phone: formattedContact || rawPhone,
        country_code: effectiveProfile?.country_code || '',
        ...(orderType === 'BECOME_A_MEMBER'
          ? {
              user_type:
                formValues?.user_type ||
                effectiveProfile?.user_type?.id ||
                effectiveProfile?.user_type,
              country_id:
                formValues?.country_id || effectiveProfile?.country_id,
              category:
                formValues?.category ||
                (effectiveProfile?.user_categories
                  ? effectiveProfile.user_categories.map((c: any) => c.id || c)
                  : []),
            }
          : {}),
        env: paypalEnvironment,
        is_sandbox: paypalEnvironment === 'sandbox',
      };

      const res = await callCreateSubscription(payload, lang);
      if (requestId !== paypalRequestRef.current) return;

      if (res.success && res.data) {
        const { data } = res;
        const subscriptionId = [
          data.data?.subscription_id,
          data.data?.id,
          data.data?.order_id,
          data.subscription_id,
          data.id,
          data.order_id,
        ].find((value) => typeof value === 'string' && /^I-[A-Z0-9]+$/.test(value.trim()));

        if (subscriptionId) {
          setPaypalSubscriptionId(subscriptionId.trim());
        } else {
          setPaypalError('Unable to generate PayPal subscription ID.');
        }
      } else {
        setPaypalError(res.error || 'Failed to initialize PayPal.');
      }
    } catch (err: any) {
      if (requestId !== paypalRequestRef.current) return;
      console.error('[ConfirmationModal] PayPal init error:', err);
      setPaypalError(err?.message || 'Failed to connect to PayPal.');
    }
  };

  // Reset modal state and automatically resolve user profile / phone number when opened
  useEffect(() => {
    if (isOpen) {
      setAgreedToTerms(true);
      setInitiatingGateway(null);

      // Preload Razorpay checkout script in background so opening is instant
      loadRazorpayScript();

      // Auto-resolve user details if phone number or profile is missing
      if (!effectiveProfile?.mobile_no && !effectiveProfile?.phone) {
        // Step 1: Read from user_info cookie immediately
        if (typeof document !== 'undefined') {
          const match = document.cookie.match(/user_info=([^;]+)/);
          if (match && match[1]) {
            try {
              const u = JSON.parse(decodeURIComponent(match[1]));
              if (u) {
                setResolvedProfile((prev: any) => ({ ...(prev || {}), ...u }));
              }
            } catch {}
          }
        }

        // Step 2: Fetch fresh profile directly from server
        getCurrentUserProfileAction(lang).then((res) => {
          if (res.success && res.data) {
            setResolvedProfile(res.data);
          }
        });
      }
    }
  }, [isOpen, lang]);

  useEffect(() => {
    if (!isOpen || isFreeTrial || !planId || isIndiaCheckout) {
      setPaypalSubscriptionId(null);
      setPaypalError(null);
      return;
    }

    initPayPal();
    return () => {
      paypalRequestRef.current += 1;
    };
  }, [isOpen, isFreeTrial, planId, isYearly, orderType, lang, usdAmount, isIndiaCheckout]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isPending && !initiatingGateway) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isPending, initiatingGateway, onClose]);

  if (!isOpen || !orderDetails || !mounted || typeof document === 'undefined') return null;

  // Format expiry date
  let formattedExpiry = orderDetails.expiry_date || '';
  if (orderDetails.expiry_date) {
    try {
      const d = new Date(orderDetails.expiry_date);
      if (!isNaN(d.getTime())) {
        formattedExpiry = d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : lang === 'fr' ? 'fr-FR' : 'en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
      }
    } catch {
      formattedExpiry = orderDetails.expiry_date;
    }
  }

  const buildEcommercePayload = (gateway: 'razorpay' | 'paypal') => {
    const isInr = gateway === 'razorpay';
    const amount = isInr ? inrAmount : usdAmount;
    const currency = isInr ? 'INR' : 'USD';
    return {
      value: Number.isFinite(amount) ? amount : 0,
      currency,
      payment_type: gateway,
      items: [
        {
          item_id: planId || planAnalytics.plan_tier,
          item_name: planName,
          item_category: 'membership',
          item_variant: isYearly ? 'annual' : 'monthly',
          price: Number.isFinite(amount) ? amount : 0,
          quantity: 1,
        },
      ],
    };
  };

  /**
   * Unified Post-Activation Handler
   * Follows strict 4-step sequence:
   * 1. Show Success Message
   * 2. Clear Local Storage & Cookies
   * 3. Refresh User Data & notify app
   * 4. Redirect User to /profile
   */
  const handlePostActivationSuccess = async (
    successMessage: string,
    activationType: 'trial' | 'paid' | 'recovered',
  ) => {
    // 1. Show toast message (only emit generic membership_activation for recovered paths
    // so trial_activation / paid_membership_activation success counts are not double-counted)
    if (activationType === 'recovered') {
      trackSiteOutcome('membership_activation', true, {
        ...planAnalytics,
        activation_type: activationType,
      });
    }
    toast.success(successMessage);

    // 2. Clear stored plan selection to prevent infinite redirection loops
    clearStoredPlanSelection();

    // 3. Refresh user data on server and update session cookie
    try {
      await refreshUserProfileAction(lang);
    } catch (e) {
      console.warn('[ConfirmationModal] Profile refresh warning:', e);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('auth-state-change'));
    }

    onClose();

    // 4. Redirect user to profile dashboard
    router.push(`/${lang}/profile`);
    router.refresh();
  };

  /**
   * Single-click Free Trial Activation Handler
   */
  const handleConfirmTrial = () => {
    if (trialInFlight.current) return;
    trialInFlight.current = true;
    const finish = beginSiteAttempt('trial_activation', planAnalytics);
    startTransition(async () => {
      try {
        const payload: {
          membership_id: string;
          membership_duration: 'MONTHLY' | 'YEARLY';
          type: 'BECOME_A_MEMBER' | 'MEMBERSHIP_UPGRADE';
          user_type?: string;
          country_id?: string;
          category?: string[];
        } = {
          membership_id: planId,
          membership_duration: isYearly ? 'YEARLY' : 'MONTHLY',
          type: orderType,
        };

        if (orderDetails.type === 'BECOME_A_MEMBER' && formValues) {
          if (formValues.user_type) payload.user_type = formValues.user_type;
          if (formValues.country_id) payload.country_id = formValues.country_id;
          if (Array.isArray(formValues.category) && formValues.category.length > 0) {
            payload.category = formValues.category;
          }
        }

        const result = await startTrialAction(payload, lang);

        if (!result.success) {
          finish('failure', 'rejected');
          trackSiteOutcome("trial_activation", false, planAnalytics);
          toast.error(result.error || 'Failed to activate free trial. Please try again.');
          return;
        }

        finish('success');
        trackSiteOutcome('trial_activation', true, planAnalytics);
        await handlePostActivationSuccess(result.message || 'Free trial activated successfully!', 'trial');
      } catch (err: any) {
        finish('failure', 'request_error');
        console.error('[ConfirmationModal] startTrial error:', err);
        const msg = err?.message || '';
        if (/unexpected response/i.test(msg)) {
          toast.error('Session expired. Please sign in again.');
          router.push(`/${lang}/login?redirectUrl=/${lang}/become-member`);
        } else {
          toast.error(msg || 'Something went wrong activating free trial.');
        }
      } finally {
        trialInFlight.current = false;
      }
    });
  };

  /**
   * Razorpay Payment Flow (INR)
   */
  const handleSelectRazorpay = async () => {
    if (isPending || initiatingGateway) return;
    setInitiatingGateway('razorpay');
    const paymentAnalytics = { ...planAnalytics, gateway: 'razorpay' };
    const finish = beginSiteAttempt('checkout', paymentAnalytics);
    trackFeatureEvent('begin_checkout', buildEcommercePayload('razorpay'));

    try {
      // 1. Ensure Razorpay checkout.js script is loaded
      const isLoaded = await loadRazorpayScript();
      if (!isLoaded || !(window as any).Razorpay) {
        finish('failure', 'gateway');
        toast.error('Unable to load Razorpay payment gateway. Please check your connection.');
        setInitiatingGateway(null);
        return;
      }

      // 2. Build complete subscription payload
      const payload: any = {
        membership_id: planId,
        membership_duration: isYearly ? 'YEARLY' : 'MONTHLY',
        payment_gateway: 'RazorPay',
        type: orderType,
        amount: inrAmount,
        inr_amount: inrAmount,
        currency: 'INR',
        first_name: effectiveProfile?.first_name || '',
        last_name: effectiveProfile?.last_name || '',
        email: userEmail,
        mobile_no: formattedContact || rawPhone,
        phone: formattedContact || rawPhone,
        country_code: effectiveProfile?.country_code || '',
        ...(orderDetails.type === 'BECOME_A_MEMBER'
          ? {
              user_type:
                formValues?.user_type ||
                effectiveProfile?.user_type?.id ||
                effectiveProfile?.user_type,
              country_id:
                formValues?.country_id || effectiveProfile?.country_id,
              category:
                formValues?.category ||
                (effectiveProfile?.user_categories
                  ? effectiveProfile.user_categories.map((c: any) => c.id || c)
                  : []),
            }
          : {}),
      };

      const res = await callCreateSubscription(payload, lang);

      if (!res.success || !res.data) {
        finish('failure', 'gateway');
        toast.error(res.error || 'Failed to initialize Razorpay subscription.');
        setInitiatingGateway(null);
        return;
      }

      const rawData = res.data;
      const data = (rawData as any)?.data || rawData;
      const subscriptionId =
        data?.subscription_id ||
        data?.order_id ||
        data?.id ||
        rawData?.subscription_id ||
        rawData?.order_id ||
        rawData?.id;

      const keyId =
        data?.key_id ||
        data?.key ||
        data?.razorpay_key ||
        rawData?.key_id ||
        rawData?.key ||
        rawData?.razorpay_key ||
        process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID ||
        'rzp_test_j3ELiTPkGdMNBq';

      if (!subscriptionId) {
        finish('failure', 'gateway');
        toast.error('No subscription ID received from payment gateway.');
        setInitiatingGateway(null);
        return;
      }

      const isOrder = String(subscriptionId).startsWith('order_');

      let sawGatewayFailure = false;

      // 3. Launch Razorpay Checkout Popup
      const options: any = {
        key: keyId,
        name: 'AgriGuru Online',
        description: `${planName} (${duration}) - ₹${formattedInr}`,
        handler: async function (response: any) {
          try {
            setInitiatingGateway('razorpay');
            // Call API 6: Capture Subscription
            const capturePayload = {
              order_id: response.razorpay_order_id || response.razorpay_subscription_id || subscriptionId,
              subscription_id: response.razorpay_subscription_id || response.razorpay_order_id || subscriptionId,
              payment_gateway: 'RazorPay' as const,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            };

            const captureRes = await callCaptureSubscription(capturePayload, lang);

            if (!captureRes.success) {
              // Safety fallback: Check if profile is actually active
              try {
                const refreshed = await refreshUserProfileAction(lang);
                if (refreshed.success && refreshed.data?.membership?.plan_name) {
                  finish('recovered');
                  await handlePostActivationSuccess('Razorpay subscription verified and activated!', 'recovered');
                  return;
                }
              } catch {}

              finish('failure', 'capture');
              toast.error(captureRes.error || 'Payment verification failed. Please contact support.');
              setInitiatingGateway(null);
              return;
            }

            finish(captureRes.captureConfirmed ? 'success' : 'recovered');
            if (captureRes.captureConfirmed) {
              trackSiteOutcome('paid_membership_activation', true, paymentAnalytics);
              trackFeatureEvent('purchase', {
                transaction_id: capturePayload.order_id,
                ...buildEcommercePayload('razorpay'),
              });
            }
            await handlePostActivationSuccess(
              captureRes.message || 'Razorpay subscription verified and activated!',
              captureRes.captureConfirmed ? 'paid' : 'recovered',
            );
          } catch (err: any) {
            console.error('[Razorpay handler] Error:', err);
            try {
              const refreshed = await refreshUserProfileAction(lang);
              if (refreshed.success && refreshed.data?.membership?.plan_name) {
                finish('recovered');
                await handlePostActivationSuccess('Razorpay subscription verified and activated!', 'recovered');
                return;
              }
            } catch {}
            finish('failure', 'capture');
            toast.error(err?.message || 'Payment verification failed.');
            setInitiatingGateway(null);
          }
        },
        prefill: {
          name: fullName,
          email: userEmail,
          contact: formattedContact,
        },
        notes: {
          plan_name: planName,
          duration: isYearly ? 'YEARLY' : 'MONTHLY',
          amount_inr: String(inrAmount),
        },
        theme: {
          color: '#059669',
        },
        modal: {
          ondismiss: function () {
            if (sawGatewayFailure) {
              finish('failure', 'gateway');
            } else {
              finish('cancelled');
            }
            setInitiatingGateway(null);
            toast.info('Razorpay payment cancelled.');
          },
        },
      };

      if (isOrder) {
        options.order_id = subscriptionId;
        options.amount = Math.round(Number(data.amount || inrAmount) * 100);
        options.currency = data.currency || 'INR';
      } else {
        options.subscription_id = subscriptionId;
      }

      const rzpInstance = new (window as any).Razorpay(options);
      rzpInstance.on('payment.failed', function (resp: any) {
        sawGatewayFailure = true;
        trackFeatureEvent('checkout_gateway_error', { ...paymentAnalytics, failure_class: 'gateway' });
        upgradeClaritySession('checkout_failed');
        console.error('[Razorpay Payment Failed]:', resp.error);
        toast.error(resp.error?.description || 'Razorpay payment was not completed.');
        setInitiatingGateway(null);
      });
      rzpInstance.open();
    } catch (err: any) {
      finish('failure', 'request_error');
      console.error('[handleSelectRazorpay] Error:', err);
      const msg = err?.message || '';
      if (/unexpected response/i.test(msg)) {
        toast.error('Session expired. Please sign in again.');
        router.push(`/${lang}/login?redirectUrl=/${lang}/become-member`);
      } else {
        toast.error(msg || 'A network error occurred while connecting to Razorpay.');
      }
      setInitiatingGateway(null);
    }
  };

  const isPayPalOpen = initiatingGateway === 'paypal';

  const content = (
    <div
      data-clarity-mask="true"
      data-analytics-section="membership_checkout"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirmation-modal-title"
      className={`fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200 overflow-y-auto overscroll-contain ${
        isPayPalOpen ? 'hidden pointer-events-none' : ''
      }`}
      onClick={() => !isPending && !initiatingGateway && onClose()}
    >
      <div
        className="relative w-full max-w-lg bg-card text-foreground rounded-3xl border border-border shadow-2xl p-6 sm:p-7 overflow-y-auto max-h-[92vh] my-auto animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Accent Ribbon */}
        <div
          className={`absolute top-0 inset-x-0 h-1.5 ${
            isFreeTrial
              ? 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600'
              : 'bg-gradient-to-r from-blue-600 via-indigo-500 to-emerald-500'
          }`}
        />

        {/* Gateway Verification Processing Overlay */}
        {initiatingGateway === 'razorpay' && (
          <div className="absolute inset-0 z-50 bg-card rounded-3xl flex flex-col items-center justify-center p-6 text-center animate-in fade-in duration-200">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-4 shadow-sm border border-emerald-500/20">
              <i className="fa-solid fa-circle-notch fa-spin text-2xl"></i>
            </div>
            <h4 className="text-lg font-black text-foreground">
              Opening Razorpay Checkout...
            </h4>
            <p className="text-xs text-muted-foreground mt-2 max-w-xs leading-relaxed">
              Please wait while we initialize your secure payment gateway...
            </p>
          </div>
        )}

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          disabled={isPending || Boolean(initiatingGateway)}
          aria-label="Close dialog"
          className="absolute top-5 right-5 w-8 h-8 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-50"
        >
          <i className="fa-solid fa-xmark text-base"></i>
        </button>

        {/* Header Icon + Title */}
        <div className="flex items-center gap-3.5 mb-5">
          <div
            className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
              isFreeTrial
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-primary/10 border-primary/20 text-primary'
            }`}
          >
            <i className={`fa-solid ${isFreeTrial ? 'fa-gift' : 'fa-credit-card'} text-xl`}></i>
          </div>
          <div>
            <h3 id="confirmation-modal-title" className="text-xl sm:text-2xl font-black tracking-tight text-foreground">
              {isFreeTrial ? 'Confirm Free Trial' : 'Select Payment Method'}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              {isFreeTrial
                ? 'Zero upfront cost • Instant activation'
                : 'Choose your payment option to activate your membership'}
            </p>
          </div>
        </div>

        {/* Plan Summary Card */}
        <div className="rounded-2xl bg-muted/40 border border-border/80 p-4 sm:p-5 mb-4 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-border/60">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground block">
                Selected Plan
              </span>
              <span className="text-lg font-black text-foreground">{planName}</span>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-card border border-border text-foreground">
              {duration} Billing
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="text-[11px] font-medium text-muted-foreground block">
                {isFreeTrial ? 'Trial Price' : 'Plan Price'}
              </span>
              {isFreeTrial ? (
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-lg font-black text-emerald-600 dark:text-emerald-400">
                    Free Trial – $0
                  </span>
                </div>
              ) : (
                <div className="mt-0.5">
                  <div className="flex items-baseline gap-1">
                    <span className="text-xl font-black text-foreground">${formattedUsd}</span>
                    <span className="text-xs font-medium text-muted-foreground">
                      /{isYearly ? 'yr' : 'mo'}
                    </span>
                  </div>
                  <span className="text-[11px] text-muted-foreground block">
                    (₹{formattedInr} INR)
                  </span>
                </div>
              )}
            </div>

            {isFreeTrial ? (
              <div>
                <span className="text-[11px] font-medium text-muted-foreground block">Trial Duration</span>
                <span className="text-sm font-black text-foreground mt-0.5 block">
                  {trialDays} Days Free Access
                </span>
              </div>
            ) : (
              <div>
                <span className="text-[11px] font-medium text-muted-foreground block">Billing Cycle</span>
                <span className="text-sm font-bold text-foreground mt-0.5 block">
                  {duration} ({isYearly ? '12 Months' : '1 Month'})
                </span>
              </div>
            )}

            {formattedExpiry && (
              <div className="col-span-2 pt-2 mt-1 border-t border-border/40 flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">Access Valid Until</span>
                <span className="text-xs font-bold text-foreground">{formattedExpiry}</span>
              </div>
            )}
          </div>
        </div>

        {/* Free Trial Flow */}
        {isFreeTrial ? (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-start gap-3">
              <i className="fa-solid fa-shield-halved text-emerald-600 dark:text-emerald-400 text-base shrink-0 mt-0.5"></i>
              <div className="text-xs leading-relaxed">
                <p className="font-bold text-emerald-800 dark:text-emerald-300">
                  No Card or Banking Details Required
                </p>
                <p className="text-emerald-700 dark:text-emerald-400/90 text-[11px] mt-0.5">
                  Your {trialDays}-day trial activates immediately. You will not be charged or auto-debited at any point.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="py-3 px-4 rounded-xl border border-border bg-card hover:bg-muted text-foreground text-xs sm:text-sm font-bold transition-all cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmTrial}
                disabled={isPending}
                className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs sm:text-sm font-black shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-50"
              >
                {isPending ? (
                  <>
                    <i className="fa-solid fa-circle-notch fa-spin text-sm"></i>
                    <span>Activating Free Trial...</span>
                  </>
                ) : (
                  <>
                    <i className="fa-solid fa-check text-sm"></i>
                    <span>Confirm & Activate Free Access</span>
                  </>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Paid Subscription Flow */
          <div className="space-y-3.5">
            {/* Direct Payment Action Selection */}
            <div
              className={`space-y-3 transition-opacity duration-200 ${
                !agreedToTerms ? 'opacity-50 pointer-events-none' : 'opacity-100'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-muted-foreground block">
                  Select Payment Method
                </span>
                <span className="text-[11px] text-muted-foreground font-medium">
                  Instant Activation
                </span>
              </div>

              {isIndiaCheckout && initiatingGateway !== 'razorpay' && (
                <p className="text-xs text-muted-foreground">
                  For payments within India, use Razorpay to pay in INR.
                </p>
              )}

              {!isIndiaCheckout && initiatingGateway !== 'razorpay' && (
                <div className="rounded-2xl border border-border bg-card/60 p-4 transition-all shadow-sm space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-card border border-border text-foreground flex items-center justify-center shrink-0 text-xl shadow-xs">
                        <i className="fa-brands fa-paypal text-[#0070ba] dark:text-[#38a3ff]"></i>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm sm:text-base font-black text-foreground">PayPal</span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-muted text-muted-foreground border border-border/50">
                            International (USD)
                          </span>
                        </div>
                        <span className="text-xs text-muted-foreground block truncate mt-0.5">
                          PayPal Balance, Credit & Debit Cards
                        </span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-base sm:text-lg font-black text-foreground block">
                        ${formattedUsd}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-medium">
                        /{isYearly ? 'yr' : 'mo'}
                      </span>
                    </div>
                  </div>

                  {/* PayPal Buttons Container */}
                  <div className="pt-1">
                    {!paypalClientId ? (
                      <p role="alert" className="text-xs text-destructive">
                        PayPal checkout is currently unavailable.
                      </p>
                    ) : paypalError ? (
                      <div className="p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-xs text-destructive flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <i className="fa-solid fa-circle-exclamation shrink-0"></i>
                          <span role="alert" className="break-words">{paypalError}</span>
                        </div>
                        <button
                          type="button"
                          onClick={initPayPal}
                          className="font-bold underline shrink-0 hover:opacity-80 cursor-pointer"
                        >
                          Retry
                        </button>
                      </div>
                    ) : (
                      <PayPalScriptProvider options={paypalScriptOptions}>
                        <PayPalSubscriptionButtons
                          preCreatedSubscriptionId={paypalSubscriptionId || ''}
                          onInitiateCallback={(isCardPayment) => {
                            paypalAttempt.current = beginSiteAttempt('checkout', { ...planAnalytics, gateway: 'paypal' });
                            trackFeatureEvent('begin_checkout', buildEcommercePayload('paypal'));
                            // PayPal can expand its card form inside the payment buttons container.
                            setInitiatingGateway(isCardPayment ? 'paypal-card' : 'paypal');
                          }}
                          onApproveCallback={async (subscriptionID, orderID) => {
                            const paymentAnalytics = { ...planAnalytics, gateway: 'paypal' };
                            const finish = paypalAttempt.current ?? beginSiteAttempt('checkout', paymentAnalytics);
                            paypalAttempt.current = null;
                            const effectiveSubId = subscriptionID || paypalSubscriptionId || orderID || '';
                            const effectiveOrderId = orderID || effectiveSubId;
                            setInitiatingGateway('paypal');
                            try {
                              const captureRes = await callCaptureSubscription(
                                {
                                  order_id: effectiveOrderId,
                                  subscription_id: effectiveSubId,
                                  payment_gateway: 'PayPal',
                                },
                                lang
                              );

                              if (!captureRes.success) {
                                try {
                                  const refreshed = await refreshUserProfileAction(lang);
                                  if (refreshed.success && refreshed.data?.membership?.plan_name) {
                                    finish('recovered');
                                    await handlePostActivationSuccess('PayPal subscription activated successfully!', 'recovered');
                                    return;
                                  }
                                } catch {}

                                finish('failure', 'capture');
                                toast.error(captureRes.error || 'PayPal verification failed.');
                                setInitiatingGateway(null);
                                onClose();
                                return;
                              }

                              finish(captureRes.captureConfirmed ? 'success' : 'recovered');
                              if (captureRes.captureConfirmed) {
                                trackSiteOutcome('paid_membership_activation', true, paymentAnalytics);
                                trackFeatureEvent('purchase', {
                                  transaction_id: effectiveOrderId,
                                  ...buildEcommercePayload('paypal'),
                                });
                              }
                              await handlePostActivationSuccess(
                                captureRes.message || 'PayPal subscription activated successfully!',
                                captureRes.captureConfirmed ? 'paid' : 'recovered',
                              );
                            } catch (err: any) {
                              console.error('[PayPal onApprove] Error:', err);
                              try {
                                const refreshed = await refreshUserProfileAction(lang);
                                if (refreshed.success && refreshed.data?.membership?.plan_name) {
                                  finish('recovered');
                                  await handlePostActivationSuccess('PayPal subscription activated successfully!', 'recovered');
                                  return;
                                }
                              } catch {}

                              finish('failure', 'capture');
                              const msg = err?.message || '';
                              if (/unexpected response/i.test(msg)) {
                                toast.error('Session expired. Please sign in again.');
                                router.push(`/${lang}/login?redirectUrl=/${lang}/become-member`);
                              } else {
                                toast.error(msg || 'Payment capture failed.');
                              }
                              setInitiatingGateway(null);
                              onClose();
                            }
                          }}
                          onErrorCallback={(err: any) => {
                            paypalAttempt.current?.('failure', 'gateway');
                            paypalAttempt.current = null;
                            console.error('[PayPal Error]:', err);
                            setPaypalSubscriptionId(null);
                            setPaypalError('PayPal checkout failed. You can retry or choose an available payment method.');
                            setInitiatingGateway(null);
                          }}
                          onCancelCallback={() => {
                            paypalAttempt.current?.('cancelled');
                            paypalAttempt.current = null;
                            toast.info('PayPal payment was cancelled.');
                            setInitiatingGateway(null);
                            onClose();
                          }}
                        />
                      </PayPalScriptProvider>
                    )}
                  </div>
                </div>
              )}

              {!isIndiaCheckout && initiatingGateway !== 'razorpay' && (
                <div className="relative my-2 text-center">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-border/60"></div>
                  </div>
                  <div className="relative flex justify-center text-xs">
                    <span className="bg-card px-3 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      or pay with inr (For indian Users Only)
                    </span>
                  </div>
                </div>
              )}

              {/* 2. Razorpay (Indian Users - INR) */}
              <button
                type="button"
                onClick={handleSelectRazorpay}
                disabled={Boolean(initiatingGateway) || !agreedToTerms}
                className="w-full p-4 rounded-2xl border border-border bg-card hover:bg-muted/60 hover:border-foreground/20 text-left flex items-center justify-between gap-3.5 transition-all cursor-pointer group shadow-sm disabled:opacity-50 active:scale-[0.99]"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-card border border-border text-foreground flex items-center justify-center shrink-0 text-xl group-hover:scale-105 transition-transform shadow-xs">
                    {initiatingGateway === 'razorpay' ? (
                      <i className="fa-solid fa-circle-notch fa-spin text-base text-emerald-600"></i>
                    ) : (
                      <i className="fa-solid fa-credit-card text-emerald-600 dark:text-emerald-400"></i>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm sm:text-base font-black text-foreground">Razorpay</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-muted text-muted-foreground border border-border/50">
                        India (INR)
                      </span>
                    </div>
                    <span className="text-xs text-muted-foreground block truncate mt-0.5">
                      UPI, NetBanking, Cards
                    </span>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-base sm:text-lg font-black text-foreground block">
                    ₹{formattedInr}
                  </span>
                  <span className="text-xs font-bold text-foreground flex items-center gap-1 justify-end group-hover:translate-x-0.5 transition-transform">
                    {initiatingGateway === 'razorpay' ? 'Loading...' : 'Pay with Razorpay'}{' '}
                    <i className="fa-solid fa-arrow-right text-[10px]"></i>
                  </span>
                </div>
              </button>
            </div>

            {/* Terms Agreement Checkbox & Cancel */}
            <div className="pt-1 space-y-2.5">
              <label className="flex items-start gap-2.5 p-2 rounded-xl bg-muted/20 border border-border/40 text-xs text-muted-foreground cursor-pointer select-none hover:bg-muted/30 transition-colors">
                <input
                  type="checkbox"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer shrink-0"
                />
                <span className="leading-relaxed">
                  I agree to the Subscription{' '}
                  <span className="text-foreground underline font-medium">Payment Terms</span> and{' '}
                  <span className="text-foreground underline font-medium">Refund Policy</span>.
                </span>
              </label>

              <button
                type="button"
                onClick={onClose}
                disabled={Boolean(initiatingGateway)}
                className="w-full py-2.5 rounded-xl border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground text-xs sm:text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Security Footer */}
        <div className="mt-4 pt-3 border-t border-border/50 text-center">
          <span className="text-[11px] sm:text-xs text-muted-foreground font-semibold flex items-center justify-center gap-1.5">
            <i className="fa-solid fa-shield-halved text-emerald-500 text-xs"></i>
            Instant Activation • Cancel Anytime
          </span>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
}
