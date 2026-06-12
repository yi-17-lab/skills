import React, { useState } from "react";
import { X, Sparkles, AlertCircle, CheckCircle, Loader2 } from "lucide-react";
import { Skill } from "../types";

interface AddSkillModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (skill: Omit<Skill, "downloadCount" | "rating" | "ratingCount" | "authorId" | "authorName" | "createdAt">) => Promise<void>;
}

export default function AddSkillModal({ isOpen, onClose, onAdd }: AddSkillModalProps) {
  const [activeTab, setActiveTab] = useState<"manual" | "ai">("ai");
  const [topic, setTopic] = useState("");
  const [loadingAI, setLoadingAI] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Form states
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [price, setPrice] = useState(3);
  const [tagsInput, setTagsInput] = useState("");

  if (!isOpen) return null;

  const handleAIGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topic.trim()) {
      setErrorMsg("请先输入一个感兴趣的主题（如：一键清理系统缓存脚本）");
      return;
    }

    setLoadingAI(true);
    setErrorMsg("");
    setSuccessMsg("");

    try {
      const res = await fetch("/api/skills/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim() }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "AI 生成服务发生错误");

      setTitle(data.title || "");
      setDescription(data.description || "");
      setContent(data.content || "");
      setPrice(data.price || 3);
      setTagsInput(data.tags ? data.tags.join("，") : "AI, 精品");

      setSuccessMsg("✨ AI 创作成功！已将生成的技术方案填充至下方，您可以校对并提交。");
      setActiveTab("manual"); // Switch to manual tab to show the fields

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "生成失败，请确认 API 密钥有效或稍后重试。");
    } finally {
      setLoadingAI(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim() || !content.trim()) {
      setErrorMsg("请填写完整的所有必要字段（标题、描述、技术内容）");
      return;
    }

    if (price < 1 || price > 10) {
      setErrorMsg("下载价格限制为 1 - 10 点数");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    setSuccessMsg("");

    const parsedTags = tagsInput
      .split(/[，,]/)
      .map(t => t.trim())
      .filter(t => t.length > 0)
      .slice(0, 4);

    try {
      const generatedId = "skill_" + Math.random().toString(36).substring(2, 11);
      await onAdd({
        id: generatedId,
        title: title.trim(),
        description: description.trim(),
        content: content.trim(),
        price,
        tags: parsedTags.length > 0 ? parsedTags : ["自定义"],
      });

      setSuccessMsg("🎉 成功发布一款 Skill 到交易市场！");
      // Reset form
      setTitle("");
      setDescription("");
      setContent("");
      setPrice(3);
      setTagsInput("");
      setTopic("");
      
      // Delay closure
      setTimeout(() => {
        onClose();
        setSuccessMsg("");
      }, 1500);

    } catch (err: any) {
      console.error(err);
      setErrorMsg(err.message || "由于许可限制或网络延迟，发布失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-neutral-950/85 backdrop-blur-md flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-[#131429]/95 border border-violet-500/20 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl animate-in fade-in duration-300 overflow-hidden select-none font-sans">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-violet-500/10 bg-[#090a16]/40">
          <div className="flex items-center gap-2">
            <div className="p-1.5 bg-violet-500/15 rounded-xl text-pink-400">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <h2 className="text-base font-black text-neutral-50">发布全新 Skill 资源</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-violet-500/10 text-neutral-450 hover:text-neutral-200 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab triggers */}
        <div className="flex px-6 border-b border-violet-500/10 bg-[#090a16]/45">
          <button
            onClick={() => {
              setActiveTab("ai");
              setErrorMsg("");
              setSuccessMsg("");
            }}
            className={`py-3.5 px-4 font-black text-xs border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "ai"
                ? "border-pink-500 text-pink-400"
                : "border-transparent text-violet-300/40 hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI 智能辅助建模生成
          </button>
          <button
            onClick={() => {
              setActiveTab("manual");
              setErrorMsg("");
              setSuccessMsg("");
            }}
            className={`py-3.5 px-4 font-black text-xs border-b-2 transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === "manual"
                ? "border-pink-500 text-pink-400"
                : "border-transparent text-violet-300/40 hover:text-white"
            }`}
          >
            手动发布与深度重修
          </button>
        </div>

        {/* Content Scrollable Panel */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          
          {errorMsg && (
            <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/25 text-rose-400 p-3.5 rounded-xl text-xs leading-relaxed animate-in slide-in-from-top-2 duration-200 font-semibold">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="flex items-start gap-2 bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 p-3.5 rounded-xl text-xs leading-relaxed animate-in slide-in-from-top-2 duration-200 font-semibold">
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {activeTab === "ai" && (
            <form onSubmit={handleAIGenerate} className="space-y-4 py-2">
              <p className="text-xs text-violet-250/65 leading-relaxed font-sans">
                无需复杂代码知识！只需告诉 Gemini 您想上架哪类 Skill 元件（例如：
                <span className="text-pink-400 font-mono font-bold">“Python自动读取剪贴板并转翻译API”</span> 或 
                <span className="text-pink-400 font-mono font-bold">Custom React Components</span>
                ），AI 智能引擎将全自动化为您生成高科技代码方案与高溢价技术文本，一键精细上架！
              </p>
              
              <div className="space-y-2">
                <label className="text-xs font-extrabold text-violet-250">💡 创意主题 (Topic)</label>
                <input
                  type="text"
                  placeholder="如：使用 Python 批量打包特定文件夹文件，或 React 毛玻璃边框主题代码"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl px-4 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 font-semibold"
                />
              </div>

              <button
                type="submit"
                disabled={loadingAI}
                className="w-full h-10 bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 hover:brightness-110 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-pink-500/10 disabled:opacity-50 cursor-pointer"
              >
                {loadingAI ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>Gemini 思考创作编制中...(约需5-10秒)</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    <span>AI 辅助一键生成高价值 Skill 方案</span>
                  </>
                )}
              </button>
            </form>
          )}

          {activeTab === "manual" && (
            <form onSubmit={handleManualSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-violet-300">资源标题</label>
                  <input
                    type="text"
                    required
                    placeholder="如：Excel 自动核对凭证 VBA 宏"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl px-4 py-2 text-xs text-neutral-100 placeholder-neutral-600 font-semibold"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-extrabold text-violet-300">分类标签 (英文或中文字符隔开，最多3个)</label>
                  <input
                    type="text"
                    placeholder="如：Excel, 办公自动化, VBA宏"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl px-4 py-2 text-xs text-neutral-100 placeholder-neutral-600 font-semibold"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-violet-300">下载点数价格 (1 ~ 10 点)</label>
                <div className="flex items-center gap-4">
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={price}
                    onChange={(e) => setPrice(Number(e.target.value))}
                    className="w-full h-1.5 bg-[#090a16] rounded-lg appearance-none cursor-pointer accent-pink-500"
                  />
                  <span className="bg-pink-500/10 text-pink-300 font-black px-4 py-1 rounded-xl text-xs border border-pink-500/20 w-16 text-center">
                    {price} 点
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-violet-300">简短说明 (Description)</label>
                <textarea
                  required
                  rows={2}
                  placeholder="介绍此 Skill 的适用范围、如何极大提升工作效率（50-150字内最佳）"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl p-3 text-xs text-neutral-100 placeholder-neutral-600 resize-none leading-relaxed font-semibold"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-violet-300">核心源码 / 提示词文本 (Content)</label>
                <textarea
                  required
                  rows={5}
                  placeholder="请输入真实的完整有效代码、高精度提示词模板等技术秘籍... 杜绝虚假 Mock"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl p-3 text-xs text-neutral-150 font-mono resize-none leading-relaxed"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-10 bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 hover:brightness-110 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5 transition-all shadow-md shadow-pink-500/10 disabled:opacity-55 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-white" />
                    <span>正安全同步发布写入云端...</span>
                  </>
                ) : (
                  <span>确认发布资源，上架售卖赚取点数</span>
                )}
              </button>
            </form>
          )}

        </div>
      </div>
    </div>
  );
}
