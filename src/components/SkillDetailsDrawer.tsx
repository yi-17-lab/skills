import React, { useState, useEffect, FormEvent } from "react";
import { X, Copy, Check, Star, MessageSquare, Send, Sparkles, Loader2, Award, Download, ArrowRight, ShieldAlert } from "lucide-react";
import { Skill, Review, UserProfile } from "../types";

interface SkillDetailsDrawerProps {
  skill: Skill | null;
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile | null;
  hasDownloaded: boolean;
  onPurchase: (skill: Skill) => Promise<void>;
  reviews: Review[];
  onAddReview: (skillId: string, rating: number, comment: string) => Promise<string>;
  onUpdateReviewReply: (reviewId: string, reply: string) => Promise<void>;
}

export default function SkillDetailsDrawer({
  skill,
  isOpen,
  onClose,
  userProfile,
  hasDownloaded,
  onPurchase,
  reviews,
  onAddReview,
  onUpdateReviewReply,
}: SkillDetailsDrawerProps) {
  const [copied, setCopied] = useState(false);
  const [purchasing, setPurchasing] = useState(false);
  const [purchasingError, setPurchasingError] = useState("");
  
  // Review form states
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [aiGeneratingReply, setAiGeneratingReply] = useState(false);
  const [reviewError, setReviewError] = useState("");

  useEffect(() => {
    setPurchasingError("");
    setReviewError("");
  }, [skill]);

  if (!isOpen || !skill) return null;

  // Render stars
  const renderStars = (rating: number, interactive = false, stateSetter?: (r: number) => void) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = interactive
            ? (hoverRating !== null ? star <= hoverRating : star <= newRating)
            : star <= rating;
          return (
            <Star
              key={star}
              onClick={() => interactive && stateSetter && stateSetter(star)}
              onMouseEnter={() => interactive && setHoverRating(star)}
              onMouseLeave={() => interactive && setHoverRating(null)}
              className={`w-3.5 h-3.5 transition-all ${filled ? "fill-amber-405 text-amber-400" : "text-violet-500/20"} ${
                interactive ? "cursor-pointer hover:scale-120 transition-transform" : ""
              }`}
            />
          );
        })}
      </div>
    );
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(skill.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadPurchase = async () => {
    if (!userProfile) {
      setPurchasingError("请先在下方快捷栏登录后再下载 Skill 商品");
      return;
    }
    if (userProfile.points < skill.price) {
      setPurchasingError(`余额不足！下载此 Skill 需要 ${skill.price} 点数，您当前仅有 ${userProfile.points} 点数。请在顶部充值！`);
      return;
    }

    setPurchasing(true);
    setPurchasingError("");

    try {
      await onPurchase(skill);
    } catch (err: any) {
      console.error(err);
      setPurchasingError(err.message || "由于安全扣款规则，扣减点数失败");
    } finally {
      setPurchasing(false);
    }
  };

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    if (!userProfile) {
      setReviewError("请登录账户后再进行评价发布");
      return;
    }
    if (!newComment.trim()) {
      setReviewError("请输入评论内容以完成评价");
      return;
    }

    setSubmittingReview(true);
    setReviewError("");

    try {
      // 1. Submit review to Firestore and earn +20 Credits
      const reviewId = await onAddReview(skill.id, newRating, newComment.trim());
      
      const commentForAI = newComment.trim();
      const ratingForAI = newRating;
      
      setNewComment("");
      setNewRating(5);
      
      // 2. Trigger Gemini AI to respond on behalf of the creator
      setAiGeneratingReply(true);
      try {
        const replyRes = await fetch("/api/reviews/ai-reply", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            comment: commentForAI,
            rating: ratingForAI,
            skillTitle: skill.title
          })
        });
        
        if (replyRes.ok) {
          const replyData = await replyRes.json();
          if (replyData.reply) {
            // Update the review document with the AI reply
            await onUpdateReviewReply(reviewId, replyData.reply);
          }
        }
      } catch (aiErr) {
        console.warn("AI generation failed, skipped responder reply:", aiErr);
      } finally {
        setAiGeneratingReply(false);
      }

    } catch (err: any) {
      console.error(err);
      setReviewError(err.message || "提交评分不符合规则验证");
    } finally {
      setSubmittingReview(false);
    }
  };

  const isUserPremium = userProfile?.membershipType === "trial" || userProfile?.membershipType === "standard";
  // Membership discount: premium users get 50% points off! Let's explain this inside the UI
  const discountedPrice = isUserPremium ? Math.max(1, Math.round(skill.price * 0.5)) : skill.price;

  return (
    <div className="fixed inset-y-0 right-0 w-full max-w-xl bg-[#131429]/95 border-l border-violet-500/20 backdrop-blur-xl shadow-2xl z-40 flex flex-col animate-in slide-in-from-right duration-300">
      
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-5 border-b border-violet-500/10 bg-[#090a16]/45">
        <div className="space-y-1 select-none">
          <span className="text-[10px] uppercase font-black text-pink-400 font-mono tracking-widest bg-pink-500/10 px-2.5 py-1 rounded-full border border-pink-500/20">
            {skill.tags[0] || "精选技术"}
          </span>
          <h2 className="text-base font-black text-neutral-55 mt-2.5 leading-tight">{skill.title}</h2>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 hover:bg-violet-500/10 text-neutral-450 hover:text-neutral-200 rounded-full transition-all cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Body Grid */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        
        {/* Description panel */}
        <div className="space-y-2 select-none">
          <h3 className="text-xs font-black text-violet-300 uppercase tracking-wider">💡 资源介绍：</h3>
          <p className="text-xs text-violet-200/50 leading-relaxed bg-[#090a16]/65 p-4 rounded-2xl border border-violet-500/10">
            {skill.description}
          </p>
        </div>

        {/* Purchase Controls / File Viewer */}
        <div className="space-y-3">
          <h3 className="text-xs font-black text-violet-300 uppercase tracking-wider select-none">📦 技术秘籍细节：</h3>

          {hasDownloaded ? (
            /* Unlocked View */
            <div className="border border-violet-500/15 rounded-2xl overflow-hidden bg-[#090a16] font-mono shadow-inner animate-in fade-in duration-300">
              <div className="flex items-center justify-between px-4 py-2 bg-[#12132d] border-b border-violet-500/10 text-[10px] text-violet-300 select-none">
                <span className="flex items-center gap-1 text-emerald-400 font-black">
                  <Check className="w-3 h-3" /> 已解锁全部合法内容 (100% 完整)
                </span>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 text-violet-350 hover:text-white bg-violet-500/10 p-1 px-3.5 rounded-xl hover:bg-violet-500/20 transition-all border border-violet-500/10 cursor-pointer text-[10px] font-extrabold"
                >
                  {copied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">已复制到剪贴板!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>复制源码/提示词</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="p-4 overflow-x-auto text-[11px] leading-relaxed text-violet-100 max-h-60 overflow-y-auto font-mono scrollbar-thin select-text">
                <code>{skill.content}</code>
              </pre>
            </div>
          ) : (
            /* Lock / Paid view */
            <div className="bg-gradient-to-b from-[#181932] to-[#101124] border border-violet-500/15 p-6 rounded-3xl text-center space-y-4 shadow-lg shadow-black/30 select-none">
              <div className="p-4 bg-violet-500/5 inline-flex rounded-2xl border border-violet-500/10 text-pink-400">
                <Download className="w-8 h-8 " />
              </div>
              
              <div className="space-y-1">
                <h4 className="text-sm font-black text-neutral-200">
                  {skill.price} 点数 解锁极速下载权限
                </h4>
                
                {isUserPremium ? (
                  <div className="flex items-center justify-center gap-2 mt-1.5">
                    <span className="text-xs text-violet-400/50 line-through">原价 {skill.price} 点数</span>
                    <span className="text-xs font-black text-pink-400 bg-pink-500/10 p-0.5 px-3 rounded-lg border border-pink-500/20">
                      VIP折上半价：{discountedPrice} 点数
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-violet-300/50 leading-normal max-w-sm mx-auto">
                    开通 <b>尊享会员卡</b>（最低仅0.1元/月），即可尊享全部商城 Skills <b>5折半价特惠下载</b>！
                  </p>
                )}
              </div>

              {purchasingError && (
                <div className="flex items-start gap-1 text-left bg-rose-500/10 border border-rose-500/25 text-rose-400 p-3 rounded-xl text-[10px] leading-relaxed font-semibold">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{purchasingError}</span>
                </div>
              )}

              <button
                disabled={purchasing}
                onClick={handleDownloadPurchase}
                className="w-full h-10 bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 hover:brightness-110 font-black text-xs text-white rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-pink-500/10 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {purchasing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>正在进行扣账模拟消费中...</span>
                  </>
                ) : (
                  <>
                    <span>支付 {discountedPrice} 点数，极速下载并直接复制</span>
                    <ArrowRight className="w-4 h-4 text-white" />
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Dynamic Reviews and Feedback list */}
        <div className="space-y-4 pt-4 border-t border-violet-500/10">
          <div className="flex items-center justify-between select-none">
            <h3 className="text-xs font-black text-violet-300 uppercase tracking-wider flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-pink-400" />
              <span>用户评价与高能实测反馈 ({reviews.length})</span>
            </h3>
            <div className="flex items-center gap-1">
              <span className="text-xs font-mono font-black text-amber-400">{skill.rating.toFixed(1)}</span>
              <span className="text-[10px] text-violet-350/45 font-bold">/ ({skill.ratingCount}次评价)</span>
            </div>
          </div>

          {/* Review writing form */}
          {userProfile ? (
            <form onSubmit={handleSubmitReview} className="bg-[#0d0e20] p-4 border border-violet-500/10 rounded-2xl space-y-3 shadow-inner">
              <div className="flex items-center justify-between select-none">
                <span className="text-xs font-black text-violet-200">撰写我的评分反馈：</span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-violet-400 font-bold">点击评星: </span>
                  {renderStars(newRating, true, setNewRating)}
                </div>
              </div>

              {reviewError && (
                <p className="text-[10px] text-rose-400 bg-rose-500/10 p-2 rounded-lg border border-rose-500/20 font-semibold">{reviewError}</p>
              )}

              <div className="relative">
                <textarea
                  rows={2}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="请输入您的技术心得或实战反馈... 提交合格点评将即刻获赠 +20 积分反馈大奖！"
                  className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl p-3 pr-10 text-xs text-neutral-150 placeholder-neutral-550 resize-none leading-relaxed font-semibold"
                />
                <button
                  type="submit"
                  disabled={submittingReview || !newComment.trim()}
                  className="absolute right-2.5 bottom-3.5 p-1.5 bg-gradient-to-r from-violet-600 to-pink-600 text-white rounded-lg hover:brightness-110 disabled:opacity-40 transition-all cursor-pointer"
                  title="发送点评"
                >
                  {submittingReview ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-white" />
                  )}
                </button>
              </div>
              <p className="text-[10px] text-pink-400 flex items-center gap-1 font-black select-none">
                <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>发表点评即可自动划转 +20 积分奖励到您的个人账户！</span>
              </p>
            </form>
          ) : (
            <div className="text-center p-4 bg-[#090a16]/20 border border-violet-500/5 rounded-xl select-none">
              <p className="text-xs text-violet-350/45 font-bold">当前属于游客状态，请登录后进行评价，写评论即可赚 +20 积分。</p>
            </div>
          )}

          {/* Active List */}
          <div className="space-y-3.5 max-h-80 overflow-y-auto pr-1">
            {reviews.length === 0 ? (
              <div className="text-center py-8 text-violet-350/30 text-xs select-none">
                暂无点评。欢迎成为第一个留下宝贵测试反馈的人！
              </div>
            ) : (
              reviews.map((rev) => {
                const isSpecialLover = rev.userName.includes("置顶") || rev.userId === "mock_admin_reviewer";
                
                return (
                  <div key={rev.id} className="bg-[#0c0d1f] border border-violet-500/10 p-4 rounded-2xl space-y-2.5 hover:bg-[#12132e] transition-colors animate-in fade-in duration-200">
                    <div className="flex items-center justify-between select-none">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-black text-neutral-200">{rev.userName}</span>
                        {isSpecialLover && (
                          <span className="text-[9px] font-black bg-amber-500/10 text-amber-400 border border-amber-500/20 p-0.5 px-2 rounded-full flex items-center gap-0.5">
                            <Sparkles className="w-2.5 h-2.5" /> 至尊点评官
                          </span>
                        )}
                      </div>
                      {renderStars(rev.rating)}
                    </div>

                    <p className="text-xs text-violet-100/80 leading-relaxed font-sans">{rev.comment}</p>

                    {/* Developer AI Response */}
                    {rev.reply && (
                      <div className="bg-[#151731] border border-indigo-500/15 p-3.5 rounded-xl flex items-start gap-2.5 mt-2 animate-in slide-in-from-bottom-2 duration-300">
                        <div className="p-1.5 bg-indigo-500/10 rounded-xl text-pink-400 shrink-0 mt-0.5 border border-indigo-500/25">
                          <Sparkles className="w-3 h-3" />
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 select-none">
                            <span className="text-[10px] font-black text-pink-400">开发者AI智能回复</span>
                            <span className="text-[9px] text-violet-350/35 font-bold">(秒级自动生成)</span>
                          </div>
                          <p className="text-xs text-violet-200/50 leading-relaxed">{rev.reply}</p>
                        </div>
                      </div>
                    )}
                    
                    {/* Placeholder AI responder loader */}
                    {!rev.reply && aiGeneratingReply && (
                      <div className="flex items-center gap-2 text-[10px] text-pink-450 bg-pink-500/5 p-2 rounded-xl mt-1 justify-center border border-pink-500/10 select-none font-bold">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-pink-400" />
                        <span>开发者 AI 正根据评价高能创作回复中...</span>
                      </div>
                    )}

                    <div className="text-[10px] text-violet-350/45 text-right select-none font-medium">
                      {new Date(rev.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
