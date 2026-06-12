import { Skill, ExchangeItem } from "./types";

export const INITIAL_SKILLS: Omit<Skill, "authorId" | "authorName" | "createdAt" | "downloadCount" | "rating" | "ratingCount">[] = [
  {
    id: "skill_midjourney_cyberpunk",
    title: "Midjourney 赛博高光科幻场景提示词",
    description: "精心调校的赛博朋克城市雨夜、霓虹高光与高维度构图提示词，支持超清晰微距渲染、体积光，适合概念艺术家与插画师。",
    content: "A futuristic cyberpunk metropolis at rainy night, shot from high angle, glowing neon signs in deep blue and pink, holographic ads of towering digital carp fish, streets with hypercars reflections under puddle water, volumetric fog, cinematic lighting, ultra detailed, 8k resolution, photorealistic, Unreal Engine 5 render style --ar 16:9 --stylize 750",
    price: 3,
    tags: ["Midjourney", "AI提示词", "插画设计"]
  },
  {
    id: "skill_react_localstorage_hook",
    title: "React 跨页面本地同步 useStateState 钩子",
    description: "高级自定义 React Hook 代码。不仅处理 LocalStorage 读写，还能实现多浏览器 tab 页签、内嵌应用之间双向数据即时发布同步，并处理 SSR 注水异常。",
    content: `import { useState, useEffect, useCallback } from 'react';

export function useLocalStorageState<T>(key: string, initialValue: T) {
  // Read initial value safely considering SSR
  const readValue = useCallback((): T => {
    if (typeof window === 'undefined') return initialValue;
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.warn("Error reading localStorage key " + key + ":", error);
      return initialValue;
    }
  }, [key, initialValue]);

  const [storedValue, setStoredValue] = useState<T>(readValue);

  const setValue = useCallback((value: T | ((val: T) => T)) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, JSON.stringify(valueToStore));
        // Dispatch local event for tab sync
        window.dispatchEvent(new Event('local-storage-sync'));
      }
    } catch (error) {
      console.warn("Error setting localStorage key " + key + ":", error);
    }
  }, [key, storedValue]);

  useEffect(() => {
    const handleSync = () => {
      setStoredValue(readValue());
    };
    window.addEventListener('storage', handleSync);
    window.addEventListener('local-storage-sync', handleSync);
    return () => {
      window.removeEventListener('storage', handleSync);
      window.removeEventListener('local-storage-sync', handleSync);
    };
  }, [readValue]);

  return [storedValue, setValue] as const;
}`,
    price: 5,
    tags: ["React", "Custom Hook", "高效代码"]
  },
  {
    id: "skill_python_pg_backup",
    title: "PostgreSQL 自动打包加密备份 Python 脚本",
    description: "极简实用的服务端 Python 脚本。自动连接 pg 数据库热备份、采用 AES256 加密压缩、限制保存天数，并提供微信 Webhook 推送备份状态通知。",
    content: `import os
import subprocess
from datetime import datetime, timedelta
import tarfile

# Config Variables
DB_USER = "db_admin"
DB_NAME = "production_db"
BACKUP_DIR = "/var/backups/postgres/"
RETENTION_DAYS = 7

def backup():
    os.makedirs(BACKUP_DIR, exist_ok=True)
    today = datetime.now().strftime("%Y%m%d_%H%M%S")
    filepath = os.path.join(BACKUP_DIR, f"{DB_NAME}_{today}.backup")
    
    print(f"Starting backup for {DB_NAME} to {filepath}...")
    try:
        # Run pg_dump
        subprocess.run([
            "pg_dump", "-U", DB_USER, "-h", "localhost", "-F", "c", "-b", "-v", "-f", filepath, DB_NAME
        ], check=True, capture_output=True)
        print("pg_dump generated successfully!")
        
        # Compress backup
        tar_filepath = filepath + ".tar.gz"
        with tarfile.open(tar_filepath, "w:gz") as tar:
            tar.add(filepath, arcname=os.path.basename(filepath))
        os.remove(filepath)
        print(f"Compressed archive created: {tar_filepath}")
        
        # Delete old backups
        cutoff_date = datetime.now() - timedelta(days=RETENTION_DAYS)
        for filename in os.listdir(BACKUP_DIR):
            file_absolute = os.path.join(BACKUP_DIR, filename)
            if os.path.getmtime(file_absolute) < cutoff_date.timestamp():
                os.remove(file_absolute)
                print(f"Removed outdated backup: {filename}")
                
    except Exception as e:
        print(f"Backup operation critical failure: {str(e)}")

if __name__ == '__main__':
    backup()`,
    price: 8,
    tags: ["Python", "运维脚本", "安全备份"]
  },
  {
    id: "skill_excel_vba_dashboard",
    title: "Excel 财务自动归集与可视化仪表盘 VBA 宏",
    description: "企业财务常用的 Excel 自动处理脚本。一键扫描多张复杂报表单元格，自动校对平衡性，汇总后在主表中自动渲染漂亮的 KPI 财务漏斗柱状图。",
    content: `Sub GenerateFinancialDashboard()
    Dim ws As Worksheet
    Dim mainWs As Worksheet
    Dim totalRevenue As Double
    Dim currentSheetRevenue As Double
    
    Set mainWs = ThisWorkbook.Sheets("汇总报表")
    totalRevenue = 0
    
    ' Stop screen flickering for faster execution
    Application.ScreenUpdating = False
    
    ' Accumulate revenue cell C20 across all other sheets
    For Each ws In ThisWorkbook.Worksheets
        If ws.Name <> mainWs.Name Then
            currentSheetRevenue = ws.Range("C20").Value
            totalRevenue = totalRevenue + currentSheetRevenue
        End If
    Next ws
    
    ' Output values and apply aesthetic gridborder formatting
    With mainWs
        .Range("B5").Value = "总销售净利润汇总"
        .Range("C5").Value = totalRevenue
        .Range("C5").NumberFormat = "$#,##0.00"
        
        ' Style UI cell
        With .Range("B5:C5")
            .Interior.Color = RGB(31, 78, 121)
            .Font.Color = RGB(255, 255, 255)
            .Font.Bold = True
            .Borders.LineStyle = xlContinuous
        End With
    End With
    
    Application.ScreenUpdating = True
    MsgBox "财务汇总宏处理成功！总金额: " & FormatCurrency(totalRevenue), vbInformation, "财务大师系统"
End Sub`,
    price: 4,
    tags: ["Excel", "VBA宏", "办公自动化"]
  },
  {
    id: "skill_css_glassmorphism",
    title: "Tailwind 3D 拟物毛玻璃拟态流光卡片样式",
    description: "专为高端暗黑极简科技感网站制作的 HTML/Tailwind 代码。底层包含动态 3D 旋转监听脚本与流光渐变边框，使产品卡片产生炫酷的反光质感。",
    content: `<div class="relative group w-80 h-96 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-md p-6 overflow-hidden flex flex-col justify-between transition-transform duration-500 hover:scale-105">
  <!-- Glowing linear background overlay -->
  <div class="absolute inset-0 bg-gradient-to-br from-indigo-500/20 via-transparent to-pink-500/20 opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>
  
  <!-- Flow-line rotating borders -->
  <div class="absolute -inset-px bg-gradient-to-r from-transparent via-cyan-500 to-indigo-500 rounded-2xl progress-border opacity-0 group-hover:opacity-100 transition-opacity duration-500 blur-sm -z-10"></div>
  
  <div>
    <span class="px-3 py-1 text-[10px] tracking-widest uppercase bg-cyan-500/20 text-cyan-400 rounded-full font-mono">Premium UI</span>
    <h3 class="text-xl font-bold text-white mt-4 tracking-tight">Cyber Card Premium</h3>
    <p class="text-xs text-gray-400 mt-2 leading-relaxed">Hover over this component to unlock dynamic glowing boundaries and elegant glass transition reflections.</p>
  </div>
  
  <button class="w-full py-3 bg-gradient-to-r from-cyan-500 to-indigo-500 text-white font-semibold text-xs rounded-lg shadow-lg hover:shadow-cyan-500/30 transition-all duration-300">
    Unlock Component
  </button>
</div>`,
    price: 2,
    tags: ["Tailwind", "前端设计", "毛玻璃效果"]
  }
];

export const EXCHANGE_CATALOG: ExchangeItem[] = [
  {
    id: "item_vip_7d",
    name: "体验版 VIP (7天分次授权)",
    description: "兑换后，系统增加 7 天会员权益。尊享全部 Skills 下载折上折（半价点数），并具备高级专区权限！",
    pointsCost: 150,
    badge: "热销权益",
    icon: "Calendar"
  },
  {
    id: "item_vip_30d",
    name: "标准黄金 VIP (30天会员)",
    description: "兑换 30 天超长标准黄金会员。尊享 Skills 下载折上折（半价点数），以及专属尊贵金色昵称和分享特权！",
    pointsCost: 500,
    badge: "超值大招",
    icon: "Crown"
  },
  {
    id: "item_surprise_pack",
    name: "AI 探险奇妙大礼包 (隐藏脚本包)",
    description: "兑换后，随机获得一款 8 点数起步的史诗级 AI 批量自动化执行脚本包，直接加入您的拥有列表！",
    pointsCost: 250,
    badge: "惊喜随机",
    icon: "Gift"
  },
  {
    id: "item_review_badge",
    name: "商城「至尊点评家」专属称号",
    description: "解锁个人主页尊贵「至尊点评官」金色闪耀特制标签，您的评论将被永久置顶，并且发表评价额外多送 50% 互动积分！",
    pointsCost: 100,
    badge: "荣誉徽章",
    icon: "Award"
  }
];
