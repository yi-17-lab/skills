import React, { useState } from "react";
import { X, QrCode, Coins, Check, Zap, Wallet, Loader2 } from "lucide-react";

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (amount: number, points: number, method: "alipay" | "wechat") => Promise<void>;
  currentPoints: number;
}

export default function CheckoutModal({ isOpen, onClose, onSuccess, currentPoints }: CheckoutModalProps) {
  const [amountInput, setAmountInput] = useState("1.00");
  const [payMethod, setPayMethod] = useState<"alipay" | "wechat">("alipay");
  const [step, setStep] = useState<"input" | "scan">("input");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  if (!isOpen) return null;

  const presets = [
    { amount: "0.01", points: 1, label: "0.01 元 (尝鲜)" },
    { amount: "0.10", points: 10, label: "0.1 元 (首充)" },
    { amount: "1.00", points: 100, label: "1 元 = 100 点" },
    { amount: "5.00", points: 500, label: "5 元 + 50积分" },
    { amount: "10.00", points: 1000, label: "10 元 + 150积分" },
    { amount: "50.00", points: 5000, label: "50 元 + 1000积分" }
  ];

  const handlePresetSelect = (amt: string) => {
    setAmountInput(amt);
    setErrorMsg("");
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAmountInput(e.target.value);
    setErrorMsg("");
  };

  const calculatedPoints = Math.floor(parseFloat(amountInput) * 100) || 0;
  // Calculate extra credit based on amount (1 RMB = 10 credits)
  const extraCredits = Math.floor(parseFloat(amountInput) * 10) + (parseFloat(amountInput) >= 10 ? 150 : parseFloat(amountInput) >= 5 ? 50 : 0);

  const startCheckout = () => {
    const parsedAmount = parseFloat(amountInput);
    if (isNaN(parsedAmount) || parsedAmount < 0.01) {
      setErrorMsg("最低 0.01 元起充，请重新输入");
      return;
    }
    setStep("scan");
  };

  const confirmSimulatedPayment = async () => {
    setLoading(true);
    setErrorMsg("");
    const finalAmount = parseFloat(amountInput);
    try {
      await onSuccess(finalAmount, calculatedPoints, payMethod);
      setStep("input"); // reset back
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || "点数充值入账失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/85 backdrop-blur-md flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-[#131429]/95 border border-violet-500/20 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 select-none">
        
        {/* Title block */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-violet-500/10 bg-[#090a16]/40">
          <div className="flex items-center gap-2">
            <Coins className="w-5 h-5 text-amber-400 animate-pulse" />
            <span className="text-sm font-black text-neutral-50">点数充值收银台</span>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-violet-500/10 text-neutral-450 hover:text-neutral-200 rounded-full transition-colors cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {step === "input" ? (
          <div className="p-5 space-y-4">
            {/* Quick Presets */}
            <div className="space-y-1.5">
              <label className="text-xs text-violet-300 font-extrabold flex items-center gap-1">
                <Zap className="w-3.5 h-3.5 text-pink-400" />
                快速选择充值额度：
              </label>
              <div className="grid grid-cols-2 gap-2">
                {presets.map((p, idx) => {
                  const isSelected = parseFloat(amountInput).toFixed(2) === parseFloat(p.amount).toFixed(2);
                  return (
                    <button
                      key={idx}
                      onClick={() => handlePresetSelect(p.amount)}
                      className={`text-left p-2.5 rounded-xl border text-xs transition-all transform active:scale-97 cursor-pointer ${
                        isSelected
                          ? "bg-gradient-to-r from-violet-500/20 to-pink-500/20 border-violet-500 text-pink-300 font-black shadow-inner shadow-violet-500/10"
                          : "bg-[#090a16] border-violet-500/5 text-violet-300/40 hover:border-violet-500/20 hover:text-white"
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span>{p.label}</span>
                        {isSelected && <Zap className="w-3 h-3 fill-pink-400 text-pink-400 shrink-0" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Manual input */}
            <div className="space-y-1.5 focus-within:text-pink-400">
              <label className="text-xs text-violet-300 font-extrabold block">手动输入金额 (最低0.01元起充)：</label>
              <div className="relative">
                <span className="absolute left-3 top-3 text-xs text-violet-400 font-black">￥</span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl pl-8 pr-12 py-2.5 text-xs text-neutral-100 font-mono font-black"
                  placeholder="0.01"
                  value={amountInput}
                  onChange={handleInputChange}
                />
                <span className="absolute right-3 top-3 text-xs text-violet-400 font-black">元</span>
              </div>
            </div>

            {/* Exchange rate info */}
            <div className="bg-[#090a16] rounded-2xl p-3.5 border border-violet-500/10 text-xs text-violet-200/50 space-y-1 shadow-inner">
              <div className="flex justify-between">
                <span>比例：</span>
                <span className="font-bold text-neutral-200">1 元 = 100 点数</span>
              </div>
              <div className="flex justify-between border-t border-violet-500/10 pt-2 mt-2 font-bold">
                <span className="text-amber-400">预计获得点数：</span>
                <span className="text-neutral-100 text-sm font-black">{calculatedPoints} 点</span>
              </div>
              {extraCredits > 0 && (
                <div className="flex justify-between text-[11px] text-pink-450 font-bold">
                  <span>额外赠送互动积分：</span>
                  <span>+{extraCredits} 积分</span>
                </div>
              )}
            </div>

            {/* Error notifications */}
            {errorMsg && (
              <p className="text-[11px] text-rose-400 bg-rose-500/10 p-2.5 rounded-xl border border-rose-500/25">
                {errorMsg}
              </p>
            )}

            {/* Pay methods selection */}
            <div className="space-y-1.5">
              <label className="text-xs text-violet-300 font-extrabold">选择充值支付方式：</label>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setPayMethod("alipay")}
                  className={`py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    payMethod === "alipay"
                      ? "bg-sky-500/15 border-sky-500/50 text-sky-450 font-black shadow-md shadow-sky-500/5"
                      : "bg-[#090a16] border border-violet-500/5 text-violet-300/40 hover:border-violet-500/20"
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 text-sky-400" />
                  支付宝支付
                </button>
                <button
                  onClick={() => setPayMethod("wechat")}
                  className={`py-2 px-3 rounded-xl border text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    payMethod === "wechat"
                      ? "bg-emerald-500/15 border-emerald-500/50 text-emerald-450 font-black shadow-md shadow-emerald-500/5"
                      : "bg-[#090a16] border border-violet-500/5 text-violet-300/40 hover:border-violet-500/20"
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5 text-emerald-450" />
                  微信支付
                </button>
              </div>
            </div>

            <button
              onClick={startCheckout}
              className="w-full py-2.5 bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 hover:brightness-110 text-white font-black text-xs rounded-xl shadow-lg shadow-indigo-500/15 transition-all transform active:scale-95 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>立即呼出模拟支付收银台</span>
              <Zap className="w-3.5 h-3.5 fill-current text-white animate-pulse" />
            </button>
          </div>
        ) : (
          /* Scan Step */
          <div className="p-5 text-center space-y-4">
            <h3 className="text-xs text-violet-300 font-extrabold">
              请使用{payMethod === "alipay" ? "支付宝" : "微信"}扫描下方模拟二维码：
            </h3>

            {/* QR code container */}
            <div className="flex flex-col items-center justify-center">
              <div className="relative group p-4 bg-white rounded-2xl shadow-xl border border-neutral-200 w-44 h-44 flex items-center justify-center">
                {/* Simulated payment overlay pulsing code */}
                <div className={`absolute top-0 left-0 w-full h-1 bg-gradient-to-r ${payMethod === "alipay" ? "from-sky-500 to-sky-400" : "from-emerald-500 to-emerald-400"} animate-bounce mt-[84px] blur-xs`}></div>
                <QrCode className={`w-36 h-36 ${payMethod === "alipay" ? "text-sky-600" : "text-emerald-700"}`} />
              </div>
              <div className="flex items-center gap-1.5 mt-3 text-xs font-black text-neutral-50 font-mono">
                <span>￥{parseFloat(amountInput).toFixed(2)}</span>
                <span className="text-violet-350/45 font-semibold font-sans">({calculatedPoints} 点 + {extraCredits} 积分)</span>
              </div>
            </div>

            {/* Secure warning info */}
            <div className="bg-[#090a16] p-3 border border-violet-500/10 rounded-2xl text-left shadow-inner">
              <p className="text-[11px] text-violet-300/50 leading-relaxed text-center">
                💡 <b>声明</b>：此二维码极为安全，属于<b>100%安全沙盒模拟支付</b>，不代表真实扣款。点击下方绿色确认按钮即可秒级充入点数！
              </p>
            </div>

            {/* Confirm button */}
            <div className="flex gap-2">
              <button
                onClick={() => setStep("input")}
                disabled={loading}
                className="flex-1 py-2 px-3 border border-violet-500/10 text-violet-400 hover:text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                返回修改
              </button>
              <button
                onClick={confirmSimulatedPayment}
                disabled={loading}
                className={`flex-2 py-2 px-4 text-white text-xs font-black rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer ${
                  payMethod === "alipay" ? "bg-sky-600 hover:bg-sky-500 shadow-sky-500/10" : "bg-emerald-600 hover:bg-emerald-500 shadow-emerald-500/10"
                }`}
              >
                {loading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>确认模拟扫描中...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    <span>模拟完成付款，秒级秒入</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Footer info */}
        <div className="bg-[#090a16] p-3 px-5 border-t border-violet-500/10 text-center">
          <p className="text-[10px] text-violet-350/45 font-semibold">
            1:100 金币点数系统 • Sandbox Simulator V1.4.0 • 您的当前点数: {currentPoints}
          </p>
        </div>

      </div>
    </div>
  );
}
