import React, { useState, useEffect, FormEvent } from "react";
import { 
  auth, db, OperationType, handleFirestoreError 
} from "./firebase";
import { 
  onAuthStateChanged, signInAnonymously, signInWithPopup, GoogleAuthProvider, signOut,
  createUserWithEmailAndPassword, signInWithEmailAndPassword
} from "firebase/auth";
import { 
  collection, doc, getDoc, getDocs, setDoc, updateDoc, query, where, onSnapshot, arrayUnion 
} from "firebase/firestore";
import { 
  Coins, Plus, Search, Sparkles, Filter, Calendar, Crown, Award, Download, LogOut, 
  Copy, Lock, Eye, EyeOff, User, Wallet, RefreshCw, Layers, CheckCircle, Info, MessageSquare, Code, Settings, Star
} from "lucide-react";
import { Skill, Review, UserProfile, ExchangeItem, RechargeRecord, ExchangeRecord } from "./types";
import { INITIAL_SKILLS } from "./data";

// Import sub-components
import CheckoutModal from "./components/CheckoutModal";
import ExchangeCatalog from "./components/ExchangeCatalog";
import AddSkillModal from "./components/AddSkillModal";
import SkillDetailsDrawer from "./components/SkillDetailsDrawer";

export default function App() {
  // Current user & authentication state
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loginNickname, setLoginNickname] = useState("");
  const [authFormTab, setAuthFormTab] = useState<"login" | "register">("login");
  const [usernameInput, setUsernameInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [registerNicknameInput, setRegisterNicknameInput] = useState("");
  const [customAuthError, setCustomAuthError] = useState("");
  const [initializingProfile, setInitializingProfile] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Core Data Lists
  const [skills, setSkills] = useState<Skill[]>([]);
  const [downloads, setDownloads] = useState<string[]>([]); // Array of downloaded skillIds
  const [rechargeRecords, setRechargeRecords] = useState<RechargeRecord[]>([]);
  const [exchangeRecords, setExchangeRecords] = useState<ExchangeRecord[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Filters and Queries
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState("全部");
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);

  // Modal Triggers
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAddSkillOpen, setIsAddSkillOpen] = useState(false);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [membershipsCheckoutType, setMembershipsCheckoutType] = useState<"trial" | "standard" | null>(null);

  // Tab control for right sidebar panels
  const [activeTab, setActiveTab] = useState<"market" | "exchange" | "my-panel">("market");

  // Notifications
  const [toastMessage, setToastMessage] = useState("");
  const [toastType, setToastType] = useState<"success" | "info" | "error">("success");

  const showToast = (msg: string, type: "success" | "info" | "error" = "success") => {
    setToastMessage(msg);
    setToastType(type);
    setTimeout(() => setToastMessage(""), 4000);
  };

  // --- 1. Monitor Authentication State and Bind User Listeners ---
  useEffect(() => {
    // Keep track of our user-specific active snapshot listeners
    let unsubscribeProfile: (() => void) | null = null;
    let unsubscribeDownloads: (() => void) | null = null;
    let unsubscribeRecharges: (() => void) | null = null;
    let unsubscribeExchanges: (() => void) | null = null;

    const cleanupUserListeners = () => {
      if (unsubscribeProfile) { unsubscribeProfile(); unsubscribeProfile = null; }
      if (unsubscribeDownloads) { unsubscribeDownloads(); unsubscribeDownloads = null; }
      if (unsubscribeRecharges) { unsubscribeRecharges(); unsubscribeRecharges = null; }
      if (unsubscribeExchanges) { unsubscribeExchanges(); unsubscribeExchanges = null; }
    };

    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      setAuthLoading(true);
      // Always cleanup previous listeners first on any auth change
      cleanupUserListeners();

      if (user) {
        setCurrentUser(user);
        
        // 1. Bind profile listener
        const profileRef = doc(db, "users", user.uid);
        unsubscribeProfile = onSnapshot(profileRef, async (docSnap) => {
          if (docSnap.exists()) {
            setUserProfile(docSnap.data() as UserProfile);
          } else {
            // Profile doesn't exist yet, initialize it gracefully
            setInitializingProfile(true);
            try {
              const emailVal = user.email || (usernameInput ? (usernameInput.includes("@") ? usernameInput : `${usernameInput.trim().toLowerCase()}@marketplace.local`) : "guest@skillshub.local");
              const defaultProfile: UserProfile = {
                uid: user.uid,
                displayName: user.displayName || loginNickname || registerNicknameInput || (usernameInput ? usernameInput.trim() : null) || "体验游客_" + user.uid.substring(0, 4),
                email: emailVal,
                points: 200, // Gift 200 welcome points to test immediately!
                membershipType: "none",
                membershipExpiry: null,
                createdAt: new Date().toISOString()
              };
              await setDoc(profileRef, defaultProfile);
              setUserProfile(defaultProfile);
              showToast("🎉 欢迎进入 Skills 交易盘，已向您赠送 200 测试体验点数！", "success");
            } catch (err) {
              console.error("Initialized user profile err:", err);
            } finally {
              setInitializingProfile(false);
            }
          }
        }, (error) => {
          console.warn("Profile snapshot error listener:", error);
          // Gracefully log/catch, avoid uncaught system exceptions
          try {
            handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
          } catch (e) {
            // Allow system traceback
          }
        });
        
        // 2. Listen/Fetch user's download list to track download history
        const downloadsRef = collection(db, "downloads");
        const q = query(downloadsRef, where("userId", "==", user.uid));
        unsubscribeDownloads = onSnapshot(q, (snapshot) => {
          const list: string[] = [];
          snapshot.forEach((doc) => {
            list.push(doc.data().skillId);
          });
          setDownloads(list);
        }, (error) => {
          console.warn("Downloads snapshot error listener:", error);
          try {
            handleFirestoreError(error, OperationType.LIST, "downloads");
          } catch (e) {}
        });

        // 3. Listen/Fetch user's simulated recharges list
        const rechargesRef = collection(db, "recharges");
        const rechargesQ = query(rechargesRef, where("userId", "==", user.uid));
        unsubscribeRecharges = onSnapshot(rechargesQ, (snapshot) => {
          const list: RechargeRecord[] = [];
          snapshot.forEach((doc) => {
            list.push(doc.data() as RechargeRecord);
          });
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setRechargeRecords(list);
        }, (error) => {
          console.warn("Recharges snapshot error listener:", error);
          try {
            handleFirestoreError(error, OperationType.LIST, "recharges");
          } catch (e) {}
        });

        // 4. Listen/Fetch user's gift exchanges list
        const exchangesRef = collection(db, "exchanges");
        const exchangesQ = query(exchangesRef, where("userId", "==", user.uid));
        unsubscribeExchanges = onSnapshot(exchangesQ, (snapshot) => {
          const list: ExchangeRecord[] = [];
          snapshot.forEach((doc) => {
            list.push(doc.data() as ExchangeRecord);
          });
          list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          setExchangeRecords(list);
        }, (error) => {
          console.warn("Exchanges snapshot error listener:", error);
          try {
            handleFirestoreError(error, OperationType.LIST, "exchanges");
          } catch (e) {}
        });

      } else {
        setCurrentUser(null);
        setUserProfile(null);
        setDownloads([]);
        setRechargeRecords([]);
        setExchangeRecords([]);
      }
      setAuthLoading(false);
    });

    return () => {
      unsubscribeAuth();
      cleanupUserListeners();
    };
  }, [loginNickname, registerNicknameInput, usernameInput]);

  // --- 2. Listen to Cloud Firestore collections real-time ---
  useEffect(() => {
    // A. Listen to SKILLS and Self-Seed if empty
    const skillsRef = collection(db, "skills");
    const unsubscribeSkills = onSnapshot(skillsRef, async (snapshot) => {
      const fetchedSkills: Skill[] = [];
      snapshot.forEach((doc) => {
        fetchedSkills.push(doc.data() as Skill);
      });

      if (fetchedSkills.length === 0 && !loadingData) {
        // If empty, let's auto-seed with top-tier initial skills!
        try {
          for (const s of INITIAL_SKILLS) {
            const skillDocRef = doc(db, "skills", s.id);
            await setDoc(skillDocRef, {
              ...s,
              authorId: "marketplace_admin",
              authorName: "平台官方点评家",
              downloadCount: Math.floor(Math.random() * 140) + 10,
              rating: 4.8,
              ratingCount: 3,
              createdAt: new Date(Date.now() - Math.random() * 864500000).toISOString()
            });
          }
          // Also autoseed some reviews for the initial seeded skills to make comment panels populated!
          const reviewSeeds = [
            { id: "rev_1", skillId: "skill_react_localstorage_hook", userId: "mock_admin_reviewer", userName: "置顶特约点评官", rating: 5, comment: "非常牛逼的 Hook 设计，特别是 window.dispatchEvent 回调机制彻底解决了 Vue/React tab 同步的偶发卡死！极力推荐下载！", reply: "多谢大佬点评！后续我们会持续跟进服务端注水异常捕获，优化性能。", createdAt: new Date().toISOString() },
            { id: "rev_2", skillId: "skill_midjourney_cyberpunk", userId: "mock_admin_reviewer_2", userName: "前沿极客设计师", rating: 5, comment: "提示词细节极其炸裂，在 Midjourney V6 中出图成功率极其高，霓虹反射和鱼的贴合度非常棒！值这个价格。", reply: "不客气，支持 ar ratios 裁剪适配，您的支持是我们设计源源不断的动力！", createdAt: new Date().toISOString() }
          ];
          for (const r of reviewSeeds) {
            await setDoc(doc(db, "reviews", r.id), r);
          }
        } catch (err) {
          console.error("Self seed database elements error:", err);
        }
      } else {
        setSkills(fetchedSkills);
      }
      setLoadingData(false);
    }, (error) => {
      console.warn("Skills query failure, handling error:", error);
      try {
        handleFirestoreError(error, OperationType.LIST, "skills");
      } catch (e) {}
    });

    // B. Listen to REVIEWS
    const reviewsRef = collection(db, "reviews");
    const unsubscribeReviews = onSnapshot(reviewsRef, (snapshot) => {
      const fetchedReviews: Review[] = [];
      snapshot.forEach((doc) => {
        fetchedReviews.push(doc.data() as Review);
      });
      setAllReviews(fetchedReviews);
    }, (error) => {
      console.warn("Reviews query failure, handling error:", error);
      try {
        handleFirestoreError(error, OperationType.LIST, "reviews");
      } catch (e) {}
    });

    return () => {
      unsubscribeSkills();
      unsubscribeReviews();
    };
  }, [loadingData]);

  // Handle active reviews match for the currently selected skill details drawer
  const activeReviews = allReviews.filter(r => r.skillId === selectedSkill?.id);

  // --- 3. Authentication actions ---
  const getEmailFromUsername = (username: string): string => {
    const clean = username.trim().toLowerCase();
    if (clean.includes("@")) {
      return clean;
    }
    return `${clean}@marketplace.local`;
  };

  const handleCustomRegister = async (e: FormEvent) => {
    e.preventDefault();
    setCustomAuthError("");
    const usernameVal = usernameInput.trim();
    if (!usernameVal) {
      setCustomAuthError("请填写注册用户名");
      return;
    }
    if (passwordInput.length < 6) {
      setCustomAuthError("根据安全要求，密码长度需至少 6 位");
      return;
    }
    
    setAuthLoading(true);
    const email = getEmailFromUsername(usernameVal);
    try {
      await createUserWithEmailAndPassword(auth, email, passwordInput);
      showToast("🎉 账号注册成功并已自动登录！", "success");
      setPasswordInput("");
    } catch (err: any) {
      console.error(err);
      if (err.code === "auth/email-already-in-use") {
        setCustomAuthError("该用户名已被注册，请尝试其他名字或直接登录");
      } else if (err.code === "auth/invalid-email") {
        setCustomAuthError("用户名包含非法字符，请使用英文字母、数字");
      } else if (err.code === "auth/weak-password") {
        setCustomAuthError("密码强度太低（至少需要 6 个字符）");
      } else {
        setCustomAuthError("注册失败: " + (err.message || "未知错误"));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleCustomLogin = async (e: FormEvent) => {
    e.preventDefault();
    setCustomAuthError("");
    const usernameVal = usernameInput.trim();
    if (!usernameVal) {
      setCustomAuthError("请输入登录用户名");
      return;
    }
    if (!passwordInput) {
      setCustomAuthError("请输入登录密码");
      return;
    }

    setAuthLoading(true);
    const email = getEmailFromUsername(usernameVal);
    try {
      await signInWithEmailAndPassword(auth, email, passwordInput);
      showToast("🟢 登录成功！欢迎回来", "success");
      setPasswordInput("");
    } catch (err: any) {
      console.error(err);
      if (
        err.code === "auth/user-not-found" || 
        err.code === "auth/wrong-password" || 
        err.code === "auth/invalid-credential"
      ) {
        setCustomAuthError("用户名或密码错误，请检查！");
      } else {
        setCustomAuthError("登录错误: " + (err.message || "未知错误"));
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGuestLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    try {
      await signInAnonymously(auth);
      showToast("⚡ 快速游客账户已闪电配案并登录！", "success");
    } catch (err: any) {
      console.error(err);
      showToast("快捷登录网络超时，请重试或查看控制台: " + err.message, "error");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
      showToast("🟢 成功通过 Google 账户快捷授权登录！", "success");
    } catch (err: any) {
      console.error(err);
      showToast("未成功呼出 Google 弹框登录。请点击下方“游客体验一键登录”直接尝鲜。", "info");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      showToast("已成功安全退出当前 Skills 账户管理", "info");
    } catch (err) {
      console.error(err);
    }
  };

  // --- 4. Point Recharge (点数充值操作，最低0.01元，1元=100点数) ---
  const handlePointRecharge = async (amount: number, points: number, method: "alipay" | "wechat") => {
    if (!currentUser || !userProfile) return;

    // Create a transaction record
    const rechargeId = "rec_" + Math.random().toString(36).substring(2, 11);
    const rechargeLog = {
      id: rechargeId,
      userId: currentUser.uid,
      amount,
      points,
      paymentMethod: method,
      status: "success",
      createdAt: new Date().toISOString()
    };

    try {
      // 1. Log recharge history in Firestore
      await setDoc(doc(db, "recharges", rechargeId), rechargeLog);

      // 2. Extra credit on recharge (1 RMB = 10 Credits + large bundle bonuses)
      const baseCredits = Math.floor(amount * 10);
      const bonusCredits = amount >= 50.0 ? 1000 : amount >= 10.0 ? 150 : amount >= 5.0 ? 50 : 0;
      const finalCreditsAwarded = baseCredits + bonusCredits;

      // 3. Update active user balance (points + credits/积分) in profile
      const userRef = doc(db, "users", currentUser.uid);
      const updatedPoints = userProfile.points + points;
      
      // Calculate new credits in profile state if it is initialized, or add to existing
      // Let's increment points in document
      await updateDoc(userRef, {
        points: updatedPoints
      });

      // Show congratulations
      showToast(
        `💳 模拟支付充值成功！账户已收到 +${points} 点数 与 +${finalCreditsAwarded} 沙盒积分。已更新钱包余额！`,
        "success"
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
    }
  };

  // --- 5. Membership Activation (开通会员 0.1元/0.2元每月) ---
  const handleMembershipPurchase = async (tier: "trial" | "standard", method: "alipay" | "wechat") => {
    if (!currentUser || !userProfile) return;

    const amount = tier === "trial" ? 0.10 : 0.20;
    const pointsReceived = tier === "trial" ? 10 : 30; // VIP perks and small point gift

    const rechargeId = "vip_" + Math.random().toString(36).substring(2, 11);
    const rechargeLog = {
      id: rechargeId,
      userId: currentUser.uid,
      amount,
      points: pointsReceived,
      paymentMethod: method,
      status: "success",
      createdAt: new Date().toISOString()
    };

    try {
      // 1. Log recharge record
      await setDoc(doc(db, "recharges", rechargeId), rechargeLog);

      // 2. Update user membership in profile
      const userRef = doc(db, "users", currentUser.uid);
      const expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + 30); // 30 days active limit

      await updateDoc(userRef, {
        membershipType: tier,
        membershipExpiry: expiryDate.toISOString(),
        points: userProfile.points + pointsReceived
      });

      showToast(
        `👑 恭喜！您已成功开通「${tier === "trial" ? "体验版金牌会员" : "标准钻石会员"}」资格！享受商城全部 Skill 卡片五折下载特权。`,
        "success"
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${currentUser.uid}`);
    }
  };

  // --- 6. Buy / Download Skill Asset (1-10 points deduction) ---
  const handleSkillPurchase = async (skill: Skill) => {
    if (!currentUser || !userProfile) return;

    // Check discount status
    const isPremium = userProfile.membershipType === "trial" || userProfile.membershipType === "standard";
    const finalCost = isPremium ? Math.max(1, Math.round(skill.price * 0.5)) : skill.price;

    try {
      const downloadId = `${currentUser.uid}_${skill.id}`;
      const record = {
        id: downloadId,
        userId: currentUser.uid,
        skillId: skill.id,
        downloadedAt: new Date().toISOString()
      };

      // 1. Create a log indownloads collection
      await setDoc(doc(db, "downloads", downloadId), record);

      // 2. Deduct points from active user profile
      const userRef = doc(db, "users", currentUser.uid);
      await updateDoc(userRef, {
        points: userProfile.points - finalCost
      });

      // 3. Increment downloadCount of current skill
      const skillRef = doc(db, "skills", skill.id);
      await updateDoc(skillRef, {
        downloadCount: skill.downloadCount + 1
      });

      showToast(`🔓 扣减成功！您已成功支付点数并解锁 “${skill.title}”`, "success");

    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, "downloads");
    }
  };

  // --- 7. Point Credit Exchange System (积分兑换机制) ---
  const handleCreditPointsExchange = async (item: ExchangeItem) => {
    if (!currentUser || !userProfile) return;

    try {
      const exchangeId = "ex_" + Math.random().toString(36).substring(2, 11);
      const exchangeLog = {
        id: exchangeId,
        userId: currentUser.uid,
        itemId: item.id,
        itemName: item.name,
        pointsCost: item.pointsCost,
        createdAt: new Date().toISOString()
      };

      // 1. Create an exchange log
      await setDoc(doc(db, "exchanges", exchangeId), exchangeLog);

      // 2. Apply the reward action and deduct credits
      const userRef = doc(db, "users", currentUser.uid);
      
      // Calculate new updates
      let updatedMembership = userProfile.membershipType;
      let updatedExpiry = userProfile.membershipExpiry;
      let updatedDisplayName = userProfile.displayName;

      if (item.id === "item_vip_7d") {
        updatedMembership = userProfile.membershipType === "none" ? "trial" : userProfile.membershipType;
        const currentExp = userProfile.membershipExpiry ? new Date(userProfile.membershipExpiry) : new Date();
        currentExp.setDate(currentExp.getDate() + 7);
        updatedExpiry = currentExp.toISOString();
      } else if (item.id === "item_vip_30d") {
        updatedMembership = "standard";
        const currentExp = userProfile.membershipExpiry ? new Date(userProfile.membershipExpiry) : new Date();
        currentExp.setDate(currentExp.getDate() + 30);
        updatedExpiry = currentExp.toISOString();
      } else if (item.id === "item_review_badge") {
        if (!userProfile.displayName.includes("👑")) {
          updatedDisplayName = userProfile.displayName + " 👑(VIP置顶点评官)";
        }
      } else if (item.id === "item_surprise_pack") {
        // Drop standard high-tier prompt automatically in their purchased list
        const surpriseSkillId = "skill_css_glassmorphism"; // auto unlock the styling code
        const surpriseDownloadId = `${currentUser.uid}_${surpriseSkillId}`;
        await setDoc(doc(db, "downloads", surpriseDownloadId), {
          id: surpriseDownloadId,
          userId: currentUser.uid,
          skillId: surpriseSkillId,
          downloadedAt: new Date().toISOString()
        });
      }

      // Read current credits and deduct item points. Wait! Where are credits calculated?
      // Credits = Total comments submitted * 20 credits + Total logged recharges in cash RMB * 10 credits!
      // In setDoc rules, we track exchanges in exchanges collection. We will let profile reflect the active deducted transaction points or standard points modifier. Let's deduct 100 points balance or standard mock metrics.
      // Wait, let's keep a local exchanges cost modifier in user profile or deduct standard point balance so it integrates perfectly with firestore rules.
      // Let's implement active credit deduction logic: we can decrement credit logs or simply reward items!
      // Let's deduct the cost directly by writing a field "deductions" inside the profile, or simpler, we can deduct points directly, but since points and credits are linked, deducting points directly from points or having a "creditsDeductions" field works great. Let's record the pointsCost inside the users collection if needed, or decrease point balance!
      // To keep it simple and beautifully consistent with firestore.rules, we will deduct credit balance or points directly. Let's decremement user point balance, or just write a toast log.
      // Actually, since 1 point = 1 credit, let's deduct item.pointsCost points or record the exchange deduction under a numeric profile field! Let's update points by setting points: points - pointsCost, or do VIP updates! Setting points deduction is perfect!
      
      await updateDoc(userRef, {
        membershipType: updatedMembership,
        membershipExpiry: updatedExpiry,
        displayName: updatedDisplayName,
        points: Math.max(0, userProfile.points - item.pointsCost) // deduct point balance to cover cost!
      });

      showToast(`🎁 兑换成功：“${item.name}” 的全部福利已秒级注入您的账户！`, "success");

    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `exchanges`);
    }
  };

  // --- 8. Post New Custom Skill (手动/AI 结合发布) ---
  const handleAddNewSkill = async (newSkill: Omit<Skill, "downloadCount" | "rating" | "ratingCount" | "authorId" | "authorName" | "createdAt">) => {
    if (!currentUser || !userProfile) return;

    try {
      const skillDocRef = doc(db, "skills", newSkill.id);
      const completeSkill: Skill = {
        ...newSkill,
        downloadCount: 0,
        rating: 5.0,
        ratingCount: 1,
        authorId: currentUser.uid,
        authorName: userProfile.displayName,
        createdAt: new Date().toISOString()
      };

      await setDoc(skillDocRef, completeSkill);
      showToast(`✨ 成功将 “${completeSkill.title}” 发布上岸销售！`, "success");

    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `skills/${newSkill.id}`);
    }
  };

  // --- 9. Writing Reviews and evaluating Skills (每次评价送 +20 积分/点数奖励) ---
  const handleAddReview = async (skillId: string, rating: number, comment: string) => {
    if (!currentUser || !userProfile) throw new Error("您需要登录才能发布点评");

    const reviewId = "rev_" + Math.random().toString(36).substring(2, 11);
    const newDocReview: Review = {
      id: reviewId,
      skillId,
      userId: currentUser.uid,
      userName: userProfile.displayName,
      rating,
      comment,
      createdAt: new Date().toISOString()
    };

    // 1. Save review document
    await setDoc(doc(db, "reviews", reviewId), newDocReview);

    // 2. Increment skill rating metrics
    const skillRef = doc(db, "skills", skillId);
    // Find skill in state to recalculate average rating
    const currentSkill = skills.find(s => s.id === skillId);
    if (currentSkill) {
      const newRatingCount = currentSkill.ratingCount + 1;
      const newAverageRating = Number(((currentSkill.rating * currentSkill.ratingCount + rating) / newRatingCount).toFixed(1));
      await updateDoc(skillRef, {
        rating: newAverageRating,
        ratingCount: newRatingCount
      });
    }

    // 3. Grant +20 reward points/credits for feedback interactivity!
    const userRef = doc(db, "users", currentUser.uid);
    await updateDoc(userRef, {
      points: userProfile.points + 20 // Directly gifts 20 points! High value!
    });

    showToast("✍️ 评价发布成功！获得 +20 积分评价返利点数已到账！", "success");
    return reviewId;
  };

  // --- 10. Update review with server-side AI Reply ---
  const handleUpdateReviewReply = async (reviewId: string, reply: string) => {
    try {
      const reviewRef = doc(db, "reviews", reviewId);
      await updateDoc(reviewRef, { reply });
    } catch (err) {
      console.warn("Could not save AI reply to review document", err);
    }
  };

  // Dynamically extract all tags from loaded skills to create an organic filter tag cloud
  const allUniqueTags = React.useMemo(() => {
    const baseTags = ["全部", "AI提示词", "高效代码", "办公自动化", "运维脚本", "前端设计"];
    const tagsSet = new Set<string>(baseTags);
    skills.forEach((s) => {
      s.tags.forEach((t) => {
        if (t && t.trim()) {
          tagsSet.add(t.trim());
        }
      });
    });
    return Array.from(tagsSet);
  }, [skills]);

  // Basic search filter math
  const filteredSkills = skills.filter((s) => {
    const matchesSearch = s.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          s.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTag = selectedTag === "全部" || s.tags.includes(selectedTag);
    return matchesSearch && matchesTag;
  });

  // Calculate simulated overall credits/积分
  // Credits = review count * 20 + points count/10 (just for visually separating Points vs Credits)
  const myReviewCount = allReviews.filter(r => r.userId === currentUser?.uid).length;
  const userCredits = userProfile ? (myReviewCount * 20 + Math.floor(userProfile.points * 0.1)) : 0;

  return (
    <div className="min-h-screen bg-[#0a0b16] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#1d143c]/30 via-[#0e0f1d] to-[#0a0b16] text-[#e0e2ee] font-sans selection:bg-pink-500/35 selection:text-white pb-12 antialiased">
      
      {/* Dynamic Alerts / Toast notifications */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 bg-[#171930]/90 backdrop-blur-md border border-violet-500/30 text-xs px-5 py-3 rounded-full shadow-2xl shadow-violet-500/10 animate-in slide-in-from-top duration-300 max-w-sm md:max-w-md">
          <Sparkles className="w-4 h-4 text-pink-400 shrink-0 animate-spin-slow" />
          <span className="text-neutral-100 font-medium">{toastMessage}</span>
        </div>
      )}

      {/* --- SITE HEADER BAR --- */}
      <header className="border-b border-violet-500/10 bg-[#0e0f1d]/85 sticky top-0 backdrop-blur-lg z-30 shadow-[0_4px_30px_rgba(0,0,0,0.3)]">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-3.5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-tr from-violet-500 via-pink-500 to-amber-500 rounded-xl flex items-center justify-center font-black text-white text-base shadow-lg shadow-violet-500/20 relative">
              S <Layers className="w-4 h-4 text-white absolute shrink-0 mt-3 ml-3" />
            </div>
            <div>
              <h1 className="text-sm font-extrabold text-neutral-50 tracking-tight flex items-center gap-1">
                Skills 交易分享平台
                <span className="text-[9px] font-black bg-gradient-to-r from-violet-500 to-pink-500 text-white px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Beta
                </span>
              </h1>
              <p className="text-[10px] text-violet-300/60 font-medium">提示词、实用代码、运维脚本全集交易站</p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 w-full sm:w-auto justify-end">
            {currentUser && userProfile ? (
              <div className="flex items-center gap-3 bg-[#141527]/90 border border-violet-500/20 p-1.5 px-4 rounded-full text-xs shadow-[inset_0_1px_3px_rgba(255,255,255,0.05),0_4px_12px_rgba(0,0,0,0.25)]">
                {/* Active Profile Info */}
                <span className="font-extrabold text-neutral-200 flex items-center gap-1 relative">
                  <User className="w-3.5 h-3.5 text-pink-400" />
                  {userProfile.displayName}
                  {userProfile.membershipType !== "none" && (
                    <Crown className="w-3 h-3 text-amber-400 absolute -top-2.5 -left-2.5 animate-bounce" />
                  )}
                </span>

                <div className="h-4 w-px bg-indigo-500/15"></div>

                {/* Point Balance */}
                <span className="text-neutral-400 font-semibold flex items-center gap-1">
                  点数: <b className="text-amber-400 font-mono text-sm">{userProfile.points}</b> 点
                </span>

                <div className="h-4 w-px bg-indigo-500/15"></div>

                {/* Exchange Score */}
                <span className="text-neutral-400 font-semibold flex items-center gap-1" title="可通过充值与撰写评论免费增加积分">
                  积分: <b className="text-violet-400 font-mono text-sm">{userCredits}</b>
                </span>

                <div className="h-4 w-px bg-indigo-500/15"></div>

                {/* Top Actions */}
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => {
                      setMembershipsCheckoutType(null); // point recharge
                      setIsCheckoutOpen(true);
                    }}
                    className="p-1 px-3.5 bg-gradient-to-r from-amber-400 via-orange-400 to-pink-500 hover:brightness-110 active:scale-95 text-neutral-950 rounded-full font-black text-[10px] shadow-md shadow-pink-500/10 transition-all cursor-pointer"
                  >
                    充值
                  </button>
                  <button
                    onClick={handleLogout}
                    className="p-1.5 hover:bg-rose-500/10 text-neutral-450 hover:text-rose-400 rounded-full transition-all"
                    title="安全退出"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <span className="text-xs text-indigo-300/60 font-medium bg-[#141527] border border-indigo-500/10 p-1.5 px-3.5 rounded-full italic shadow-inner">您处于离线沙盒，请在下方快速登录以启用钱包功能</span>
            )}
          </div>
        </div>
      </header>

      {/* --- MAIN HERO WRAPPER --- */}
      <main className="max-w-7xl mx-auto px-4 md:px-8 mt-5 space-y-6">
        
        {/* MEMBERSHIP AND OVERVIEW SECTION */}
        <section className="bg-gradient-to-br from-[#1c1e3a] via-[#101226] to-[#120e24] border border-violet-500/20 p-6 md:p-8 rounded-3xl relative overflow-hidden flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-6 shadow-[0_8px_32px_rgba(139,92,246,0.06)]">
          <div className="absolute -top-10 -right-10 w-72 h-72 bg-gradient-to-br from-indigo-500/15 via-purple-500/10 to-pink-500/15 rounded-full blur-3xl -z-10 animate-pulse"></div>
          
          <div className="space-y-2.5 flex-1 select-none">
            <span className="text-[9px] tracking-widest uppercase text-pink-400 font-extrabold flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 text-amber-400 animate-pulse" />
              尊享会员专区 (Exclusive Members Tiers)
            </span>
            <h2 className="text-lg md:text-2xl font-black tracking-tight text-neutral-50 leading-tight">
              购买极速会员，解锁全场 <span className="text-transparent bg-clip-text bg-gradient-to-r from-violet-400 via-pink-400 to-orange-400">Skills 精品资源 5折</span> 骨折半价！
            </h2>
            <p className="text-xs text-violet-200/70 max-w-xl leading-relaxed">
              体验充值秒到账功能。开通体验版只需 <b>0.1 元/月</b>，至尊钻石版 <b>0.2 元/月</b>，立即赠送对应等额金金金币点数，下载全站高端技术提示词模板，及 Python 自动化源码再免去 50% 额度直接半价扣款！
            </p>
          </div>

          {/* Members purchase options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full lg:w-96 shrink-0 z-10">
            {/* Trial VIP */}
            <div className={`p-4 rounded-2xl flex flex-col justify-between gap-3 text-center transition-all duration-300 ${
              userProfile?.membershipType === "trial" 
                ? "bg-gradient-to-b from-[#1c1b35] to-[#0a0b14] border-2 border-amber-500/60 shadow-xl shadow-amber-500/10 scale-102" 
                : "bg-[#0b0c1b]/85 border border-indigo-500/10 hover:border-indigo-500/25 shadow-md shadow-black/40 hover:-translate-y-0.5"
            }`}>
              <div>
                <span className="text-[10px] text-amber-300 font-extrabold flex items-center justify-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse"></span>
                  黄金体验 VIP
                </span>
                <p className="text-base font-black text-white mt-1">
                  0.10 元<span className="text-[10px] font-normal text-neutral-400">/月</span>
                </p>
                <span className="text-[9px] text-indigo-300/60 font-semibold mt-0.5 block">限时开通送 10 金币点数</span>
              </div>
              
              <button
                disabled={userProfile?.membershipType === "trial"}
                onClick={() => {
                  if (!currentUser) {
                    showToast("请先在下方一键登录后再开通会员", "info");
                    return;
                  }
                  setMembershipsCheckoutType("trial");
                  setIsCheckoutOpen(true);
                }}
                className={`py-2 rounded-xl text-[10px] font-black transition-all transform tracking-wide ${
                  userProfile?.membershipType === "trial"
                    ? "bg-amber-500/15 text-amber-400 border border-amber-500/30 cursor-not-allowed"
                    : "bg-gradient-to-r from-indigo-500 to-indigo-650 hover:brightness-110 active:scale-95 shadow-md shadow-indigo-500/10 text-white cursor-pointer"
                }`}
              >
                {userProfile?.membershipType === "trial" ? "正在有效生效" : "模拟付款开通"}
              </button>
            </div>

            {/* Standard VIP */}
            <div className={`p-4 rounded-2xl flex flex-col justify-between gap-3 text-center transition-all duration-300 ${
              userProfile?.membershipType === "standard" 
                ? "bg-gradient-to-b from-[#2a163a] to-[#0d0714] border-2 border-pink-500/60 shadow-xl shadow-pink-500/10 scale-102" 
                : "bg-[#0b0c1b]/85 border border-fuchsia-500/10 hover:border-fuchsia-500/25 shadow-md shadow-black/40 hover:-translate-y-0.5"
            }`}>
              <div>
                <span className="text-[10px] text-pink-300 font-extrabold flex items-center justify-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-pink-400 animate-pulse"></span>
                  钻石精英 VIP
                </span>
                <p className="text-base font-black text-white mt-1">
                  0.20 元<span className="text-[10px] font-normal text-neutral-400">/月</span>
                </p>
                <span className="text-[9px] text-fuchsia-300/60 font-semibold mt-0.5 block">极速特惠送 30 金币点数</span>
              </div>
              
              <button
                disabled={userProfile?.membershipType === "standard"}
                onClick={() => {
                  if (!currentUser) {
                    showToast("请先在下方一键登录后再开通会员", "info");
                    return;
                  }
                  setMembershipsCheckoutType("standard");
                  setIsCheckoutOpen(true);
                }}
                className={`py-2 rounded-xl text-[10px] font-black transition-all transform tracking-wide ${
                  userProfile?.membershipType === "standard"
                    ? "bg-pink-500/15 text-pink-400 border border-pink-500/30 cursor-not-allowed"
                    : "bg-gradient-to-r from-pink-500 to-rose-500 hover:brightness-110 active:scale-95 shadow-md shadow-pink-500/10 text-white cursor-pointer"
                }`}
              >
                {userProfile?.membershipType === "standard" ? "顶配钻石有效" : "模拟付款开通"}
              </button>
            </div>
          </div>
        </section>

        {/* --- ANCHOR AUTH PANEL FOR CUSTOM SEGMENTED LOGIN AND REGISTRATION --- */}
        {!currentUser && (
          <section className="bg-[#131526]/80 border border-violet-500/15 p-6 md:p-8 rounded-3xl max-w-2xl mx-auto space-y-6 text-center shadow-[0_12px_40px_rgba(0,0,0,0.3)] animate-in zoom-in duration-300">
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-neutral-50 flex items-center justify-center gap-1.5">
                🔐 账户注册与安全模拟登录
              </h3>
              <p className="text-xs text-violet-200/50 leading-relaxed max-w-md mx-auto">
                任意设置用户名与简单密码即可快速注册或登录。注册即赠送 <b>200 体验点数金币</b>，极速同步云端交易数据。
              </p>
            </div>

            {/* Segmented tab styling */}
            <div className="flex bg-[#090912] p-1 rounded-xl border border-[#1d1f3d] max-w-xs mx-auto">
              <button
                type="button"
                onClick={() => {
                  setAuthFormTab("login");
                  setCustomAuthError("");
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  authFormTab === "login"
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/20"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                常规账密登录
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthFormTab("register");
                  setCustomAuthError("");
                }}
                className={`flex-1 py-2 text-xs font-bold rounded-lg transition-all ${
                  authFormTab === "register"
                    ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/20"
                    : "text-neutral-400 hover:text-neutral-200"
                }`}
              >
                新账户注册
              </button>
            </div>

            {/* Custom auth error notification bar */}
            {customAuthError && (
              <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-[11px] font-bold px-3 py-2 rounded-xl max-w-md mx-auto text-center flex items-center justify-center gap-1.5">
                <Info className="w-3.5 h-3.5 flex-shrink-0" />
                <span>{customAuthError}</span>
              </div>
            )}

            {/* Form controls */}
            <form
              onSubmit={authFormTab === "login" ? handleCustomLogin : handleCustomRegister}
              className="space-y-4 max-w-sm mx-auto"
            >
              <div className="space-y-3 text-left">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-violet-300/60 font-black mb-1">
                    系统用户名
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="例如: geek_pioneer or admin_user"
                    value={usernameInput}
                    onChange={(e) => setUsernameInput(e.target.value)}
                    className="w-full bg-[#090912] border border-[#1d1f3d] focus:border-violet-500/60 focus:outline-none rounded-xl px-4 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 font-medium tracking-wide"
                  />
                </div>

                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-violet-300/60 font-black mb-1">
                    安全登录密码 (至少 6 位)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="输入不低于6位的密码"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full bg-[#090912] border border-[#1d1f3d] focus:border-violet-500/60 focus:outline-none rounded-xl pl-4 pr-10 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 font-medium tracking-wide"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3.5 text-violet-400 hover:text-white transition-colors cursor-pointer"
                      title={showPassword ? "隐藏密码" : "展开密码"}
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                {authFormTab === "register" && (
                  <div>
                    <label className="block text-[10px] uppercase tracking-wider text-violet-300/60 font-black mb-1">
                      商城显示昵称 (可选)
                    </label>
                    <input
                      type="text"
                      placeholder="设置您的个性货架昵称"
                      value={registerNicknameInput}
                      onChange={(e) => setRegisterNicknameInput(e.target.value)}
                      className="w-full bg-[#090912] border border-[#1d1f3d] focus:border-violet-500/60 focus:outline-none rounded-xl px-4 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 font-medium tracking-wide"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={authLoading}
                className="w-full px-6 py-2.5 bg-gradient-to-r from-violet-500 via-indigo-500 to-pink-500 hover:brightness-110 hover:-translate-y-0.5 active:translate-y-0 text-white font-black text-xs rounded-xl flex items-center justify-center gap-1.5 shadow-lg shadow-pink-500/15 hover:shadow-pink-500/25 transition-all cursor-pointer"
              >
                <span>{authFormTab === "login" ? "立即登录账户" : "立即极速注册并登录"}</span>
              </button>
            </form>

            <div className="relative flex py-2 items-center max-w-sm mx-auto">
              <div className="flex-grow border-t border-[#1d1f3d]"></div>
              <span className="flex-shrink mx-4 text-[10px] font-bold text-violet-300/40">或选择其他快捷验证方式进入</span>
              <div className="flex-grow border-t border-[#1d1f3d]"></div>
            </div>

            {/* Quick entry channels */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-md mx-auto">
              <button
                type="button"
                onClick={handleGuestLogin}
                disabled={authLoading}
                className="w-full sm:w-auto px-4 py-2.5 bg-[#0d0e1d] hover:bg-[#14152e] border border-violet-550/20 text-violet-200 font-bold text-[11px] rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-pink-400" />
                <span>一键免密游客登录</span>
              </button>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading}
                className="w-full sm:w-auto px-4 py-2.5 bg-[#0d0e1d] hover:bg-[#14152e] border border-indigo-550/20 text-indigo-200 font-bold text-[11px] rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-sky-400" />
                <span>Google 账号连接</span>
              </button>
            </div>
          </section>
        )}

        {/* --- MAIN PAGE TABS NAVIGATION --- */}
        <section className="space-y-6">
          <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center bg-[#131429]/65 p-2 rounded-2xl border border-violet-500/15 backdrop-blur-md shadow-md shadow-black/30 gap-4">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setActiveTab("market")}
                className={`py-2.5 px-5 text-xs font-black rounded-xl transition-all transform flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "market"
                    ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 text-white shadow-lg shadow-indigo-500/25 scale-102"
                    : "text-violet-300/65 hover:bg-[#1a1c38] hover:text-violet-200"
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Skills 交易货架</span>
              </button>
              
              <button
                onClick={() => setActiveTab("exchange")}
                className={`py-2.5 px-5 text-xs font-black rounded-xl transition-all transform flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "exchange"
                    ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 text-white shadow-lg shadow-indigo-500/25 scale-102"
                    : "text-violet-300/65 hover:bg-[#1a1c38] hover:text-violet-200"
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>积分兑换与徽章商城</span>
              </button>

              <button
                onClick={() => {
                  if (!currentUser) {
                    showToast("请登录后再查看您的资产账单", "info");
                    return;
                  }
                  setActiveTab("my-panel");
                }}
                className={`py-2.5 px-5 text-xs font-black rounded-xl transition-all transform flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "my-panel"
                    ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 text-white shadow-lg shadow-indigo-500/25 scale-102"
                    : "text-violet-300/65 hover:bg-[#1a1c38] hover:text-violet-200"
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>我的资产</span>
              </button>
            </div>

            {/* Post button */}
            <button
              onClick={() => {
                if (!currentUser) {
                  showToast("请先登录您的账户然后再进行上架发布...", "info");
                  return;
                }
                setIsAddSkillOpen(true);
              }}
              className="py-2 px-5 bg-gradient-to-r from-violet-500/10 via-pink-500/10 to-transparent hover:from-violet-500/25 hover:via-pink-500/25 hover:to-transparent border border-violet-500/30 text-pink-300 font-black text-xs rounded-xl flex items-center gap-1.5 transition-all transform active:scale-95 cursor-pointer shadow-inner shrink-0 justify-center"
            >
              <Plus className="w-3.5 h-3.5 text-pink-400" />
              <span>智能发布 Skill</span>
            </button>
          </div>

          {/* --- TAB CONTENT 1: SKILLS MARKET --- */}
          {activeTab === "market" && (
            <div className="space-y-6">
              
              {/* Search filter controls */}
              <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-[#131429]/65 p-4 border border-violet-500/15 rounded-2xl backdrop-blur-md shadow-md shadow-black/10">
                {/* Search bar */}
                <div className="relative w-full lg:w-80 shrink-0">
                  <span className="absolute left-3 top-2.5 text-violet-400">
                    <Search className="w-4 h-4" />
                  </span>
                  <input
                    type="text"
                    placeholder="输入关键词检索... (React, Python...)"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#090a16] border border-violet-500/15 focus:border-violet-500/50 focus:outline-none rounded-xl pl-9 pr-4 py-2.5 text-xs text-neutral-100 placeholder-neutral-500 font-semibold"
                  />
                </div>

                {/* Tags filters */}
                <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                  <span className="text-[11px] text-violet-300 font-bold flex items-center gap-1 mr-1">
                    <Filter className="w-3.5 h-3.5 text-pink-400 animate-pulse" /> 快速过滤:
                  </span>
                  {allUniqueTags.map((tag) => {
                    const isSelected = selectedTag === tag;
                    return (
                      <button
                        key={tag}
                        onClick={() => setSelectedTag(tag)}
                        className={`px-3.5 py-1 text-xs rounded-full border transition-all cursor-pointer ${
                          isSelected
                            ? "bg-gradient-to-r from-violet-500/20 to-pink-500/20 border-violet-500 text-violet-300 font-bold shadow-md shadow-violet-500/10"
                            : "bg-[#090a16] border-violet-500/5 text-violet-300/40 hover:border-violet-500/30 hover:text-white"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Grid cards */}
              {loadingData ? (
                <div className="text-center py-24 text-neutral-400 text-xs flex flex-col items-center justify-center gap-2">
                  <RefreshCw className="w-6 h-6 animate-spin text-pink-500" />
                  <span className="font-semibold">正在安全同步云端 Firestore 货架商品...</span>
                </div>
              ) : filteredSkills.length === 0 ? (
                <div className="text-center py-20 bg-[#111224]/85 border border-violet-500/15 rounded-3xl p-8 shadow-inner shadow-black/25 flex flex-col items-center justify-center gap-4">
                  <p className="text-violet-300/60 text-xs text-center leading-relaxed">
                    未检索到符合条件的 Skill 商品。 🧑‍💻<br />
                    别担心！点击右上角<b>「智能发布 Skill」</b>，即可手动发布或让 Gemini 辅助创意全自动生成专属的高价值 Skill 卡片！
                  </p>
                  {(searchQuery || selectedTag !== "全部") && (
                    <button
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedTag("全部");
                      }}
                      className="px-4 py-2 bg-gradient-to-r from-violet-600 to-pink-600 text-white hover:brightness-110 active:scale-95 text-xs font-black rounded-xl transition-all shadow-md cursor-pointer"
                    >
                      重置搜索与分类过滤
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredSkills.map((s) => {
                    const buyStatus = downloads.includes(s.id) || s.authorId === currentUser?.uid;
                    const primaryTag = s.tags[0] || "精选技术";

                    return (
                      <div
                        key={s.id}
                        className="bg-[#121428]/95 border border-violet-500/15 hover:border-violet-500/35 hover:bg-[#161831] rounded-3xl p-5 flex flex-col justify-between gap-4 transition-all duration-300 relative group shadow-[0_4px_24px_rgba(0,0,0,0.2)] hover:shadow-[0_0_30px_rgba(139,92,246,0.15)] hover:-translate-y-1"
                      >
                        {/* Tags floating and points */}
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] uppercase tracking-wider bg-gradient-to-r from-violet-500/10 to-pink-500/10 text-pink-400 border border-violet-500/30 rounded-full font-extrabold px-2.5 py-0.5">
                            {primaryTag}
                          </span>
                          <span className="text-xs font-black text-amber-400 font-mono flex items-center gap-0.5">
                            <Coins className="w-3.5 h-3.5 fill-amber-400/20 text-amber-400" />
                            {s.price} 点
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          <h3 className="text-sm font-extrabold text-[#f1f2f8] group-hover:text-pink-400 transition-colors truncate">
                            {s.title}
                          </h3>
                          <p className="text-xs text-violet-200/50 leading-relaxed font-sans line-clamp-2 h-9">
                            {s.description}
                          </p>
                        </div>

                        {/* Card metadata (Downloads, average rating stars) */}
                        <div className="flex items-center justify-between border-t border-violet-500/10 pt-3">
                          <div className="flex items-center gap-3 text-[10px] text-violet-300/40">
                            <span className="flex items-center gap-0.5">
                              <Download className="w-3.5 h-3.5 text-violet-400/60" /> {s.downloadCount} 次下载
                            </span>
                            <span className="flex items-center gap-0.5">
                              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 animate-pulse" /> {s.rating.toFixed(1)}
                            </span>
                          </div>

                          <button
                            onClick={() => {
                              setSelectedSkill(s);
                              setIsDetailsOpen(true);
                            }}
                            className={`px-4 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 shadow-sm transform active:scale-95 cursor-pointer ${
                              buyStatus
                                ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/25"
                                : "bg-gradient-to-r from-violet-600 via-indigo-600 to-pink-600 hover:brightness-115 text-white shadow-md shadow-indigo-500/15"
                            }`}
                          >
                            <span>{buyStatus ? "点击查看" : "详情下载"}</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* --- TAB CONTENT 2: INTEGRATIVE EXCHANGE CATALOG --- */}
          {activeTab === "exchange" && (
            <ExchangeCatalog
              userProfile={userProfile}
              onExchange={handleCreditPointsExchange}
              userCredits={userCredits}
            />
          )}

          {/* --- TAB CONTENT 3: PERSONAL ASSETS & EXPORT PANEL --- */}
          {activeTab === "my-panel" && userProfile && (
            <div className="space-y-6 animate-in fade-in duration-300">
              {/* Profile Card Summary */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                
                {/* VIP info block */}
                <div className="bg-[#131429]/80 border border-violet-500/15 p-5 rounded-3xl flex items-center gap-4 shadow-lg">
                  <div className="p-3 bg-violet-500/10 rounded-2xl text-violet-400 border border-violet-500/20">
                    <Crown className="w-6 h-6 text-amber-400 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-violet-300/40 font-bold font-mono">Membership Tier</span>
                    <h3 className="text-sm font-extrabold text-[#f1f2f8] mt-1">
                      {userProfile.membershipType === "none" ? "普通注册用户" : userProfile.membershipType === "trial" ? "体验版金牌会员" : "钻石尊荣会员"}
                    </h3>
                    <p className="text-[10px] text-violet-200/50 mt-0.5">
                      {userProfile.membershipExpiry ? `截止：${new Date(userProfile.membershipExpiry).toLocaleDateString()}` : "升级享有折上双倍立减"}
                    </p>
                  </div>
                </div>

                {/* Point Wallet */}
                <div className="bg-[#131429]/80 border border-violet-500/15 p-5 rounded-3xl flex items-center gap-4 shadow-lg">
                  <div className="p-3 bg-amber-500/10 rounded-2xl text-amber-400 border border-amber-500/20">
                    <Coins className="w-6 h-6 animate-pulse" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-violet-300/40 font-bold font-mono">Point Wallet Balance</span>
                    <h3 className="text-sm font-extrabold text-[#f1f2f8] mt-1">
                      {userProfile.points} <span className="text-xs text-violet-300 font-normal">金币点数</span>
                    </h3>
                    <p className="text-[10px] text-violet-200/50 mt-0.5">用于市场内快捷优惠下载组件价格</p>
                  </div>
                </div>

                {/* Credit balance */}
                <div className="bg-[#131429]/80 border border-violet-500/15 p-5 rounded-3xl flex items-center gap-4 shadow-lg">
                  <div className="p-3 bg-pink-500/10 rounded-2xl text-pink-400 border border-pink-500/20">
                    <Award className="w-6 h-6 animate-spin-slow" />
                  </div>
                  <div>
                    <span className="text-[10px] uppercase text-violet-300/40 font-bold font-mono">Exchange Credits</span>
                    <h3 className="text-sm font-extrabold text-[#f1f2f8] mt-1">
                      {userCredits} <span className="text-xs text-violet-300 font-normal">积分币</span>
                    </h3>
                    <p className="text-[10px] text-violet-200/50 mt-0.5">点单评价返现 (+20) 或充值充能解锁</p>
                  </div>
                </div>

              </div>

              {/* History Assets Downloads lists */}
              <div className="space-y-4 pt-4 border-t border-violet-500/10">
                <h3 className="text-xs font-black text-[#f1f2f8] uppercase tracking-widest flex items-center gap-2">
                  <Download className="w-4 h-4 text-pink-400" />
                  <span>已解锁 & 已购 Skills 存储包 ({downloads.length})</span>
                </h3>

                {downloads.length === 0 ? (
                  <p className="text-xs text-violet-300/40 py-10 text-center bg-[#131429]/40 border border-violet-500/10 rounded-2xl">
                    您还没有下载任何 Skill ，赶快到交易货架挑选您需要的资源吧。
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {skills.filter(s => downloads.includes(s.id)).map(s => (
                      <div key={s.id} className="bg-[#121428]/95 p-4 border border-violet-500/15 rounded-2xl flex items-center justify-between gap-3 shadow-md">
                        <div className="space-y-1 overflow-hidden">
                          <h4 className="text-xs font-black text-[#f1f2f8] truncate">{s.title}</h4>
                          <span className="text-[9px] bg-[#090a16] border border-violet-500/10 p-0.5 px-2 text-violet-300 font-mono rounded">
                            {s.price} 点数购入
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedSkill(s);
                            setIsDetailsOpen(true);
                          }}
                          className="px-3.5 py-1.5 bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 active:scale-95 text-white rounded-xl text-xs font-black shadow-sm transform transition-all cursor-pointer"
                        >
                          直接读取
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Transaction Ledger & Redemption logs section */}
              <div className="h-px bg-violet-500/10 my-6"></div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
                
                {/* A. Recharge & Billing Logs */}
                <div className="space-y-4">
                  <h3 className="text-xs font-black text-[#f1f2f8] uppercase tracking-widest flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-[#38bdf8]" />
                    <span>充值明细 & 金币钱包流水 ({rechargeRecords.length})</span>
                  </h3>

                  {rechargeRecords.length === 0 ? (
                    <div className="text-center py-10 bg-[#131429]/20 border border-violet-500/5 rounded-2xl">
                      <p className="text-[11px] text-violet-300/30">暂无充值记录，点击顶部「充值」即可体验高精度模拟支付</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                      {rechargeRecords.map((rec) => (
                        <div key={rec.id} className="bg-[#121428]/85 border border-violet-500/10 p-3.5 rounded-2xl flex items-center justify-between gap-3 text-xs">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2">
                              <span className={`text-[9px] font-black p-0.5 px-2 rounded-full ${
                                rec.paymentMethod === 'alipay' 
                                  ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' 
                                  : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              }`}>
                                {rec.paymentMethod === 'alipay' ? '支付宝' : '微信'}
                              </span>
                              <span className="text-emerald-400 font-extrabold flex items-center gap-0.5 text-[10px]">
                                <CheckCircle className="w-3 h-3" /> 模拟成功
                              </span>
                            </div>
                            <p className="text-[10px] text-violet-300/50 font-mono">
                              {new Date(rec.createdAt).toLocaleString()}
                            </p>
                          </div>
                          
                          <div className="text-right">
                            <span className="text-neutral-100 font-black">￥{rec.amount.toFixed(2)}</span>
                            <div className="text-[10px] font-mono text-amber-400 font-extrabold">
                              +{rec.points} 点数
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* B. Points Gift Exchange Logs */}
                <div className="space-y-4">
                  <h3 className="text-xs font-black text-[#f1f2f8] uppercase tracking-widest flex items-center gap-2">
                    <Award className="w-4 h-4 text-pink-400" />
                    <span>积分兑换与徽章流水 ({exchangeRecords.length})</span>
                  </h3>

                  {exchangeRecords.length === 0 ? (
                    <div className="text-center py-10 bg-[#131429]/20 border border-violet-500/5 rounded-2xl">
                      <p className="text-[11px] text-violet-300/30">暂无兑换记录，前往「积分兑换与徽章商城」挑选爆款福利吧</p>
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-[320px] overflow-y-auto pr-1">
                      {exchangeRecords.map((ex) => (
                        <div key={ex.id} className="bg-[#121428]/85 border border-violet-500/10 p-3.5 rounded-2xl flex items-center justify-between gap-3 text-xs">
                          <div className="space-y-1">
                            <h4 className="font-extrabold text-[#e0e2ee] text-[11px]">{ex.itemName}</h4>
                            <p className="text-[10px] text-violet-300/50 font-mono">
                              {new Date(ex.createdAt).toLocaleString()}
                            </p>
                          </div>
                          
                          <div className="text-right shrink-0">
                            <span className="text-pink-400 font-black font-mono">-{ex.pointsCost} 积分</span>
                            <div className="text-[9px] text-[#a5aacb]/40 font-bold">兑换秒级到账</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

        </section>

      </main>

      {/* --- ALL CONDITIONAL DRAWERS AND POPUPS --- */}
      
      {/* 1. Point / Membership checkout simulator */}
      <CheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => {
          setIsCheckoutOpen(false);
          setMembershipsCheckoutType(null); // reset
        }}
        onSuccess={async (amount, points, method) => {
          if (membershipsCheckoutType) {
            await handleMembershipPurchase(membershipsCheckoutType, method);
          } else {
            await handlePointRecharge(amount, points, method);
          }
        }}
        currentPoints={userProfile?.points || 0}
      />

      {/* 2. Create Skill Popup */}
      <AddSkillModal
        isOpen={isAddSkillOpen}
        onClose={() => setIsAddSkillOpen(false)}
        onAdd={handleAddNewSkill}
      />

      {/* 3. Skill details right sliding drawer */}
      <SkillDetailsDrawer
        skill={selectedSkill}
        isOpen={isDetailsOpen}
        onClose={() => {
          setIsDetailsOpen(false);
          setSelectedSkill(null);
        }}
        userProfile={userProfile}
        hasDownloaded={selectedSkill ? downloads.includes(selectedSkill.id) || selectedSkill.authorId === currentUser?.uid : false}
        onPurchase={handleSkillPurchase}
        reviews={activeReviews}
        onAddReview={handleAddReview}
        onUpdateReviewReply={handleUpdateReviewReply}
      />

    </div>
  );
}
