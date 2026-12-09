"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { getSiteInfo } from "@/lib/db";
import { X, Sparkles, Phone, User, ShieldAlert, KeyRound, Mail } from "lucide-react";

export default function LoginModal() {
  const { isLoginModalOpen, closeLoginModal, sendOTP, verifyOTP, quickLogin } = useAuth();
  // "simple" = name + number only (no code), set in Admin → Store Info & Contact.
  const simpleLogin = getSiteInfo().login.mode === "simple";

  const [nameInput, setNameInput] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  // Which ways of sending the code are set up (SMS costs money; email via Gmail is free).
  const [channels, setChannels] = useState<{ sms: boolean; email: boolean }>({ sms: true, email: false });
  const [method, setMethod] = useState<"phone" | "email">("phone");

  useEffect(() => {
    if (!isLoginModalOpen) return;
    fetch("/api/auth/otp/channels")
      .then((r) => r.json())
      .then((d) => {
        if (!d.success) return;
        setChannels(d.channels);
        if (!d.channels.sms && d.channels.email) setMethod("email");
        if (d.channels.sms && !d.channels.email) setMethod("phone");
      })
      .catch(() => {});
  }, [isLoginModalOpen]);

  const target = method === "phone" ? { phone: phoneInput } : { email: emailInput.trim().toLowerCase() };
  const targetLabel = method === "phone" ? `+91 ${phoneInput}` : emailInput.trim();
  const [otpInput, setOtpInput] = useState("");
  const [step, setStep] = useState<"details" | "otp">("details");
  const [infoMsg, setInfoMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  if (!isLoginModalOpen) return null;

  const requestCode = async () => {
    setErrorMsg("");
    setInfoMsg("");
    if (!nameInput.trim()) {
      setErrorMsg("Please enter your name.");
      return;
    }
    if (method === "phone" && phoneInput.length !== 10) {
      setErrorMsg("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (method === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailInput.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    setLoading(true);
    const res = await sendOTP(target);
    setLoading(false);
    if (res.success) {
      setStep("otp");
      setOtpInput("");
      setInfoMsg([res.message, res.devHint].filter(Boolean).join(" "));
    } else {
      setErrorMsg(res.error || "Failed to send the code.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (simpleLogin) {
      setErrorMsg("");
      if (!nameInput.trim()) return setErrorMsg("Please enter your name.");
      if (!/^[6-9]\d{9}$/.test(phoneInput)) return setErrorMsg("Please enter a valid 10-digit mobile number.");
      setLoading(true);
      const res = await quickLogin({ name: nameInput.trim(), phone: phoneInput });
      setLoading(false);
      if (res.success) {
        setNameInput("");
        setPhoneInput("");
      } else {
        setErrorMsg(res.error || "Login failed.");
      }
      return;
    }
    if (step === "details") {
      await requestCode();
      return;
    }
    setErrorMsg("");
    if (otpInput.length !== 6) {
      setErrorMsg("Please enter the 6-digit code.");
      return;
    }
    setLoading(true);
    const res = await verifyOTP({ ...target, otp: otpInput, name: nameInput.trim() });
    setLoading(false);
    if (res.success) {
      setNameInput("");
      setPhoneInput("");
      setEmailInput("");
      setOtpInput("");
      setStep("details");
      setInfoMsg("");
    } else {
      setErrorMsg(res.error || "Verification failed.");
    }
  };

  const handleClose = () => {
    setNameInput("");
    setPhoneInput("");
    setEmailInput("");
    setOtpInput("");
    setStep("details");
    setErrorMsg("");
    setInfoMsg("");
    closeLoginModal();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-brand-pink/15 p-6 md:p-8 space-y-6 shadow-2xl relative animate-slide-up">
        {/* Close Button */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 p-1.5 hover:bg-slate-100 rounded-full text-slate-500 hover:text-brand-charcoal transition-colors border-0 cursor-pointer bg-white"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Modal Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto w-10 h-10 bg-brand-pinkLight rounded-full flex items-center justify-center border border-brand-pink/10">
            <Sparkles className="w-5 h-5 text-brand-pink" />
          </div>
          <h3 className="font-display font-bold text-xl text-brand-charcoal">Identification Details</h3>
          <p className="text-xs text-brand-gray font-medium">
            {step === "details"
              ? `Please enter your name and ${simpleLogin || method === "phone" ? "phone number" : "email"} to continue`
              : `Enter the 6-digit code sent to ${targetLabel}`}
          </p>
        </div>

        {/* Error Messages */}
        {errorMsg && (
          <div className="p-3 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <p className="font-semibold">{errorMsg}</p>
          </div>
        )}

        {infoMsg && !errorMsg && (
          <div className="p-3 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-xl text-xs font-semibold">
            {infoMsg}
          </div>
        )}

        {/* Guest Identification Form */}
        <form onSubmit={handleSubmit} className="space-y-4 text-xs text-brand-charcoal">
          {step === "details" && (
            <>
          {/* Full Name */}
          <div className="space-y-1.5 flex flex-col">
            <label className="font-bold uppercase text-brand-gray tracking-wider">Full Name *</label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                required
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                placeholder="e.g. Ananya Sharma"
                className="w-full pl-10 pr-4 py-3 rounded-xl border bg-slate-50 focus:outline-none focus:bg-white focus:border-brand-pink font-semibold"
              />
            </div>
          </div>

          {/* Choose how to get the code (only shown when both are set up) */}
          {!simpleLogin && channels.sms && channels.email && (
            <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
              {(["phone", "email"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => { setMethod(m); setErrorMsg(""); }}
                  className={`py-2 rounded-lg text-[11px] font-bold border-0 cursor-pointer transition-all flex items-center justify-center gap-1.5 ${method === m ? "bg-white text-brand-pink shadow-sm" : "bg-transparent text-brand-gray"}`}
                >
                  {m === "phone" ? <Phone className="w-3.5 h-3.5" /> : <Mail className="w-3.5 h-3.5" />}
                  {m === "phone" ? "Mobile" : "Email"}
                </button>
              ))}
            </div>
          )}

          {simpleLogin || method === "phone" ? (
            <div className="space-y-1.5 flex flex-col">
              <label className="font-bold uppercase text-brand-gray tracking-wider">Mobile Phone Number *</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 font-bold text-brand-charcoal">+91</span>
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="Enter 10-digit number"
                  className="w-full pl-12 pr-4 py-3 rounded-xl border bg-slate-50 focus:outline-none focus:bg-white focus:border-brand-pink font-semibold"
                />
              </div>
            </div>
          ) : (
            <div className="space-y-1.5 flex flex-col">
              <label className="font-bold uppercase text-brand-gray tracking-wider">Email Address *</label>
              <div className="relative">
                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border bg-slate-50 focus:outline-none focus:bg-white focus:border-brand-pink font-semibold"
                />
              </div>
            </div>
          )}

            </>
          )}

          {step === "otp" && (
            <div className="space-y-1.5 flex flex-col">
              <label className="font-bold uppercase text-brand-gray tracking-wider">Verification Code *</label>
              <div className="relative">
                <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  autoFocus
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit code"
                  className="w-full pl-10 pr-4 py-3 rounded-xl border bg-slate-50 focus:outline-none focus:bg-white focus:border-brand-pink font-semibold tracking-[0.3em]"
                />
              </div>
              <div className="flex justify-between pt-1">
                <button type="button" onClick={() => { setStep("details"); setErrorMsg(""); setInfoMsg(""); }} className="text-[10px] font-bold text-brand-gray hover:text-brand-pink bg-transparent border-0 cursor-pointer">
                  Change number
                </button>
                <button type="button" disabled={loading} onClick={requestCode} className="text-[10px] font-bold text-brand-pink hover:underline bg-transparent border-0 cursor-pointer disabled:opacity-50">
                  Resend code
                </button>
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 bg-gradient-to-r from-brand-pink to-brand-lavender text-white rounded-xl text-xs font-bold hover:shadow-lg hover:shadow-brand-pink/20 transition-all flex items-center justify-center gap-1.5 border-0 cursor-pointer disabled:opacity-50"
          >
            {loading ? "Please wait..." : simpleLogin ? "Continue" : step === "details" ? "Send Verification Code" : "Verify & Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
