import { useState } from "react";
import { Crown, Gift, Award, Calendar, ChevronRight, Check, Loader2, Sparkles } from "lucide-react";
import { EXCHANGE_CATALOG } from "../data";
import { ExchangeItem, UserProfile } from "../types";

interface ExchangeCatalogProps {
  userProfile: UserProfile | null;
  onExchange: (item: ExchangeItem) => Promise<void>;
  userCredits: number; // calculated of recharge points or comments
}

export default function ExchangeCatalog({ userProfile, onExchange, userCredits }: ExchangeCatalogProps) {
  const [loadingItemId, setLoadingItemId] = useState<string | null>(null);
  const [successExchangeId, setSuccessExchangeId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const handleRedeem = async (item: ExchangeItem) => {
    if (!userProfile) {
      setErrorMsg("请先登录账户以进行积分兑换");
      return;
    }
    if (userCredits < item.pointsCost) {
      setErrorMsg(`积分余额不足！本项需要 ${item.pointsCost} 积分，您的当前积分：${userCredits}`);
      return;
    }

    setLoadingItemId(item.id);
    setErrorMsg("");
    setSuccessExchangeId(null);

    try {
      await onExchange(item);
      setSuccessExchangeId(item.id);
      setTimeout(() => setSuccessExchangeId(null), 3000);
    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "兑换处理异常，请稍后刷新重试");
    } finally {
      setLoadingItemId(null);
    }
  };

  const renderIcon = (iconName: string) => {
    switch (iconName) {
      case "Calendar":
        return <Calendar className="w-5 h-5 text-indigo-400" />;
      case "Crown":
        return <Crown className="w-5 h-5 text-amber-500" />;
      case "Gift":
        return <Gift className="w-5 h-5 text-pink-400" />;
      case "Award":
        return <Award className="w-5 h-5 text-rose-500" />;
      default:
        return <Sparkles className="w-5 h-5 text-[#a78bfa]" />;
    }
  };

  return (
    <div className="space-y-6 select-none font-sans">
      {/* Header credits card */}
      <div className="bg-gradient-to-br from-[#1c1d35] via-[#101124] to-[#141128] border border-violet-500/15 rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[0_8px_32px_rgba(0,0,0,0.2)]">
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-pink-400 font-extrabold tracking-wide">
            <Sparkles className="w-4 h-4 animate-spin-slow text-amber-400" />
            <span>积分玩法说明 (Exchange Rules)</span>
          </div>
          <h3 className="text-base font-black text-neutral-50 tracking-tight">积分兑换精选中心</h3>
          <p className="text-xs text-violet-250/60 leading-relaxed max-w-lg">
            在商城内进行<b>点数充值</b>，或成功参与 <b>Skills 评价反馈</b>（每次高能+20积分），均可自动攒取积分奖励！积分可直接免费兑换高阶尊贵 VIP 会员资格或专属卓越勋章。
          </p>
        </div>

        <div className="bg-[#090a16] p-4 px-8 rounded-2xl border border-violet-500/15 text-center w-full md:w-auto shrink-0 flex flex-col items-center justify-center shadow-inner">
          <span className="text-[10px] tracking-widest text-[#a5aacb]/50 uppercase font-black">My Account Credits</span>
          <span className="text-3xl font-black text-pink-400 mt-1 font-mono tracking-tight flex items-center justify-center gap-1">
            {userCredits} <span className="text-xs font-black text-[#a5aacb]/60">积分</span>
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3.5 rounded-xl text-xs transition-all flex items-center gap-1.5 font-semibold">
          ⚠️ {errorMsg}
        </div>
      )}

      {/* Grid items */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {EXCHANGE_CATALOG.map((item) => {
          const isLacking = userCredits < item.pointsCost;
          const isLoading = loadingItemId === item.id;
          const isSuccess = successExchangeId === item.id;

          return (
            <div
              key={item.id}
              className="bg-[#121428]/95 border border-violet-500/15 hover:border-violet-500/35 hover:bg-[#161830] p-5 rounded-3xl flex flex-col justify-between gap-5 transition-all duration-300 relative overflow-hidden group shadow-md hover:shadow-[0_0_25px_rgba(139,92,246,0.12)]"
            >
              {/* Badge label inside */}
              {item.badge && (
                <span className="absolute top-0 right-0 bg-pink-500/15 text-pink-400 text-[9px] font-black px-3.5 py-1.5 rounded-bl-3xl border-l border-b border-pink-500/25 tracking-wider uppercase">
                  {item.badge}
                </span>
              )}

              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 bg-[#090a16] rounded-2xl border border-violet-500/15 transition-colors group-hover:border-violet-500/30">
                    {renderIcon(item.icon)}
                  </div>
                  <div>
                    <h4 className="text-sm font-extrabold text-[#f1f2f8] group-hover:text-pink-400 transition-colors">
                      {item.name}
                    </h4>
                    <p className="text-[11px] font-black text-pink-400 font-mono mt-0.5">
                      {item.pointsCost} <span className="font-semibold text-violet-300/40">积分币</span>
                    </p>
                  </div>
                </div>

                <p className="text-xs text-violet-200/50 leading-relaxed pr-6 mt-1">
                  {item.description}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-violet-500/10 pt-4">
                <span className="text-[10px] text-violet-350/45 font-bold">
                  当前余额：{userCredits} 积分
                </span>

                <button
                  disabled={isLoading || isSuccess}
                  onClick={() => handleRedeem(item)}
                  className={`px-4.5 py-1.5 rounded-xl text-xs font-black transition-all transform active:scale-95 flex items-center gap-1.5 cursor-pointer ${
                    isSuccess
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/25"
                      : isLacking
                      ? "bg-[#090a16] text-[#6d7195]/40 border border-violet-500/5 cursor-not-allowed"
                      : "bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 hover:brightness-110 shadow-md shadow-indigo-500/15 text-white"
                  }`}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                      <span>正在划扣...</span>
                    </>
                  ) : isSuccess ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>兑换成功且生效</span>
                    </>
                  ) : (
                    <>
                      <span>开仓兑换</span>
                      <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                    </>
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
